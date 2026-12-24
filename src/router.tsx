import { Link, createRouter } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { routeTree } from './routeTree.gen'

const basepath = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'

function NotFound() {
  return (
    <section className="flex flex-col items-start gap-4 py-16">
      <p className="text-sm font-medium text-[var(--text-muted)]">404</p>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">没有找到这篇文章</h1>
      <p className="text-sm text-[var(--text-muted)]">链接可能已经变更，或者内容已被移除。</p>
      <Link
        to="/"
        className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        返回首页
      </Link>
    </section>
  )
}

export function getRouter() {
  return createRouter({
    routeTree,
    basepath,
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultNotFoundComponent: NotFound,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
