import type { ReactNode } from 'react'
import { FOCUS_RING } from './interactive.ts'

interface InfoDisclosureProps {
  label: string
  children: ReactNode
}

/** Compact disclosure for caveats that should stay available without dominating the layout. */
export default function InfoDisclosure({ label, children }: InfoDisclosureProps) {
  return (
    <details className="group">
      <summary
        className={`cursor-pointer list-none text-sm font-semibold text-muted marker:content-none ${FOCUS_RING} rounded-md`}
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-flex size-5 items-center justify-center rounded-full border border-border text-[11px] font-bold"
          >
            i
          </span>
          {label}
        </span>
      </summary>
      <div className="mt-2 text-sm leading-relaxed text-muted">{children}</div>
    </details>
  )
}
