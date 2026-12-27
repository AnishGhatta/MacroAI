import type { InputHTMLAttributes } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  /** Hide the visible label when the question heading already names the field. */
  hideLabel?: boolean
  suffix?: string
  invalid?: boolean
  compact?: boolean
}

export default function TextField({
  label,
  hideLabel = false,
  suffix,
  invalid = false,
  compact = false,
  id,
  className = '',
  ...props
}: TextFieldProps) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={
          hideLabel
            ? 'sr-only'
            : 'mb-1.5 block text-sm font-medium text-fg-secondary'
        }
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={invalid || undefined}
          className={`${compact ? 'h-12 px-3 text-base' : 'h-14 px-4 text-lg'} w-full rounded-xl border bg-elevated text-fg shadow-card transition-colors motion-reduce:transition-none placeholder:text-subtle focus:outline-2 focus:outline-offset-0 focus:outline-focus ${suffix ? (compact ? 'pr-7' : 'pr-16') : ''} ${invalid ? 'border-danger' : 'border-border hover:border-border-strong'}`}
          {...props}
        />
        {suffix && (
          <span className={`pointer-events-none absolute inset-y-0 flex items-center text-sm font-medium text-muted ${compact ? 'right-2' : 'right-4'}`}>
            {suffix}
          </span>
        )}
      </div>
    </div>
  )
}
