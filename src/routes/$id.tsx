import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { motion } from 'motion/react'
import { ThemeToggle } from '@/components/theme-toggle'
import { CategoryLabels, getContentById } from '@/content'

export const Route = createFileRoute('/$id')({
  loader: async ({ params }) => {
    const article = await getContentById(params.id)
    if (!article) {
      throw notFound()
    }
    return article
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData ? `${loaderData.title} — Clen Cat` : 'Clen Cat',
      },
    ],
  }),
  component: ArticlePage,
})

function ArticlePage() {
  const article = Route.useLoaderData()

  return (
    <div className="flex flex-col gap-8">
      <nav className="flex items-center justify-between gap-4">
        <Link
          to="/"
          className="group inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 -ml-3 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)]"
        >
          <ArrowLeft
            className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
          返回
        </Link>
        <ThemeToggle />
      </nav>

      <motion.article
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col gap-6"
      >
        <header className="flex flex-col gap-3 border-b border-[var(--border)] pb-6">
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-[var(--text)] sm:text-[1.75rem]">
            {article.title}
          </h1>
          <div className="flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
            {article.date && (
              <time dateTime={article.date} className="tabular-nums">
                {article.date}
              </time>
            )}
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span className="rounded-md bg-[var(--surface)] px-2 py-0.5 text-xs font-medium text-[var(--text-muted)]">
              {CategoryLabels[article.category]}
            </span>
          </div>
        </header>

        <div className="article-prose" dangerouslySetInnerHTML={{ __html: article.render }} />

        <footer className="mt-6 border-t border-[var(--border)] pt-6">
          <Link
            to="/"
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
          >
            <ArrowLeft
              className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            返回全部文章
          </Link>
        </footer>
      </motion.article>
    </div>
  )
}
