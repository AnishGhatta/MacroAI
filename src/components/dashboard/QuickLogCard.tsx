import Card from '../ui/Card.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface QuickLogCardProps {
  onDescribe: () => void
  onPhoto: () => void
  onBarcode: () => void
  onSearch: () => void
  onManual: () => void
}

const ACTION = `inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-elevated px-3 text-sm font-semibold text-fg-secondary hover:border-border-strong hover:bg-surface ${CONTROL_MOTION} ${FOCUS_RING}`

function CameraIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 8.5h3l1.4-2h6.2l1.4 2h3A1.5 1.5 0 0 1 21 10v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18v-8A1.5 1.5 0 0 1 4.5 8.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="14" r="3.1" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

function BarcodeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 6v12M8 6v12M10.5 6v12M14 6v12M16.5 6v12M19 6v12"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function DescribeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 7.5h14M5 12h10M5 16.5h7"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ManualIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 16.5V20h3.5L18.8 8.7l-3.5-3.5L4 16.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function QuickLogCard({
  onDescribe,
  onPhoto,
  onBarcode,
  onSearch,
  onManual,
}: QuickLogCardProps) {
  return (
    <Card className="flex h-full min-w-0 flex-col border-accent/40 p-5 sm:p-6 lg:p-7">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 3.5 13.7 9l5.8.2-4.6 3.6 1.6 5.6L12 15.6 7.5 18.4l1.6-5.6L4.5 9.2 10.3 9 12 3.5Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-fg">AI food logging</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Describe a meal, take a photo, or search foods.
          </p>
        </div>
      </div>
      <button
        type="button"
        className={`mt-5 flex min-h-14 w-full items-center gap-3 rounded-xl border border-border-strong bg-surface px-4 text-left text-[15px] text-fg-secondary hover:border-accent-text hover:bg-elevated ${CONTROL_MOTION} ${FOCUS_RING}`}
        onClick={onDescribe}
      >
        <DescribeIcon />
        Describe your meal…
      </button>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button type="button" className={ACTION} onClick={onPhoto}>
          <CameraIcon />
          Take photo
        </button>
        <button type="button" className={ACTION} onClick={onBarcode}>
          <BarcodeIcon />
          Scan barcode
        </button>
        <button type="button" className={ACTION} onClick={onSearch}>
          <SearchIcon />
          Search food
        </button>
      </div>
      <button
        type="button"
        className={`mt-4 inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-accent-text ${CONTROL_MOTION} ${FOCUS_RING}`}
        onClick={onManual}
      >
        <ManualIcon />
        Enter food manually
      </button>
    </Card>
  )
}
