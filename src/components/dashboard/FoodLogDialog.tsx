import { useEffect, useRef, useState } from 'react'
import { useDiscardGuard } from '../../hooks/useDiscardGuard.ts'
import { useFoodSearch } from '../../hooks/useFoodSearch.ts'
import { getFoodDetails } from '../../services/foodSearch/client.ts'
import { FoodSearchError, searchErrorMessage } from '../../services/foodSearch/errors.ts'
import type { FoodEntry, FoodEntryInput } from '../../types/food.ts'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import {
  EMPTY_FOOD_FORM,
  FOOD_LIMITS,
  foodFormValuesFromEntry,
} from '../../utils/foodForm.ts'
import { createRequestGate } from '../../utils/requestGate.ts'
import { createSubmitLock } from '../../utils/submitLock.ts'
import Dialog from '../ui/Dialog.tsx'
import DiscardChangesDialog from '../ui/DiscardChangesDialog.tsx'
import FoodConfirmPanel from './FoodConfirmPanel.tsx'
import FoodEntryForm from './FoodEntryForm.tsx'
import FoodSearchPanel from './FoodSearchPanel.tsx'
import LoggingDateNote from './LoggingDateNote.tsx'

interface FoodLogDialogProps {
  dateKey: string
  entry?: FoodEntry
  saveError?: string | null
  onClose: () => void
  onSave: (input: FoodEntryInput) => boolean
  onLogWithAi?: () => void
  onLogWithPhoto?: () => void
  onScanBarcode?: () => void
  initialMode?: 'search' | 'manual'
}

type AddMode = 'search' | 'confirm' | 'manual'

function foodWithSearchServing(
  searchResult: FoodSearchResult,
  details: FoodSearchResult,
): FoodSearchResult {
  const searchDefault = searchResult.servings.find(
    (serving) => serving.id === searchResult.defaultServingId,
  )
  const matched = searchDefault
    ? details.servings.find((serving) => serving.label === searchDefault.label)
    : undefined
  return matched ? { ...details, defaultServingId: matched.id } : details
}

export default function FoodLogDialog({
  dateKey,
  entry,
  saveError,
  onClose,
  onSave,
  onLogWithAi,
  onLogWithPhoto,
  onScanBarcode,
  initialMode = 'search',
}: FoodLogDialogProps) {
  const editing = Boolean(entry)
  const [mode, setMode] = useState<AddMode>(initialMode)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<FoodSearchResult | null>(null)
  const [selectingId, setSelectingId] = useState<string | null>(null)
  const [selectError, setSelectError] = useState<string | undefined>()
  const [formDirty, setFormDirty] = useState(false)
  const detailGate = useRef(createRequestGate())
  const detailAbort = useRef<AbortController | null>(null)
  const selectingLock = useRef(false)
  const saveLock = useRef(createSubmitLock())
  const search = useFoodSearch(query, !editing && mode === 'search')
  const dirty = editing ? formDirty : mode === 'confirm' || (mode === 'manual' && formDirty)
  const { confirmDiscard, requestClose, keepEditing, discard } = useDiscardGuard(dirty, onClose)

  useEffect(() => {
    const gate = detailGate.current
    return () => {
      detailAbort.current?.abort()
      gate.cancel()
    }
  }, [])

  const closeAfterSave = (input: FoodEntryInput) => {
    if (!saveLock.current.tryAcquire()) return
    if (onSave(input)) {
      onClose()
      return
    }
    saveLock.current.release()
  }

  const chooseResult = async (result: FoodSearchResult) => {
    if (selectingLock.current) return
    selectingLock.current = true
    detailAbort.current?.abort()
    const controller = new AbortController()
    detailAbort.current = controller
    const requestId = detailGate.current.next()
    setSelectingId(result.id)
    setSelectError(undefined)
    try {
      const details = await getFoodDetails(result.id, { signal: controller.signal })
      if (!detailGate.current.isCurrent(requestId)) return
      setSelected(foodWithSearchServing(result, details))
      setMode('confirm')
    } catch (error) {
      if (!detailGate.current.isCurrent(requestId)) return
      if (error instanceof FoodSearchError && error.code === 'aborted') return
      if (result.servings.length > 0) {
        setSelected(result)
        setMode('confirm')
        return
      }
      setSelectError(searchErrorMessage(error))
    } finally {
      if (detailGate.current.isCurrent(requestId)) {
        selectingLock.current = false
        setSelectingId(null)
      }
    }
  }

  if (editing) {
    return (
      <>
        <Dialog title="Edit food" onClose={requestClose} layout="sheet">
          <LoggingDateNote dateKey={entry?.date ?? dateKey} />
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Update the calories and macros yourself. Nothing is estimated.
          </p>
          <FoodEntryForm
            key={entry?.id ?? 'edit'}
            dateKey={dateKey}
            initialValues={entry ? foodFormValuesFromEntry(entry) : undefined}
            submitLabel="Save Changes"
            saveError={saveError}
            onDirtyChange={setFormDirty}
            onCancel={requestClose}
            onSubmit={closeAfterSave}
          />
        </Dialog>
        {confirmDiscard && (
          <DiscardChangesDialog onKeepEditing={keepEditing} onDiscard={discard} />
        )}
      </>
    )
  }

  const subtitle =
    mode === 'manual'
      ? 'Enter the calories and macros yourself. Nothing is estimated.'
      : mode === 'confirm'
        ? 'Nutrition comes from USDA FoodData Central for the serving you choose.'
        : 'Search USDA FoodData Central, or enter a food yourself.'

  return (
    <>
      <Dialog title="Log food" onClose={requestClose} layout="sheet">
        <LoggingDateNote dateKey={dateKey} />
        <p className="mt-3 text-sm leading-relaxed text-muted">{subtitle}</p>
        {mode === 'search' && (
          <FoodSearchPanel
            query={query}
            onQueryChange={setQuery}
            search={search}
            selectingId={selectingId}
            selectError={selectError}
            onSelect={(result) => {
              void chooseResult(result)
            }}
            onManual={() => setMode('manual')}
            onLogWithAi={onLogWithAi}
            onLogWithPhoto={onLogWithPhoto}
            onScanBarcode={onScanBarcode}
            onCancel={requestClose}
          />
        )}
        {mode === 'confirm' && selected && (
          <FoodConfirmPanel
            dateKey={dateKey}
            result={selected}
            saveError={saveError}
            onBack={() => {
              setSelected(null)
              setMode('search')
            }}
            onManual={() => setMode('manual')}
            onAdd={closeAfterSave}
          />
        )}
        {mode === 'manual' && (
          <>
            <button
              type="button"
              className="mt-3 min-h-11 text-sm font-semibold text-accent-text transition-colors duration-150 ease-out motion-reduce:transition-none hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              onClick={() => setMode('search')}
            >
              Back to search
            </button>
            <FoodEntryForm
              key="manual"
              dateKey={dateKey}
              initialValues={
                query.trim()
                  ? {
                      ...EMPTY_FOOD_FORM,
                      name: query.trim().slice(0, FOOD_LIMITS.nameMaxLength),
                    }
                  : undefined
              }
              submitLabel="Add Food"
              saveError={saveError}
              onDirtyChange={setFormDirty}
              onCancel={requestClose}
              onSubmit={closeAfterSave}
            />
          </>
        )}
      </Dialog>
      {confirmDiscard && (
        <DiscardChangesDialog onKeepEditing={keepEditing} onDiscard={discard} />
      )}
    </>
  )
}
