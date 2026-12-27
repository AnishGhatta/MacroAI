import { useId, useMemo, useRef, useState } from 'react'
import { useFoodSearch } from '../../hooks/useFoodSearch.ts'
import { useMealAnalysis } from '../../hooks/useMealAnalysis.ts'
import { getFoodDetails } from '../../services/foodSearch/client.ts'
import { searchErrorMessage } from '../../services/foodSearch/errors.ts'
import type { FoodEntryInput, MealType } from '../../types/food.ts'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import {
  applyManualFood,
  applyMatchedFood,
  canLogReviewedMeal,
  logBlockedReason,
  removeReviewFood,
  reviewFoodFromMatch,
  reviewedMealToEntries,
  reviewTotals,
  updateReviewFood,
  type ReviewFood,
} from '../../utils/mealReview.ts'
import { useDiscardGuard } from '../../hooks/useDiscardGuard.ts'
import { STORAGE_SAVE_ERROR } from '../../services/storage.ts'
import Button from '../ui/Button.tsx'
import Dialog from '../ui/Dialog.tsx'
import DiscardChangesDialog from '../ui/DiscardChangesDialog.tsx'
import FoodEntryForm from './FoodEntryForm.tsx'
import FoodSearchPanel from './FoodSearchPanel.tsx'
import LoggingDateNote from './LoggingDateNote.tsx'
import MealDescribeForm from './MealDescribeForm.tsx'
import MealNutritionSummary from './MealNutritionSummary.tsx'
import MealReviewCard from './MealReviewCard.tsx'
import MealTypePicker from './MealTypePicker.tsx'

interface AiMealLogDialogProps {
  dateKey: string
  onClose: () => void
  onSave: (entries: FoodEntryInput[]) => boolean
}

type Step = 'describe' | 'review' | 'search' | 'manual'

export default function AiMealLogDialog({ dateKey, onClose, onSave }: AiMealLogDialogProps) {
  const analysis = useMealAnalysis()
  const [description, setDescription] = useState('')
  const [step, setStep] = useState<Step>('describe')
  const [foods, setFoods] = useState<ReviewFood[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [selectingId, setSelectingId] = useState<string | null>(null)
  const [selectError, setSelectError] = useState<string | undefined>()
  const [mealType, setMealType] = useState<MealType>('breakfast')
  const [logError, setLogError] = useState<string | null>(null)
  const [logging, setLogging] = useState(false)
  const loggingLock = useRef(false)
  const matchRequest = useRef(0)
  const search = useFoodSearch(query, step === 'search')

  const totals = useMemo(() => reviewTotals(foods), [foods])
  const blockedReason = logBlockedReason(foods)
  const logReasonId = useId()
  const analyzing = analysis.status === 'parsing' || analysis.status === 'matching'
  const dirty = description.trim() !== '' || step !== 'describe' || analyzing
  const { confirmDiscard, requestClose, keepEditing, discard } = useDiscardGuard(dirty, () => {
    analysis.reset()
    onClose()
  })
  const statusMessage =
    analysis.status === 'parsing'
      ? 'Interpreting your meal…'
      : analysis.status === 'matching'
        ? 'Finding nutrition information…'
        : undefined

  const closeDialog = requestClose

  const chooseUsdaFood = async (result: FoodSearchResult) => {
    if (!editingId) return
    const request = matchRequest.current + 1
    matchRequest.current = request
    setSelectingId(result.id)
    setSelectError(undefined)
    try {
      const details = await getFoodDetails(result.id)
      if (matchRequest.current !== request) return
      setFoods((current) =>
        current.map((item) => (item.id === editingId ? applyMatchedFood(item, details, true) : item)),
      )
      setEditingId(null)
      setQuery('')
      setStep('review')
    } catch (error) {
      if (matchRequest.current !== request) return
      if (result.servings.length > 0) {
        setFoods((current) =>
          current.map((item) => (item.id === editingId ? applyMatchedFood(item, result, true) : item)),
        )
        setEditingId(null)
        setQuery('')
        setStep('review')
        return
      }
      setSelectError(searchErrorMessage(error))
    } finally {
      if (matchRequest.current === request) setSelectingId(null)
    }
  }

  const chooseAlternative = async (item: ReviewFood, foodId: string) => {
    const alternative = item.alternatives.find((food) => food.id === foodId)
    if (!alternative) return
    const request = matchRequest.current + 1
    matchRequest.current = request
    try {
      const details = await getFoodDetails(alternative.id)
      if (matchRequest.current !== request) return
      setFoods((current) =>
        current.map((food) => (food.id === item.id ? applyMatchedFood(food, details, true) : food)),
      )
    } catch {
      if (matchRequest.current !== request) return
      setFoods((current) =>
        current.map((food) =>
          food.id === item.id ? applyMatchedFood(food, alternative, true) : food,
        ),
      )
    }
  }

  const saveManual = (entry: FoodEntryInput) => {
    if (!editingId) return
    setFoods((current) =>
      current.map((item) =>
        item.id === editingId
          ? applyManualFood(item, {
              name: entry.name,
              serving: entry.serving,
              calories: entry.calories,
              proteinGrams: entry.proteinGrams,
              carbGrams: entry.carbGrams,
              fatGrams: entry.fatGrams,
            })
          : item,
      ),
    )
    setEditingId(null)
    setStep('review')
  }

  const logMeal = () => {
    if (loggingLock.current || logging) return
    const converted = reviewedMealToEntries(foods, mealType, dateKey)
    if (!converted.ok) {
      setLogError(converted.message)
      return
    }
    loggingLock.current = true
    setLogging(true)
    if (!onSave(converted.entries)) {
      loggingLock.current = false
      setLogging(false)
      setLogError(STORAGE_SAVE_ERROR)
    }
  }

  const title =
    step === 'search' ? 'Choose a food' : step === 'manual' ? 'Enter food manually' : 'Log with AI'

  return (
    <>
    <Dialog
      title={title}
      onClose={closeDialog}
      wide
      layout="sheet"
      footer={
        step === 'review' ? (
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
              onClick={() => {
                setStep('describe')
                setLogError(null)
              }}
            >
              Back
            </Button>
            <Button
              type="button"
              className="min-h-11 min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
              disabled={!canLogReviewedMeal(foods) || logging}
              aria-describedby={blockedReason ? logReasonId : undefined}
              onClick={logMeal}
            >
              Log meal
            </Button>
          </div>
        ) : undefined
      }
    >
      <LoggingDateNote dateKey={dateKey} />
      {step === 'describe' && (
        <>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Describe what you ate. You can review and correct every food before it is logged.
          </p>
          <MealDescribeForm
            value={description}
            analyzing={analyzing}
            statusMessage={statusMessage}
            error={analysis.error}
            onChange={setDescription}
            onAnalyze={() => {
              void analysis.analyze(description).then((matched) => {
                if (!matched) return
                setFoods(matched.foods.map((match) => reviewFoodFromMatch(match, crypto.randomUUID())))
                setStep('review')
              })
            }}
            onCancel={closeDialog}
          />
        </>
      )}

      {step === 'review' && (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            Review each food, fix anything that looks wrong, then log the meal.
          </p>
          {foods.length === 0 && (
            <p className="text-sm leading-relaxed text-muted" role="status">
              All detected foods were removed. Go back to edit the description, or cancel.
            </p>
          )}
          <div className="space-y-2">
            {foods.map((item) => (
              <MealReviewCard
                key={item.id}
                item={item}
                onQuantityChange={(value) =>
                  setFoods((current) => updateReviewFood(current, item.id, { quantityText: value }))
                }
                onServingChange={(servingId) =>
                  setFoods((current) =>
                    updateReviewFood(current, item.id, {
                      servingId: servingId || null,
                      quantityText: item.quantityText || '1',
                      clarification: servingId ? null : item.clarification,
                    }),
                  )
                }
                onConfirmMatch={() =>
                  setFoods((current) => updateReviewFood(current, item.id, { confirmed: true }))
                }
                onChooseAlternative={(foodId) => {
                  void chooseAlternative(item, foodId)
                }}
                onSearch={() => {
                  setEditingId(item.id)
                  setQuery(item.parsed.name)
                  setStep('search')
                }}
                onManual={() => {
                  setEditingId(item.id)
                  setStep('manual')
                }}
                onRemove={() => setFoods((current) => removeReviewFood(current, item.id))}
              />
            ))}
          </div>

          <MealNutritionSummary totals={totals} />

          <MealTypePicker name="ai-meal-type" value={mealType} onChange={setMealType} />

          {blockedReason && (
            <p id={logReasonId} className="text-sm leading-relaxed text-warning" role="status">
              {blockedReason}
            </p>
          )}

          {logError && (
            <p className="text-sm text-danger" role="alert">
              {logError}
            </p>
          )}

        </div>
      )}

      {step === 'search' && (
        <>
          <button
            type="button"
            className="mt-3 min-h-11 text-sm font-semibold text-accent-text hover:text-accent-text"
            onClick={() => {
              setStep('review')
              setEditingId(null)
            }}
          >
            Back to review
          </button>
          <FoodSearchPanel
            query={query}
            onQueryChange={setQuery}
            search={search}
            selectingId={selectingId}
            selectError={selectError}
            onSelect={(result) => {
              void chooseUsdaFood(result)
            }}
            onManual={() => setStep('manual')}
          />
        </>
      )}

      {step === 'manual' && (
        <>
          <button
            type="button"
            className="mt-3 min-h-11 text-sm font-semibold text-accent-text hover:text-accent-text"
            onClick={() => {
              setStep('review')
              setEditingId(null)
            }}
          >
            Back to review
          </button>
          <FoodEntryForm
            key={editingId ?? 'manual'}
            dateKey={dateKey}
            submitLabel="Use this food"
            onCancel={() => {
              setStep('review')
              setEditingId(null)
            }}
            onSubmit={saveManual}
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
