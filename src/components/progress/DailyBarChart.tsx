import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import {
  chartAxisMax,
  chartAxisTicks,
  formatChartDateLabel,
  formatChartDetailDate,
  mapSeriesToPoints,
  maxDateTicksForWidth,
  pickAxisTickIndexes,
  recordedZeroMarkerHeight,
} from '../../utils/progressCharts.ts'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface DailyBarChartProps {
  dates: readonly string[]
  values: readonly (number | null)[]
  target: number | null
  unitLabel: string
  metricLabel: string
  barClassName: string
  formatValue: (value: number) => string
  missingLabel: string
  recordedZeroLabel: string
  onOpenDate?: (dateKey: string) => void
}

const HEIGHT = 280
const PAD = { top: 18, right: 14, bottom: 40, left: 48 }

export default function DailyBarChart({
  dates,
  values,
  target,
  unitLabel,
  metricLabel,
  barClassName,
  formatValue,
  missingLabel,
  recordedZeroLabel,
  onOpenDate,
}: DailyBarChartProps) {
  const titleId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const points = useMemo(() => mapSeriesToPoints(dates, values), [dates, values])
  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    points.length > 0 ? points.length - 1 : null,
  )
  const activeIndex =
    selectedIndex === null || points.length === 0
      ? null
      : Math.min(selectedIndex, points.length - 1)

  useEffect(() => {
    const node = wrapRef.current
    if (!node) return
    const update = () => setWidth(Math.max(280, Math.round(node.clientWidth)))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const plotWidth = Math.max(1, width - PAD.left - PAD.right)
  const plotHeight = HEIGHT - PAD.top - PAD.bottom
  const max = chartAxisMax(values, target)
  const ticks = chartAxisTicks(max)
  const dateTicks = pickAxisTickIndexes(
    points.length,
    maxDateTicksForWidth(width, points.length),
  )
  const slot = points.length > 0 ? plotWidth / points.length : plotWidth
  const barWidth = Math.max(2, Math.min(28, slot * 0.62))
  const selected = activeIndex !== null ? points[activeIndex] : null

  const yFor = (value: number) => PAD.top + plotHeight - (value / max) * plotHeight

  const selectFromPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (points.length === 0) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - bounds.left - PAD.left
    const index = Math.min(points.length - 1, Math.max(0, Math.floor(x / slot)))
    setSelectedIndex(index)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (points.length === 0 || activeIndex === null) return
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const delta = event.key === 'ArrowRight' ? 1 : -1
      setSelectedIndex(Math.min(points.length - 1, Math.max(0, activeIndex + delta)))
    }
    if (event.key === 'Home') {
      event.preventDefault()
      setSelectedIndex(0)
    }
    if (event.key === 'End') {
      event.preventDefault()
      setSelectedIndex(points.length - 1)
    }
  }

  const selectedText = selected
    ? selected.recorded
      ? selected.value === 0
        ? `${formatChartDetailDate(selected.date)}: ${recordedZeroLabel}`
        : `${formatChartDetailDate(selected.date)}: ${formatValue(selected.value ?? 0)} recorded`
      : `${formatChartDetailDate(selected.date)}: ${missingLabel}`
    : 'No dates in this range.'

  return (
    <div className="min-w-0">
      <div
        ref={wrapRef}
        tabIndex={0}
        role="group"
        aria-labelledby={titleId}
        aria-describedby={`${titleId}-detail`}
        className={`min-w-0 rounded-xl ${FOCUS_RING}`}
        onKeyDown={onKeyDown}
      >
        <p id={titleId} className="sr-only">
          {metricLabel} history chart. Use arrow keys to inspect each date.
        </p>
        <svg
          width="100%"
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={`${metricLabel} by date, in ${unitLabel}`}
          className="block max-w-full"
          onPointerDown={selectFromPointer}
          onPointerMove={(event) => {
            if (event.pointerType === 'mouse') selectFromPointer(event)
          }}
        >
          {ticks.map((tick) => {
            const y = yFor(tick)
            return (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y}
                  y2={y}
                  className="stroke-chart-grid"
                />
                <text
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-chart-axis text-[12px]"
                >
                  {tick >= 10 ? Math.round(tick) : Number(tick.toFixed(1))}
                </text>
              </g>
            )
          })}

          {target !== null && target > 0 && (
            <g>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={yFor(target)}
                y2={yFor(target)}
                className="stroke-chart-axis"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={width - PAD.right}
                y={yFor(target) - 6}
                textAnchor="end"
                className="fill-chart-axis text-[12px] font-medium"
              >
                Current target
              </text>
            </g>
          )}

          {points.map((point, index) => {
            const x = PAD.left + slot * index + (slot - barWidth) / 2
            const selectedBar = index === activeIndex
            if (!point.recorded || point.value === null) {
              return (
                <rect
                  key={point.date}
                  x={PAD.left + slot * index}
                  y={PAD.top}
                  width={slot}
                  height={plotHeight}
                  className="fill-transparent"
                />
              )
            }

            const height =
              point.value === 0
                ? recordedZeroMarkerHeight(plotHeight)
                : Math.max(2, (point.value / max) * plotHeight)
            const y = PAD.top + plotHeight - height
            return (
              <rect
                key={point.date}
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx={Math.min(4, barWidth / 2)}
                className={`${barClassName} ${selectedBar ? 'opacity-100' : 'opacity-80'}`}
              />
            )
          })}

          {dateTicks.map((index) => {
            const point = points[index]
            if (!point) return null
            const x = PAD.left + slot * index + slot / 2
            return (
              <text
                key={point.date}
                x={x}
                y={HEIGHT - 12}
                textAnchor="middle"
                className="fill-chart-axis text-[12px]"
              >
                {formatChartDateLabel(point.date, points.length)}
              </text>
            )
          })}
        </svg>
      </div>

      <div
        id={`${titleId}-detail`}
        className="mt-3 flex flex-col gap-2 rounded-xl bg-surface px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-sm font-medium text-fg-secondary" aria-live="polite">
          {selectedText}
          {target !== null && selected?.recorded
            ? ` Current target: ${formatValue(target)}.`
            : ''}
        </p>
        {selected && onOpenDate && (
          <button
            type="button"
            className={`inline-flex min-h-11 items-center justify-center rounded-xl px-3 text-sm font-semibold text-accent-text hover:bg-elevated ${CONTROL_MOTION} ${FOCUS_RING}`}
            onClick={() => onOpenDate(selected.date)}
          >
            Open in diary
          </button>
        )}
      </div>

      <details className="mt-3">
        <summary
          className={`cursor-pointer text-sm font-semibold text-muted ${FOCUS_RING} rounded-md`}
        >
          Daily values
        </summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{metricLabel} values by date</caption>
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">Date</th>
                <th className="px-3 py-2 font-semibold">{metricLabel}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date} className="border-t border-border">
                  <td className="px-3 py-2 text-fg-secondary">
                    {formatChartDetailDate(point.date)}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-fg">
                    {point.recorded && point.value !== null
                      ? point.value === 0
                        ? recordedZeroLabel
                        : formatValue(point.value)
                      : missingLabel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
