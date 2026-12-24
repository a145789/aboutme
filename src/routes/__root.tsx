import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { THEME_INIT_SCRIPT, ThemeProvider } from '@/components/theme-provider'
import appCss from '@/styles/app.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Clen Cat' },
      { name: 'description', content: '要开心，开心，还是开心。' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>
          <MotionConfig reducedMotion="user">
            <main className="mx-auto w-full max-w-2xl px-5 py-10 sm:px-6 sm:py-16">{children}</main>
          </MotionConfig>
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
