import Card from '../ui/Card.tsx'

interface StatTileProps {
  label: string
  value: string
  unit?: string
  hint?: string
}

export default function StatTile({ label, value, unit, hint }: StatTileProps) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-1 text-[1.75rem] font-bold tracking-tight text-fg">
        {value}
        {unit && (
          <span className="ml-1 text-base font-medium text-muted">
            {unit}
          </span>
        )}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  )
}
