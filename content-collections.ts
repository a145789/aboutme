import fs from 'node:fs'
import path from 'node:path'
import { defineCollection, defineConfig } from '@content-collections/core'
import { compileMarkdown } from '@content-collections/markdown'
import rehypeShiki from '@shikijs/rehype'
import rehypeExternalLinks from 'rehype-external-links'
import remarkGfm from 'remark-gfm'
import type { ThemeRegistration } from 'shiki'
import { z } from 'zod'

const lightThemePath = path.resolve(process.cwd(), 'src/assets/code-block-theme.json')
const lightTheme = JSON.parse(fs.readFileSync(lightThemePath, 'utf-8')) as ThemeRegistration

function normalizeDate(value: string | Date | undefined): string {
  if (!value) return ''
  if (typeof value === 'string') return value.trim()
  if (Number.isNaN(value.getTime())) return ''
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  const hour = String(value.getHours()).padStart(2, '0')
  const minute = String(value.getMinutes()).padStart(2, '0')
  return `${year}/${month}/${day} ${hour}:${minute}`
}

function parseYear(date: string): number {
  if (!date) return new Date().getFullYear()
  const parsed = new Date(date)
  if (!Number.isNaN(parsed.getTime())) return parsed.getFullYear()
  const match = date.match(/\b(19|20)\d{2}\b/)
  return match ? Number(match[0]) : new Date().getFullYear()
}

const articles = defineCollection({
  name: 'articles',
  directory: 'src/content',
  include: '**/*.md',
  schema: z.object({
    date: z.union([z.string(), z.date()]).optional(),
    content: z.string(),
  }),
  transform: async (document, context) => {
    const render = await compileMarkdown(context, document, {
      allowDangerousHtml: true,
      remarkPlugins: [remarkGfm],
      rehypePlugins: [
        [
          rehypeExternalLinks,
          {
            target: '_blank',
            rel: ['noopener', 'noreferrer'],
          },
        ],
        [
          rehypeShiki,
          {
            themes: {
              light: lightTheme,
              dark: 'vitesse-dark',
            },
          },
        ],
      ],
    })

    const date = normalizeDate(document.date)
    const relPath = document._meta.filePath.replace(/\\/g, '/')
    const topDir = document._meta.directory.split(/[\\/]/)[0]
    const category: 'blog' | 'record' = topDir === 'record' ? 'record' : 'blog'
    const title = document._meta.fileName.replace(/\.md$/i, '')

    return {
      path: relPath,
      title,
      date,
      year: parseYear(date),
      category,
      render,
    }
  },
})

export default defineConfig({
  content: [articles],
})
