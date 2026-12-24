import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { ThemeRegistration } from 'shiki'
import type { Plugin } from 'vite-plus'

export interface RawArticleSummary {
  path: string
  title: string
  date: string
  year: number
  category: 'blog' | 'record'
}

interface ArticleEntry {
  filePath: string
  relPath: string
  slug: string
}

interface CachedRender {
  mtimeMs: number
  size: number
  render: string
}

const VIRTUAL_ID = 'virtual:articles'
const RESOLVED_VIRTUAL_ID = '\0virtual:articles'
const ARTICLE_PREFIX = 'virtual:article/'
const RESOLVED_ARTICLE_PREFIX = '\0virtual:article/'
const FRONTMATTER_RE = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/

let processorPromise: Promise<(markdown: string) => Promise<string>> | null = null
const slugToFile = new Map<string, string>()
const renderCache = new Map<string, CachedRender>()

function getArticleSlug(relPath: string): string {
  return `article-${createHash('sha256').update(relPath).digest('hex').slice(0, 8)}`
}

function parseFrontmatter(raw: string): { data: Record<string, string>; content: string } {
  const source = raw.startsWith('\uFEFF') ? raw.slice(1) : raw
  const match = FRONTMATTER_RE.exec(source)
  if (!match) {
    return { data: {}, content: source }
  }

  const data: Record<string, string> = {}
  const block = match[1] ?? ''
  for (const line of block.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const sepIndex = trimmed.indexOf(':')
    if (sepIndex === -1) continue
    const key = trimmed.slice(0, sepIndex).trim()
    let value = trimmed.slice(sepIndex + 1).trim()
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }
    if (key) {
      data[key] = value
    }
  }

  return { data, content: source.slice(match[0].length) }
}

function parseYear(date: string): number {
  if (!date) return new Date().getFullYear()
  const parsed = new Date(date)
  if (!Number.isNaN(parsed.getTime())) return parsed.getFullYear()
  const match = date.match(/\b(19|20)\d{2}\b/)
  return match ? Number(match[0]) : new Date().getFullYear()
}

function collectMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  const files: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectMarkdownFiles(fullPath))
    } else if (entry.isFile() && /\.md$/i.test(entry.name)) {
      files.push(fullPath)
    }
  }
  return files
}

function scanArticles(rootDir: string): ArticleEntry[] {
  const contentDir = path.resolve(rootDir, 'src/content')
  const entries = collectMarkdownFiles(contentDir)
    .map((filePath) => {
      const resolved = path.resolve(filePath)
      const relPath = path.relative(contentDir, resolved).replace(/\\/g, '/')
      return {
        filePath: resolved,
        relPath,
        slug: getArticleSlug(relPath),
      }
    })
    .sort((a, b) => a.relPath.localeCompare(b.relPath))

  slugToFile.clear()
  const activePaths = new Set<string>()
  for (const entry of entries) {
    slugToFile.set(entry.slug, entry.filePath)
    activePaths.add(entry.filePath)
  }
  for (const cachedPath of renderCache.keys()) {
    if (!activePaths.has(cachedPath)) {
      renderCache.delete(cachedPath)
    }
  }

  return entries
}

async function createMarkdownProcessor(
  rootDir: string,
): Promise<(markdown: string) => Promise<string>> {
  const [
    { unified },
    { default: remarkParse },
    { default: remarkGfm },
    { default: remarkRehype },
    { default: rehypeRaw },
    { default: rehypeExternalLinks },
    { default: rehypeStringify },
    { default: rehypeShikiFromHighlighter },
    { createBundledHighlighter },
    { createJavaScriptRegexEngine },
    { bundledLanguages },
    { bundledThemes },
  ] = await Promise.all([
    import('unified'),
    import('remark-parse'),
    import('remark-gfm'),
    import('remark-rehype'),
    import('rehype-raw'),
    import('rehype-external-links'),
    import('rehype-stringify'),
    import('@shikijs/rehype/core'),
    import('shiki/core'),
    import('shiki/engine/javascript'),
    import('shiki/langs'),
    import('shiki/themes'),
  ])

  const lightThemePath = path.resolve(rootDir, 'src/assets/code-block-theme.json')
  const lightTheme = JSON.parse(fs.readFileSync(lightThemePath, 'utf-8')) as ThemeRegistration

  const createHighlighter = createBundledHighlighter({
    langs: bundledLanguages,
    themes: bundledThemes,
    engine: () => createJavaScriptRegexEngine(),
  })

  const highlighter = await createHighlighter({
    themes: [lightTheme, 'vitesse-dark'],
    langs: [],
  })

  const loadingLangs = new Map<string, Promise<void>>()
  const shikiAdapter: Pick<
    typeof highlighter,
    'codeToHast' | 'getLoadedLanguages' | 'loadLanguage'
  > = {
    codeToHast: (...args) => highlighter.codeToHast(...args),
    getLoadedLanguages: () => highlighter.getLoadedLanguages(),
    loadLanguage: (...args) => {
      const first = args[0]
      if (args.length === 1 && typeof first === 'string') {
        const existing = loadingLangs.get(first)
        if (existing) return existing
        const pending = highlighter.loadLanguage(first).finally(() => {
          loadingLangs.delete(first)
        })
        loadingLangs.set(first, pending)
        return pending
      }
      return highlighter.loadLanguage(...args)
    },
  }

  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeExternalLinks, {
      target: '_blank',
      rel: ['noopener', 'noreferrer'],
    })
    .use(() =>
      rehypeShikiFromHighlighter(shikiAdapter, {
        themes: {
          light: lightTheme,
          dark: 'vitesse-dark',
        },
        lazy: true,
        fallbackLanguage: 'text',
      }),
    )
    .use(rehypeStringify)
    .freeze()

  return async (markdown: string) => {
    const file = await processor.process(markdown)
    return String(file)
  }
}

function getMarkdownProcessor(rootDir: string): Promise<(markdown: string) => Promise<string>> {
  if (!processorPromise) {
    processorPromise = createMarkdownProcessor(rootDir)
  }
  return processorPromise
}

export function articlesPlugin(): Plugin {
  let rootDir = process.cwd()

  return {
    name: 'virtual-articles',

    configResolved(config) {
      rootDir = config.root
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID
      if (id.startsWith(ARTICLE_PREFIX)) return `\0${id}`
    },

    async load(id) {
      if (id === RESOLVED_VIRTUAL_ID) {
        const entries = scanArticles(rootDir)
        const summaries: RawArticleSummary[] = []

        for (const { filePath, relPath } of entries) {
          this.addWatchFile(filePath)
          const raw = fs.readFileSync(filePath, 'utf-8')
          const { data } = parseFrontmatter(raw)
          const date = (data.date ?? '').trim()
          const topDir = relPath.split('/')[0]
          const category: 'blog' | 'record' = topDir === 'record' ? 'record' : 'blog'
          const title = path.basename(filePath).replace(/\.md$/i, '')

          summaries.push({
            path: relPath,
            title,
            date,
            year: parseYear(date),
            category,
          })
        }

        const loadersCode = entries
          .map(
            (e) =>
              `  ${JSON.stringify(e.relPath)}: () => import(${JSON.stringify(`${ARTICLE_PREFIX}${e.slug}`)})`,
          )
          .join(',\n')

        return [
          `export const articleSummaries = ${JSON.stringify(summaries)}`,
          `export const articleLoaders = {\n${loadersCode}\n}`,
          '',
        ].join('\n')
      }

      if (id.startsWith(RESOLVED_ARTICLE_PREFIX)) {
        const slug = id.slice(RESOLVED_ARTICLE_PREFIX.length)
        let filePath = slugToFile.get(slug)
        if (!filePath) {
          scanArticles(rootDir)
          filePath = slugToFile.get(slug)
        }
        if (!filePath) {
          throw new Error(`Unknown virtual article module: ${slug}`)
        }

        this.addWatchFile(filePath)
        const stat = fs.statSync(filePath)
        const cached = renderCache.get(filePath)
        if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
          return `export default ${JSON.stringify(cached.render)}\n`
        }

        const renderMarkdown = await getMarkdownProcessor(rootDir)
        const raw = fs.readFileSync(filePath, 'utf-8')
        const { content } = parseFrontmatter(raw)
        const render = await renderMarkdown(content)

        renderCache.set(filePath, {
          mtimeMs: stat.mtimeMs,
          size: stat.size,
          render,
        })

        return `export default ${JSON.stringify(render)}\n`
      }
    },

    configureServer(server) {
      const contentDir = path.resolve(rootDir, 'src/content')

      const handleUpdate = (filePath: string) => {
        const resolved = path.resolve(filePath)
        const rel = path.relative(contentDir, resolved)
        if (rel.startsWith('..') || path.isAbsolute(rel) || !/\.md$/i.test(rel)) {
          return
        }

        renderCache.delete(resolved)
        const slug = getArticleSlug(rel.replace(/\\/g, '/'))
        const articleId = `${RESOLVED_ARTICLE_PREFIX}${slug}`

        for (const env of Object.values(server.environments)) {
          const indexMod = env.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID)
          if (indexMod) {
            env.moduleGraph.invalidateModule(indexMod)
          }
          const articleMod = env.moduleGraph.getModuleById(articleId)
          if (articleMod) {
            env.moduleGraph.invalidateModule(articleMod)
          }
        }
        server.ws.send({ type: 'full-reload' })
      }

      server.watcher.on('add', handleUpdate)
      server.watcher.on('change', handleUpdate)
      server.watcher.on('unlink', handleUpdate)
    },
  }
}
