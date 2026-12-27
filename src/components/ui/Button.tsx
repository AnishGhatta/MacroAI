import type { ButtonHTMLAttributes } from 'react'
import { FOCUS_RING } from './interactive.ts'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  fullWidth?: boolean
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-on-accent shadow-card hover:bg-accent-hover active:bg-accent-active',
  secondary:
    'border border-border bg-elevated text-fg shadow-card hover:border-border-strong hover:bg-surface active:bg-muted-surface',
  ghost: 'text-muted hover:bg-muted-surface hover:text-fg active:bg-track',
  danger:
    'bg-danger text-on-danger shadow-card hover:bg-danger-hover active:bg-danger-active',
}

export default function Button({
  variant = 'primary',
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-out motion-reduce:transition-none ${FOCUS_RING} active:translate-y-px motion-reduce:active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    />
  )
}
