import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

export type Theme = 'light' | 'dark' | 'system'

type ThemeContextValue = {
  theme: Theme
  resolvedTheme: 'light' | 'dark'
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('theme');var d=s==='dark'||(s!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`

function getSystemIsDark(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function applyThemeClass(isDark: boolean) {
  const root = document.documentElement
  root.classList.toggle('dark', isDark)
  root.style.colorScheme = isDark ? 'dark' : 'light'
}

const themeListeners = new Set<() => void>()
let fallbackTheme: Theme = 'system'

function readStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'system'
  try {
    const stored = window.localStorage.getItem('theme')
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored
    }
    return 'system'
  } catch {
    return fallbackTheme
  }
}

function getThemeServerSnapshot(): Theme {
  return 'system'
}

function subscribeTheme(onStoreChange: () => void): () => void {
  themeListeners.add(onStoreChange)
  const onStorage = (event: StorageEvent) => {
    if (event.key === 'theme' || event.key === null) {
      onStoreChange()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    themeListeners.delete(onStoreChange)
    window.removeEventListener('storage', onStorage)
  }
}

function subscribeSystemTheme(onStoreChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', onStoreChange)
  return () => media.removeEventListener('change', onStoreChange)
}

function getSystemThemeSnapshot(): boolean {
  return getSystemIsDark()
}

function getSystemThemeServerSnapshot(): boolean {
  return false
}

function setTheme(next: Theme) {
  const isDark = next === 'dark' || (next === 'system' && getSystemIsDark())
  const commit = () => {
    fallbackTheme = next
    applyThemeClass(isDark)
    try {
      if (next === 'system') {
        window.localStorage.removeItem('theme')
      } else {
        window.localStorage.setItem('theme', next)
      }
    } catch {
      // ignore storage errors
    }
    for (const listener of themeListeners) {
      listener()
    }
  }

  const prefersReduced =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (
    typeof document !== 'undefined' &&
    !prefersReduced &&
    'startViewTransition' in document &&
    typeof document.startViewTransition === 'function'
  ) {
    document.startViewTransition(commit)
  } else {
    commit()
  }
}

function toggleTheme() {
  const currentlyDark = document.documentElement.classList.contains('dark')
  setTheme(currentlyDark ? 'light' : 'dark')
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, readStoredTheme, getThemeServerSnapshot)
  const systemIsDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemThemeSnapshot,
    getSystemThemeServerSnapshot,
  )

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemIsDark ? 'dark' : 'light') : theme

  useEffect(() => {
    applyThemeClass(resolvedTheme === 'dark')
  }, [resolvedTheme])

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return ctx
}
