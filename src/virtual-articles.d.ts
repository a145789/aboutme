declare module 'virtual:articles' {
  export interface RawArticleSummary {
    path: string
    title: string
    date: string
    year: number
    category: 'blog' | 'record'
  }

  export const articleSummaries: RawArticleSummary[]
  export const articleLoaders: Record<string, () => Promise<{ default: string }>>
}
