import { articleLoaders, articleSummaries } from 'virtual:articles'

export const Category = {
  Blog: 'blog',
  Record: 'record',
} as const

export type Category = (typeof Category)[keyof typeof Category]

export const CategoryLabels: Record<Category, string> = {
  [Category.Blog]: '博客',
  [Category.Record]: '小记录',
}

export type MarkdownContent = {
  path: string
  title: string
  date: string
  year: number
  category: Category
  render: string
}

export type ArticleSummary = Omit<MarkdownContent, 'render'>

function parseTimestamp(date: string): number {
  if (!date) return 0
  const parsed = new Date(date).getTime()
  return Number.isNaN(parsed) ? 0 : parsed
}

const summaries: ArticleSummary[] = [...articleSummaries].sort(
  (a, b) => parseTimestamp(b.date) - parseTimestamp(a.date),
)

const summariesByTitle = new Map<string, ArticleSummary>(summaries.map((item) => [item.title, item]))

export function getArticleSummaries(): ArticleSummary[] {
  return summaries
}

export async function getContentById(rawId: string): Promise<MarkdownContent | undefined> {
  const normalized = rawId.replace(/^\/+/, '')
  let summary = summariesByTitle.get(normalized)
  if (!summary) {
    try {
      summary = summariesByTitle.get(decodeURIComponent(normalized))
    } catch {
      return undefined
    }
  }
  if (!summary) return undefined

  const loadRender = articleLoaders[summary.path]
  if (!loadRender) return undefined

  const { default: render } = await loadRender()
  return { ...summary, render }
}
