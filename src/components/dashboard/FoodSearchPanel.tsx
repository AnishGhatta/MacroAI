import { useId } from 'react'
import type { FoodSearchState } from '../../hooks/useFoodSearch.ts'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import { formatNumber } from '../../utils/format.ts'
import { nutritionForServing, servingById } from '../../utils/foodServing.ts'
import Button from '../ui/Button.tsx'
import LoadingStatus from '../ui/LoadingStatus.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import TextField from '../ui/TextField.tsx'

interface FoodSearchPanelProps {
  query: string
  onQueryChange: (value: string) => void
  search: FoodSearchState & { retry: () => void }
  selectingId: string | null
  selectError?: string
  onSelect: (result: FoodSearchResult) => void
  onManual: () => void
  onLogWithAi?: () => void
  onLogWithPhoto?: () => void
  onScanBarcode?: () => void
  onCancel?: () => void
}

function resultMeta(result: FoodSearchResult): string {
  const serving = servingById(result, result.defaultServingId) ?? result.servings[0]
  if (!serving) return result.sourceLabel
  const parts = [result.sourceLabel]
  if (result.brand && result.brand !== result.sourceLabel) parts.push(result.brand)
  parts.push(serving.label)
  return parts.join(' · ')
}

export default function FoodSearchPanel({
  query,
  onQueryChange,
  search,
  selectingId,
  selectError,
  onSelect,
  onManual,
  onLogWithAi,
  onLogWithPhoto,
  onScanBarcode,
  onCancel,
}: FoodSearchPanelProps) {
  const searchId = useId()
  const statusId = useId()
  const busy = search.status === 'loading' || selectingId !== null

  return (
    <div className="mt-4 space-y-4">
      <TextField
        id={searchId}
        label="Search foods"
        name="food-search"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Chicken breast, banana, yogurt"
        autoComplete="off"
        enterKeyHint="search"
        aria-describedby={statusId}
        aria-busy={busy || undefined}
      />

      <div id={statusId} className="min-h-11" aria-live="polite">
        {search.status === 'idle' && (
          <p className="text-sm leading-relaxed text-muted">
            Type at least two letters. Results come from USDA FoodData Central.
          </p>
        )}
        {search.status === 'loading' && <LoadingStatus label="Searching…" />}
        {search.status === 'empty' && (
          <p className="rounded-xl border border-border bg-surface px-4 py-3 text-sm leading-relaxed text-muted" role="status">
            No foods match “{query.trim()}”. Try a simpler name, or enter it
            manually.
          </p>
        )}
        {(search.status === 'error' || search.status === 'unconfigured') && (
          <div className="space-y-3">
            <p className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm leading-relaxed text-danger" role="alert">
              {search.message}
            </p>
            {search.status === 'error' && (
              <Button type="button" variant="secondary" className="min-h-11" onClick={search.retry}>
                Retry search
              </Button>
            )}
          </div>
        )}
        {search.status === 'results' && (
          <ul className="max-h-[min(36rem,60dvh)] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface">
            {search.results.map((result) => {
              const selected = selectingId === result.id
              const nutrition = (() => {
                const serving = servingById(result, result.defaultServingId) ?? result.servings[0]
                return serving ? nutritionForServing(result, serving, 1) : null
              })()
              return (
                <li key={result.id}>
                  <button
                    type="button"
                    disabled={selectingId !== null}
                    onClick={() => onSelect(result)}
                    className={`flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left ${CONTROL_MOTION} ${FOCUS_RING} hover:bg-elevated active:bg-muted-surface disabled:cursor-wait disabled:opacity-70`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words text-fg">
                        {result.name}
                      </span>
                      <span className="mt-0.5 block text-sm break-words text-muted">
                        {selected ? 'Loading servings…' : resultMeta(result)}
                      </span>
                    </span>
                    {nutrition && (
                      <span className="mt-0.5 shrink-0 text-base font-bold tabular-nums text-fg">
                        {formatNumber(nutrition.calories)}
                        <span className="ml-0.5 text-xs font-medium text-muted">kcal</span>
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {selectError && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {selectError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Other ways to log</p>
        <div className="flex flex-wrap gap-2">
          {onLogWithAi && (
            <button
              type="button"
              onClick={onLogWithAi}
              className={`inline-flex min-h-11 items-center rounded-xl border border-border px-3 text-sm font-semibold text-fg-secondary ${CONTROL_MOTION} ${FOCUS_RING} hover:border-border-strong hover:text-fg`}
            >
              Log with AI
            </button>
          )}
          {onLogWithPhoto && (
            <button
              type="button"
              onClick={onLogWithPhoto}
              className={`inline-flex min-h-11 items-center rounded-xl border border-border px-3 text-sm font-semibold text-fg-secondary ${CONTROL_MOTION} ${FOCUS_RING} hover:border-border-strong hover:text-fg`}
            >
              Log with photo
            </button>
          )}
          {onScanBarcode && (
            <button
              type="button"
              onClick={onScanBarcode}
              className={`inline-flex min-h-11 items-center rounded-xl border border-border px-3 text-sm font-semibold text-fg-secondary ${CONTROL_MOTION} ${FOCUS_RING} hover:border-border-strong hover:text-fg`}
            >
              Scan barcode
            </button>
          )}
          <button
            type="button"
            onClick={onManual}
            className={`inline-flex min-h-11 items-center rounded-xl border border-border px-3 text-sm font-semibold text-fg-secondary ${CONTROL_MOTION} ${FOCUS_RING} hover:border-border-strong hover:text-fg`}
          >
            Enter food manually
          </button>
        </div>
        {onCancel && (
          <Button type="button" variant="secondary" className="mt-1 min-h-11 self-start" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}
