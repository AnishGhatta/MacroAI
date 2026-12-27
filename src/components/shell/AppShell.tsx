import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Logo from '../../brand/Logo.tsx'
import ThemeControl from '../ui/ThemeControl.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import { useTheme } from '../../theme/themeContext.ts'
import { THEME_PREFERENCES, type ThemePreference } from '../../theme/preference.ts'
import { HOME_NAV_ITEMS } from './navItems.ts'
import type { HomeScreen } from '../../utils/homeRoute.ts'

interface AppShellProps {
  current: HomeScreen
  firstName: string
  onEditPlan: () => void
  onLogFood: () => void
  children: ReactNode
}

const THEME_LABELS: Record<ThemePreference, string> = {
  light: 'Light theme',
  dark: 'Dark theme',
  system: 'System theme',
}

function NavIcon({ screen }: { screen: HomeScreen }) {
  if (screen === 'progress') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M5 19V10M12 19V5M19 19v-7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 11.2 12 5l7.5 6.2V19a1 1 0 0 1-1 1h-4.2v-5.2H9.7V20H5.5a1 1 0 0 1-1-1v-7.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ProfileMenu({
  firstName,
  onEditPlan,
  align = 'right',
  showName = true,
}: {
  firstName: string
  onEditPlan: () => void
  align?: 'left' | 'right'
  showName?: boolean
}) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const itemRef = useRef<HTMLButtonElement>(null)
  const { preference, setPreference } = useTheme()

  useEffect(() => {
    if (!open) return
    itemRef.current?.focus()
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const initial = firstName.trim().charAt(0).toUpperCase() || 'P'

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className={`flex min-h-11 items-center gap-3 rounded-xl px-2 text-left hover:bg-muted-surface ${CONTROL_MOTION} ${FOCUS_RING} ${
          showName ? 'w-full' : ''
        }`}
        aria-label="Open profile menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-on-accent">
          {initial}
        </span>
        {showName && (
          <span className="min-w-0 flex-1 max-lg:hidden">
            <span className="block truncate text-[15px] font-semibold text-fg">{firstName}</span>
            <span className="block text-sm text-muted">Nutrition plan</span>
          </span>
        )}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Profile"
          className={`absolute z-30 mt-2 w-56 rounded-xl border border-border bg-elevated p-1 shadow-elevated ${
            align === 'left' ? 'bottom-full left-0' : 'top-full right-0'
          }`}
        >
          <button
            ref={itemRef}
            type="button"
            role="menuitem"
            className={`flex w-full items-center rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-fg hover:bg-surface ${CONTROL_MOTION} ${FOCUS_RING}`}
            onClick={() => {
              setOpen(false)
              onEditPlan()
            }}
          >
            Edit nutrition plan
          </button>
          <div className="my-1 border-t border-border" role="separator" />
          {THEME_PREFERENCES.map((value) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={preference === value}
              className={`flex w-full items-center rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
                preference === value ? 'bg-accent-soft text-accent-text' : 'text-fg hover:bg-surface'
              }`}
              onClick={() => setPreference(value)}
            >
              {THEME_LABELS[value]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function AppShell({
  current,
  firstName,
  onEditPlan,
  onLogFood,
  children,
}: AppShellProps) {
  const dashboard = HOME_NAV_ITEMS[0]!
  const progress = HOME_NAV_ITEMS[1]!

  return (
    <div className="min-h-dvh bg-page md:grid md:grid-cols-[5rem_minmax(0,1fr)] lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-page px-2 py-6 md:flex lg:bg-surface lg:px-5">
        <div className="flex justify-center px-1 lg:justify-start lg:px-2">
          <span className="lg:hidden">
            <Logo wordmark={false} markClassName="h-8 w-[4.35rem] text-accent" />
          </span>
          <span className="hidden lg:inline-flex">
            <Logo markClassName="h-8 w-[4.35rem] text-accent" />
          </span>
        </div>
        <nav aria-label="Main" className="mt-10 flex flex-1 flex-col gap-1.5">
          {HOME_NAV_ITEMS.map((item) => {
            const active = current === item.id
            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                className={`inline-flex min-h-12 items-center justify-center gap-3 rounded-xl px-3 text-[15px] font-semibold lg:justify-start ${CONTROL_MOTION} ${FOCUS_RING} ${
                  active
                    ? 'bg-accent text-on-accent'
                    : 'text-fg-secondary hover:bg-muted-surface'
                }`}
              >
                <NavIcon screen={item.id} />
                <span className="max-lg:sr-only">{item.label}</span>
              </a>
            )
          })}
          <button
            type="button"
            title="Nutrition plan"
            className={`mt-2 inline-flex min-h-12 items-center justify-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-fg-secondary hover:bg-muted-surface lg:justify-start ${CONTROL_MOTION} ${FOCUS_RING}`}
            onClick={onEditPlan}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
            </svg>
            <span className="max-lg:sr-only">Nutrition plan</span>
          </button>
        </nav>
        <div className="mt-4 space-y-3">
          <div className="hidden lg:block">
            <p className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted uppercase">
              Theme
            </p>
            <ThemeControl compact className="w-full" />
          </div>
          <ProfileMenu firstName={firstName} onEditPlan={onEditPlan} align="left" />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-page px-4 py-3 md:hidden">
          <Logo />
          <ProfileMenu firstName={firstName} onEditPlan={onEditPlan} showName={false} />
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 md:pb-8 lg:px-10 lg:py-9">
          {children}
        </main>

        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-elevated px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-3 items-end gap-1">
            <a
              href={dashboard.href}
              aria-current={current === 'dashboard' ? 'page' : undefined}
              className={`inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
                current === 'dashboard' ? 'text-accent-text' : 'text-muted'
              }`}
            >
              <NavIcon screen="dashboard" />
              {dashboard.label}
            </a>
            <button
              type="button"
              className={`inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold text-fg ${CONTROL_MOTION} ${FOCUS_RING}`}
              onClick={onLogFood}
            >
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-accent text-lg font-bold text-on-accent">
                +
              </span>
              Log Food
            </button>
            <a
              href={progress.href}
              aria-current={current === 'progress' ? 'page' : undefined}
              className={`inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
                current === 'progress' ? 'text-accent-text' : 'text-muted'
              }`}
            >
              <NavIcon screen="progress" />
              {progress.label}
            </a>
          </div>
        </nav>
      </div>
    </div>
  )
}
