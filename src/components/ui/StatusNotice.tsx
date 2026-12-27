import type { ReactNode } from 'react'

type Tone = 'success' | 'warning' | 'danger' | 'neutral'

interface StatusNoticeProps {
  children: ReactNode
  tone?: Tone
  role?: 'status' | 'alert'
  className?: string
}

const TONES: Record<Tone, string> = {
  success: 'border-accent/40 bg-accent-soft text-accent-text',
  warning: 'border-warning-border bg-warning-soft text-warning',
  danger: 'border-danger/30 bg-danger-soft text-danger',
  neutral: 'border-border bg-surface text-muted',
}

export default function StatusNotice({
  children,
  tone = 'neutral',
  role = 'status',
  className = '',
}: StatusNoticeProps) {
  return (
    <p
      className={`rounded-xl border px-4 py-3 text-sm font-medium leading-relaxed ${TONES[tone]} ${className}`}
      role={role}
    >
      {children}
    </p>
  )
}
