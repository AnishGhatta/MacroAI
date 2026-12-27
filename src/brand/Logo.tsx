interface LogoMarkProps {
  className?: string
  title?: string
}

interface LogoProps {
  className?: string
  markClassName?: string
  wordmark?: boolean
  framed?: boolean
}

/** Approved Dynamic M: two filled peaks with a diagonal negative-space cut. */
const LOGO_MARK_VIEWBOX = '0 0 215 99'
const LOGO_MARK_PATHS = [
  'M62.13 1.59Q65.38 0 69.63 0.03Q73.88 0.06 78.13 2.22Q82.38 4.38 90.09 15.13Q97.81 25.88 98.81 28.5Q99.81 31.12 98 33Q96.19 34.88 88 47.41Q79.81 59.94 75.09 54.16Q70.38 48.38 69.38 49Q68.38 49.62 55.09 70.37Q41.81 91.12 39.97 92.97Q38.12 94.81 33.87 96.41Q29.62 98 18.5 98Q7.38 98 4.29 96.47Q1.19 94.94 0.62 91.03Q0.06 87.12 7.56 75.66Q15.06 64.19 15.93 63.66Q16.81 63.12 18 60.5Q19.19 57.88 35.79 33.75Q52.38 9.62 55.63 6.4Q58.88 3.19 62.13 1.59Z',
  'M138.63 1.09Q141.38 0 145.63 0.03Q149.88 0.06 153 1.62Q156.12 3.19 158.87 5.9Q161.62 8.62 187.22 46.75Q212.81 84.88 213.41 86.13Q214 87.38 214 90Q214 92.62 213.41 93.78Q212.81 94.94 210.22 96.47Q207.62 98 196 98Q184.38 98 180.78 96.47Q177.19 94.94 174.69 92.03Q172.19 89.12 164 76Q155.81 62.88 150.72 55.94Q145.62 49 143.91 50.44Q142.19 51.88 130 71Q117.81 90.12 115.47 92.47Q113.12 94.81 108.87 96.41Q104.62 98 94 98Q83.38 98 80.22 96.41Q77.06 94.81 76.06 91.47Q75.06 88.12 86.12 71Q97.19 53.88 113.28 30.75Q129.38 7.62 132.63 4.91Q135.88 2.19 138.63 1.09Z',
] as const

export function LogoMark({ className = 'h-8 w-[4.35rem]', title }: LogoMarkProps) {
  return (
    <svg
      viewBox={LOGO_MARK_VIEWBOX}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      {LOGO_MARK_PATHS.map((d) => (
        <path key={d} d={d} fill="currentColor" />
      ))}
    </svg>
  )
}

export default function Logo({
  className = '',
  markClassName = 'h-7 w-[3.8rem] text-accent',
  wordmark = true,
  framed = true,
}: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className={
          framed
            ? 'inline-flex size-10 items-center justify-center rounded-xl bg-[#101211] dark:bg-transparent'
            : undefined
        }
      >
        <LogoMark className={markClassName} />
      </span>
      {wordmark ? (
        <span className="font-brand text-xl font-bold tracking-tight text-fg lowercase">
          macroai
        </span>
      ) : (
        <span className="sr-only">MacroAI</span>
      )}
    </span>
  )
}
