import type { ReactNode } from 'react'
import Logo from '../../brand/Logo.tsx'
import ThemeControl from './ThemeControl.tsx'

/** Centered, mobile-first page shell for welcome, onboarding, and plan screens. */
export default function PageShell({
  children,
  width = 'max-w-xl',
}: {
  children: ReactNode
  width?: string
}) {
  return (
    <main className="min-h-dvh px-4 py-5 sm:px-6 sm:py-8 lg:py-10">
      <div className={`mx-auto w-full ${width}`}>
        <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
          <Logo markClassName="h-8 w-[4.35rem] text-accent" />
          <ThemeControl compact className="w-full sm:w-auto" />
        </div>
        {children}
      </div>
    </main>
  )
}
