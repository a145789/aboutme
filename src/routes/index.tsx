import { Link, createFileRoute } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useMemo, useSyncExternalStore } from 'react'
import { ThemeToggle } from '@/components/theme-toggle'
import { Category, CategoryLabels, getArticleSummaries } from '@/content'
import type { ArticleSummary } from '@/content'

type FilterValue = 'all' | Category

const FILTERS: Array<{ value: FilterValue; label: string }> = [
  { value: 'all', label: '全部' },
  { value: Category.Record, label: CategoryLabels[Category.Record] },
  { value: Category.Blog, label: CategoryLabels[Category.Blog] },
]

function isValidCategory(value: unknown): value is Category {
  return value === Category.Blog || value === Category.Record
}

const filterListeners = new Set<() => void>()
let fallbackFilter: FilterValue = 'all'

function readStoredFilter(): FilterValue {
  if (typeof window === 'undefined') return 'all'
  try {
    const storedFilter = window.localStorage.getItem('contentFilter')
    if (storedFilter) {
      const parsed: unknown = JSON.parse(storedFilter)
      if (parsed === 'all' || isValidCategory(parsed)) {
        return parsed
      }
    }
    const legacy = window.localStorage.getItem('checkedCategories')
    if (legacy) {
      const parsedLegacy: unknown = JSON.parse(legacy)
      if (Array.isArray(parsedLegacy) && parsedLegacy.every((item) => isValidCategory(item))) {
        const hasRecord = parsedLegacy.includes(Category.Record)
        const hasBlog = parsedLegacy.includes(Category.Blog)
        if (hasRecord && hasBlog) return 'all'
        if (hasRecord) return Category.Record
        if (hasBlog) return Category.Blog
      }
    }
    return 'all'
  } catch {
    return fallbackFilter
  }
}

function getFilterServerSnapshot(): FilterValue {
  return 'all'
}

function subscribeFilter(onStoreChange: () => void): () => void {
  filterListeners.add(onStoreChange)
  const onStorage = (event: StorageEvent) => {
    if (event.key === 'contentFilter' || event.key === 'checkedCategories' || event.key === null) {
      onStoreChange()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    filterListeners.delete(onStoreChange)
    window.removeEventListener('storage', onStorage)
  }
}

function setStoredFilter(next: FilterValue) {
  fallbackFilter = next
  try {
    window.localStorage.setItem('contentFilter', JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
  for (const listener of filterListeners) {
    listener()
  }
}

function formatShortDate(dateStr: string): string {
  if (!dateStr) return ''
  const parsed = new Date(dateStr)
  if (!Number.isNaN(parsed.getTime())) {
    const month = String(parsed.getMonth() + 1).padStart(2, '0')
    const day = String(parsed.getDate()).padStart(2, '0')
    return `${month}-${day}`
  }
  return dateStr
}

export const Route = createFileRoute('/')({
  loader: () => getArticleSummaries(),
  component: HomePage,
})

function HomePage() {
  const articles = Route.useLoaderData()
  const filter = useSyncExternalStore(subscribeFilter, readStoredFilter, getFilterServerSnapshot)

  const filtered = useMemo(
    () => (filter === 'all' ? articles : articles.filter((item) => item.category === filter)),
    [articles, filter],
  )

  const groupedByYear = useMemo(() => {
    const groups = new Map<number, ArticleSummary[]>()
    for (const item of filtered) {
      const bucket = groups.get(item.year)
      if (bucket) {
        bucket.push(item)
      } else {
        groups.set(item.year, [item])
      }
    }
    return [...groups.entries()].sort(([yearA], [yearB]) => yearB - yearA)
  }, [filtered])

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-10"
    >
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <a
            href="https://github.com/a145789"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--border)] transition-transform duration-200 hover:scale-105"
          >
            <img
              src="https://avatars.githubusercontent.com/u/37403253?v=4"
              alt="Clen Cat"
              width={44}
              height={44}
              className="block h-11 w-11 object-cover"
            />
          </a>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text)] sm:text-2xl">
              Clen Cat
            </h1>
            <p className="mt-0.5 text-sm text-[var(--text-muted)]">要开心，开心，还是开心。</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <nav
          aria-label="内容分类筛选"
          className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
        >
          {FILTERS.map((item) => {
            const active = filter === item.value
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setStoredFilter(item.value)}
                aria-pressed={active}
                className={`relative cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? 'text-[var(--text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="active-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[var(--surface-elevated)] shadow-xs"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            )
          })}
        </nav>
        <span className="shrink-0 text-xs tabular-nums text-[var(--text-muted)] sm:text-sm">
          {filtered.length} 篇
        </span>
      </div>

      <section className="flex flex-col gap-9" aria-label="文章列表">
        {groupedByYear.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--text-muted)]">暂无内容</p>
        ) : (
          groupedByYear.map(([year, items], groupIndex) => (
            <motion.div
              key={`${filter}-${year}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.22,
                delay: Math.min(groupIndex * 0.04, 0.16),
                ease: [0.22, 1, 0.36, 1],
              }}
              className="flex flex-col gap-2"
            >
              <div className="flex items-baseline gap-2 px-2">
                <h2 className="text-sm font-semibold tabular-nums text-[var(--text-muted)]">
                  {year}
                </h2>
                <span className="text-xs tabular-nums text-[var(--text-muted)] opacity-70">
                  {items.length}
                </span>
              </div>
              <ul className="flex flex-col gap-0.5">
                {items.map((article) => (
                  <li key={article.title}>
                    <Link
                      to="/$id"
                      params={{ id: article.title }}
                      className="group flex items-baseline justify-between gap-4 rounded-xl px-2.5 py-2.5 transition-colors duration-150 hover:bg-[var(--surface)]"
                    >
                      <span className="flex min-w-0 items-baseline gap-2.5">
                        <span className="truncate text-[0.95rem] font-medium text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
                          {article.title}
                        </span>
                        {filter === 'all' && (
                          <span className="hidden shrink-0 rounded-md bg-[var(--surface)] px-1.5 py-0.5 text-[0.7rem] text-[var(--text-muted)] transition-colors group-hover:bg-[var(--surface-elevated)] sm:inline-block">
                            {CategoryLabels[article.category]}
                          </span>
                        )}
                      </span>
                      <time
                        dateTime={article.date || undefined}
                        className="shrink-0 text-xs tabular-nums text-[var(--text-muted)] sm:text-sm"
                      >
                        {formatShortDate(article.date)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))
        )}
      </section>
    </motion.div>
  )
}
