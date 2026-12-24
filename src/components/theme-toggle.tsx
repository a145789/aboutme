import { Monitor, Moon, Sun } from 'lucide-react'
import { motion } from 'motion/react'
import { useTheme } from './theme-provider'
import type { Theme } from './theme-provider'

const OPTIONS: Array<{ value: Theme; label: string; Icon: typeof Monitor }> = [
  { value: 'system', label: '跟随系统', Icon: Monitor },
  { value: 'light', label: '浅色模式', Icon: Sun },
  { value: 'dark', label: '深色模式', Icon: Moon },
]

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  return (
    <div
      role="group"
      aria-label="主题模式"
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = theme === value
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-label={label}
            aria-pressed={active}
            title={label}
            className={`relative inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
              active ? 'text-[var(--text)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId="theme-mode-pill"
                transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                className="absolute inset-0 rounded-full bg-[var(--surface-elevated)] shadow-xs"
              />
            )}
            <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}
