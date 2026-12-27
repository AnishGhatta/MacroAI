import type { HTMLAttributes } from 'react'

export default function Card({
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const hasBg = /\bbg-/.test(className)
  const hasBorder = /\bborder-/.test(className)
  return (
    <div
      className={`rounded-2xl border p-5 shadow-card sm:p-6 ${hasBorder ? '' : 'border-border'} ${hasBg ? '' : 'bg-elevated'} ${className}`}
      {...props}
    />
  )
}
