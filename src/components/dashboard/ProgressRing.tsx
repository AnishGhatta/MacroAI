interface ProgressRingProps {
  percent: number
  size: number
  strokeWidth: number
  strokeClassName: string
  trackClassName?: string
}

/** Decorative ring. Pair with a progressbar or visible text for accessibility. */
export default function ProgressRing({
  percent,
  size,
  strokeWidth,
  strokeClassName,
  trackClassName = 'stroke-track',
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(100, Math.max(0, percent))
  const offset = circumference * (1 - clamped / 100)
  const center = size / 2

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="-rotate-90"
    >
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        strokeWidth={strokeWidth}
        className={trackClassName}
      />
      {clamped > 0 && (
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`${strokeClassName} transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none`}
        />
      )}
    </svg>
  )
}
