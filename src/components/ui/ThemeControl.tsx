import { CONTROL_MOTION, FOCUS_RING } from './interactive.ts'
import { useTheme } from '../../theme/themeContext.ts'
import { THEME_PREFERENCES, type ThemePreference } from '../../theme/preference.ts'

const LABELS: Record<ThemePreference, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
}

export default function ThemeControl({
  compact = false,
  className = '',
}: {
  compact?: boolean
  className?: string
}) {
  const { preference, setPreference } = useTheme()

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className={`inline-flex rounded-xl border border-border bg-elevated p-1 ${compact ? '' : 'shadow-card'} ${className}`}
    >
      {THEME_PREFERENCES.map((value) => {
        const selected = preference === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`inline-flex min-h-11 items-center justify-center rounded-lg text-sm font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
              compact ? 'min-w-0 flex-1 px-2' : 'min-w-11 px-3'
            } ${
              selected
                ? 'bg-accent text-on-accent'
                : 'text-fg-secondary hover:bg-muted-surface'
            }`}
            onClick={() => setPreference(value)}
          >
            {LABELS[value]}
          </button>
        )
      })}
    </div>
  )
}
