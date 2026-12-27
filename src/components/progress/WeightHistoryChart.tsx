import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { WeighIn, WeightUnit } from '../../types/weight.ts'
import {
  formatChartDateLabel,
  maxDateTicksForWidth,
  pickAxisTickIndexes,
} from '../../utils/progressCharts.ts'
import { addLocalDays, parseLocalDateKey, toLocalDateKey } from '../../utils/dates.ts'
import { formatWeightValue, formatWeighInDate } from '../../utils/weightDisplay.ts'
import { weightFromLbs } from '../../utils/weight.ts'
import {
  mapWeightChartPoints,
  weightChartScale,
  weightChartSpanDays,
  weightChartTicks,
} from '../../utils/weightCharts.ts'
import { FOCUS_RING } from '../ui/interactive.ts'

interface WeightHistoryChartProps {
  records: readonly WeighIn[]
  rangeStart: string | null
  rangeEnd: string | null
  goalWeightLbs: number | null
  unit: WeightUnit
}

const HEIGHT = 280
const PAD = { top: 16, right: 28, bottom: 36, left: 48 }

export default function WeightHistoryChart({
  records,
  rangeStart,
  rangeEnd,
  goalWeightLbs,
  unit,
}: WeightHistoryChartProps) {
  const titleId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const points = useMemo(
    () => mapWeightChartPoints(records, rangeStart),
    [records, rangeStart],
  )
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
  const scale = weightChartScale(
    points.map((point) => point.weightLbs),
    goalWeightLbs,
  )
  const ticks = weightChartTicks(scale.min, scale.max)
  const spanDays = Math.max(1, weightChartSpanDays(rangeStart, rangeEnd))
  const dateTickCount =
    width < 420
      ? Math.min(4, spanDays + 1)
      : width < 720
        ? Math.min(5, spanDays + 1)
        : maxDateTicksForWidth(width, spanDays + 1)
  const dateTicks = pickAxisTickIndexes(Math.max(spanDays + 1, 1), dateTickCount)
  const selected = activeIndex !== null ? points[activeIndex] : null

  const xForOffset = (offset: number) => PAD.left + (offset / spanDays) * plotWidth
  const yFor = (weightLbs: number) =>
    PAD.top + plotHeight - ((weightLbs - scale.min) / (scale.max - scale.min)) * plotHeight

  const selectNearest = (event: PointerEvent<SVGSVGElement>) => {
    if (points.length === 0) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - bounds.left
    let nearest = 0
    let best = Number.POSITIVE_INFINITY
    points.forEach((point, index) => {
      const distance = Math.abs(xForOffset(point.dayOffset) - x)
      if (distance < best) {
        best = distance
        nearest = index
      }
    })
    setSelectedIndex(nearest)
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

  const line = points
    .map((point) => `${xForOffset(point.dayOffset)},${yFor(point.weightLbs)}`)
    .join(' ')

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
          Weight history chart. Points are recorded weigh-ins. Use arrow keys to inspect each
          measurement.
        </p>
        {points.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">
            No weigh-ins were recorded in this range.
          </p>
        ) : (
          <svg
            width="100%"
            height={HEIGHT}
            viewBox={`0 0 ${width} ${HEIGHT}`}
            role="img"
            aria-label={`Recorded weight history in ${unit}`}
            className="block max-w-full"
            onPointerDown={selectNearest}
            onPointerMove={(event) => {
              if (event.pointerType === 'mouse') selectNearest(event)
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
                    {weightFromLbs(tick, unit).toFixed(unit === 'kg' ? 1 : 0)}
                  </text>
                </g>
              )
            })}

            {scale.includeGoal && goalWeightLbs !== null && (
              <g>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={yFor(goalWeightLbs)}
                  y2={yFor(goalWeightLbs)}
                  className="stroke-chart-axis"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <text
                  x={PAD.left}
                  y={yFor(goalWeightLbs) - 6}
                  textAnchor="start"
                  className="fill-chart-axis text-[12px] font-medium"
                >
                  Current goal
                </text>
              </g>
            )}

            {points.length > 1 && (
              <polyline
                fill="none"
                points={line}
                className="stroke-accent-text"
                strokeWidth="2"
              />
            )}

            {points.map((point, index) => (
              <circle
                key={point.date}
                cx={xForOffset(point.dayOffset)}
                cy={yFor(point.weightLbs)}
                r={index === activeIndex ? 5 : 4}
                className="fill-accent-text stroke-elevated"
                strokeWidth="2"
              />
            ))}

            {dateTicks.map((offset) => {
              if (!rangeStart) return null
              const start = parseLocalDateKey(rangeStart)
              if (!start) return null
              const key = toLocalDateKey(addLocalDays(start, offset))
              const isFirst = offset === 0
              const isLast = offset === spanDays
              return (
                <text
                  key={key}
                  x={xForOffset(offset)}
                  y={HEIGHT - 12}
                  textAnchor={isFirst ? 'start' : isLast ? 'end' : 'middle'}
                  className="fill-chart-axis text-[12px]"
                >
                  {formatChartDateLabel(key, spanDays + 1)}
                </text>
              )
            })}
          </svg>
        )}
      </div>

      <p id={`${titleId}-detail`} className="mt-3 text-sm font-medium text-fg-secondary" aria-live="polite">
        {selected
          ? `${formatWeighInDate(selected.date)}: ${formatWeightValue(selected.weightLbs, unit)} recorded`
          : 'No recorded weigh-ins in this range.'}
        {scale.includeGoal && goalWeightLbs !== null
          ? ` Current goal: ${formatWeightValue(goalWeightLbs, unit)}.`
          : goalWeightLbs !== null
            ? ' The current goal is outside this chart scale so recorded changes stay readable.'
            : ''}
      </p>

      {points.length > 0 && (
        <details className="mt-3">
          <summary className={`cursor-pointer text-sm font-semibold text-muted ${FOCUS_RING} rounded-md`}>
            Recorded weigh-ins in this range
          </summary>
          <ul className="mt-2 space-y-1 text-sm text-fg-secondary">
            {points.map((point) => (
              <li key={point.date}>
                {formatWeighInDate(point.date)}: {formatWeightValue(point.weightLbs, unit)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
