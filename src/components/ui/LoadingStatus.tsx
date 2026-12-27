interface LoadingStatusProps {
  label: string
  className?: string
}

export default function LoadingStatus({ label, className = '' }: LoadingStatusProps) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 ${className}`}
      role="status"
    >
      <span
        aria-hidden="true"
        className="size-4 shrink-0 animate-spin rounded-full border-2 border-border-strong border-t-accent-text motion-reduce:animate-none"
      />
      <p className="text-sm font-medium text-fg-secondary">{label}</p>
    </div>
  )
}
