import { allArticles } from 'content-collections'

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

function parseTimestamp(date: string): number {
  if (!date) return 0
  const parsed = new Date(date).getTime()
  return Number.isNaN(parsed) ? 0 : parsed
}

const allItems: MarkdownContent[] = [...allArticles].sort(
  (a, b) => parseTimestamp(b.date) - parseTimestamp(a.date),
)

const itemsByTitle = new Map<string, MarkdownContent>(allItems.map((item) => [item.title, item]))

export type ArticleSummary = Omit<MarkdownContent, 'render'>

const summaries: ArticleSummary[] = allItems.map(({ render: _render, ...rest }) => rest)

export function getAllContent(): MarkdownContent[] {
  return allItems
}

export function getArticleSummaries(): ArticleSummary[] {
  return summaries
}

export function getContentById(rawId: string): MarkdownContent | undefined {
  const normalized = rawId.replace(/^\/+/, '')
  const direct = itemsByTitle.get(normalized)
  if (direct) return direct

  try {
    const decoded = decodeURIComponent(normalized)
    return itemsByTitle.get(decoded)
  } catch {
    return undefined
  }
}
