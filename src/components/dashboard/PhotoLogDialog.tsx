import { useId, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { useFoodSearch } from '../../hooks/useFoodSearch.ts'
import { useMealPhotoAnalysis } from '../../hooks/useMealPhotoAnalysis.ts'
import { useMealPhotoCamera } from '../../hooks/useMealPhotoCamera.ts'
import { getFoodDetails } from '../../services/foodSearch/client.ts'
import { searchErrorMessage } from '../../services/foodSearch/errors.ts'
import { isMealPhotoError, mealPhotoErrorMessage } from '../../services/mealPhoto/errors.ts'
import type { FoodEntryInput, MealType } from '../../types/food.ts'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import {
  applyManualFood,
  applyMatchedFood,
  canLogReviewedMeal,
  confirmAllEstimatedPortions,
  confirmEstimatedPortion,
  logBlockedReason,
  needsPortionConfirmation,
  removeReviewFood,
  reviewFoodFromMatch,
  reviewedMealToEntries,
  reviewTotals,
  updateReviewFood,
  updateReviewQuantity,
  updateReviewServing,
  type ReviewFood,
} from '../../utils/mealReview.ts'
import { selectMealPhotoFile } from '../../utils/mealPhotoPrepare.ts'
import { useDiscardGuard } from '../../hooks/useDiscardGuard.ts'
import { STORAGE_SAVE_ERROR } from '../../services/storage.ts'
import Button from '../ui/Button.tsx'
import Dialog from '../ui/Dialog.tsx'
import DiscardChangesDialog from '../ui/DiscardChangesDialog.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import FoodEntryForm from './FoodEntryForm.tsx'
import FoodSearchPanel from './FoodSearchPanel.tsx'
import LoggingDateNote from './LoggingDateNote.tsx'
import MealNutritionSummary from './MealNutritionSummary.tsx'
import MealPhotoCamera from './MealPhotoCamera.tsx'
import MealReviewCard from './MealReviewCard.tsx'
import MealTypePicker from './MealTypePicker.tsx'

interface PhotoLogDialogProps {
  dateKey: string
  onClose: () => void
  onSave: (entries: FoodEntryInput[]) => boolean
}

type Step = 'photo' | 'review' | 'search' | 'manual'

export default function PhotoLogDialog({ dateKey, onClose, onSave }: PhotoLogDialogProps) {
  const fileInputId = useId()
  const cameraInputId = useId()
  const dropHintId = useId()
  const logReasonId = useId()
  const analysis = useMealPhotoAnalysis()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const matchRequest = useRef(0)
  const loggingLock = useRef(false)
  const [dragging, setDragging] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [photoSource, setPhotoSource] = useState<'camera' | 'upload' | null>(null)
  const [step, setStep] = useState<Step>('photo')
  const [foods, setFoods] = useState<ReviewFood[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [selectingId, setSelectingId] = useState<string | null>(null)
  const [selectError, setSelectError] = useState<string | undefined>()
  const [mealType, setMealType] = useState<MealType>('breakfast')
  const [logError, setLogError] = useState<string | null>(null)
  const [logging, setLogging] = useState(false)
  const camera = useMealPhotoCamera(cameraOpen)
  const search = useFoodSearch(query, step === 'search')

  const totals = useMemo(() => reviewTotals(foods), [foods])
  const blockedReason = logBlockedReason(foods)
  const preparing = analysis.status === 'preparing'
  const analyzing = analysis.status === 'analyzing'
  const matching = analysis.status === 'matching'
  const busy = preparing || analyzing || matching
  const dirty = Boolean(analysis.photo) || cameraOpen || step !== 'photo' || busy
  const { confirmDiscard, requestClose, keepEditing, discard } = useDiscardGuard(dirty, () => {
    camera.stop()
    analysis.reset()
    onClose()
  })
  const pendingPortions = foods.some(needsPortionConfirmation)
  const statusMessage = preparing
    ? 'Preparing your photo...'
    : analyzing
      ? 'Identifying foods and estimating portions...'
      : matching
        ? 'Finding nutrition information…'
        : undefined

  const closeDialog = requestClose

  const resetReview = () => {
    setFoods([])
    setEditingId(null)
    setQuery('')
    setLogError(null)
    setStep('photo')
  }

  const closeCamera = () => {
    camera.stop()
    setCameraOpen(false)
  }

  const openCamera = () => {
    if (busy) return
    analysis.clearPhoto()
    resetReview()
    setPhotoSource(null)
    setCameraOpen(true)
  }

  const handleFiles = (files: FileList | File[] | null, source: 'camera' | 'upload' = 'upload') => {
    if (busy) return
    try {
      const file = selectMealPhotoFile(files)
      closeCamera()
      resetReview()
      setPhotoSource(source)
      void analysis.selectPhoto(file)
    } catch (error) {
      analysis.reportSelectionError(
        isMealPhotoError(error) && error.message === 'Select one photo at a time.'
          ? 'Select one photo at a time.'
          : mealPhotoErrorMessage(error),
      )
    }
  }

  const capturePhoto = async () => {
    const file = await camera.capture()
    if (!file) return
    handleFiles([file], 'camera')
  }

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(
      event.target.files,
      event.currentTarget === cameraInputRef.current ? 'camera' : 'upload',
    )
    event.target.value = ''
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    handleFiles(event.dataTransfer.files)
  }

  const startReview = (matchedFoods: ReviewFood[]) => {
    setFoods(matchedFoods)
    setStep('review')
  }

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
    step === 'search'
      ? 'Choose a food'
      : step === 'manual'
        ? 'Enter food manually'
        : cameraOpen
          ? 'Take photo'
          : 'Log with photo'

  return (
    <>
    <Dialog
      title={title}
      onClose={closeDialog}
      wide
      layout="sheet"
      footer={
        cameraOpen ? (
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
              onClick={closeCamera}
            >
              Upload photo
            </Button>
            <button
              type="button"
              aria-label={camera.status === 'capturing' ? 'Capturing photo' : 'Capture photo'}
              disabled={camera.status !== 'live'}
              className={`mx-auto inline-flex size-16 shrink-0 items-center justify-center rounded-full border-4 border-accent bg-accent text-on-accent shadow-card disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
              onClick={() => {
                void capturePhoto()
              }}
            >
              <span className="size-10 rounded-full bg-on-accent/15" aria-hidden="true" />
            </button>
            <span className="hidden min-w-[8rem] sm:block" aria-hidden="true" />
          </div>
        ) : step === 'review' ? (
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
              onClick={() => {
                setStep('photo')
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
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose a meal photo"
        onChange={onFileChange}
      />
      <input
        ref={cameraInputRef}
        id={cameraInputId}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-label="Take a meal photo with the device camera"
        onChange={onFileChange}
      />

      {step === 'photo' && cameraOpen && (
        <>
          <MealPhotoCamera
            videoRef={camera.videoRef}
            status={camera.status}
            error={camera.error}
            canSwitch={camera.canSwitch}
            onSwitch={() => {
              void camera.switchCamera()
            }}
          />
          {camera.status === 'error' && (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                className="min-h-11 sm:flex-1"
                onClick={() => fileInputRef.current?.click()}
              >
                Upload photo
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 sm:flex-1"
                onClick={() => cameraInputRef.current?.click()}
              >
                Use device camera
              </Button>
            </div>
          )}
        </>
      )}

      {step === 'photo' && !cameraOpen && (
        <>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Take a photo of your meal or upload one. MacroAI will identify visible foods, estimate
            portions, and look up USDA nutrition. Nothing is logged until you review and confirm the
            meal.
          </p>

          {!analysis.photo && (
            <div
              className={`mt-4 rounded-2xl border border-dashed px-4 py-8 text-center ${CONTROL_MOTION} ${
                dragging ? 'border-accent-text bg-accent-soft' : 'border-border-strong bg-surface'
              }`}
              onDragEnter={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={(event) => {
                event.preventDefault()
                if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
                setDragging(false)
              }}
              onDrop={onDrop}
            >
              <p className="text-base font-semibold text-fg">Take or upload a meal photo</p>
              <p id={dropHintId} className="mt-1 text-sm leading-relaxed text-muted">
                JPEG, PNG, or WebP. One photo at a time. You can also drop a photo here. HEIC works
                only if this browser can convert it.
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button
                  type="button"
                  className="min-h-11"
                  disabled={busy}
                  onClick={openCamera}
                >
                  Take photo
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11"
                  disabled={busy}
                  aria-describedby={dropHintId}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload photo
                </Button>
              </div>
            </div>
          )}

          {analysis.previewUrl && analysis.photo && (
            <div
              className="mt-4 space-y-3"
              onDragOver={(event) => event.preventDefault()}
              onDrop={onDrop}
            >
              <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                <img
                  src={analysis.previewUrl}
                  alt="Selected meal"
                  className="mx-auto max-h-[min(24rem,50dvh)] w-full object-contain"
                />
              </div>
              <p className="truncate text-sm text-muted">{analysis.photo.fileName}</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11 sm:flex-1"
                  disabled={busy}
                  onClick={openCamera}
                >
                  {photoSource === 'camera' ? 'Retake' : 'Take photo'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11 sm:flex-1"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Replace
                </Button>
              </div>
            </div>
          )}

          {statusMessage && (
            <div
              className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3"
              aria-live="polite"
            >
              <span
                aria-hidden="true"
                className="size-4 shrink-0 animate-spin rounded-full border-2 border-border-strong border-t-accent-text motion-reduce:animate-none"
              />
              <p className="text-sm font-medium text-fg-secondary">{statusMessage}</p>
            </div>
          )}
          {analysis.error && (
            <p className="mt-3 text-sm leading-relaxed text-danger" role="alert">
              {analysis.error}
            </p>
          )}

          <div className="mt-4 flex gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
              onClick={closeDialog}
            >
              Cancel
            </Button>
            {analysis.result && analysis.status === 'error' ? (
              <Button
                type="button"
                className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
                disabled={busy}
                onClick={() => {
                  void analysis.retryMatch().then((matched) => {
                    if (!matched) return
                    startReview(matched.foods.map((match) => reviewFoodFromMatch(match, crypto.randomUUID())))
                  })
                }}
              >
                Retry nutrition lookup
              </Button>
            ) : (
              <Button
                type="button"
                className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
                disabled={!analysis.photo || busy}
                onClick={() => {
                  void analysis.analyze().then((matched) => {
                    if (!matched) return
                    startReview(matched.foods.map((match) => reviewFoodFromMatch(match, crypto.randomUUID())))
                  })
                }}
              >
                {analyzing || matching ? 'Analyzing…' : 'Analyze meal'}
              </Button>
            )}
          </div>
        </>
      )}

      {step === 'review' && (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            Photo portions and nutrition are estimates. Review each food, confirm estimated portions,
            then log the meal.
          </p>
          {analysis.previewUrl && (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              <img
                src={analysis.previewUrl}
                alt="Selected meal"
                className="mx-auto max-h-[min(16rem,36dvh)] w-full object-contain"
              />
            </div>
          )}
          {foods.length === 0 && (
            <p className="text-sm leading-relaxed text-muted" role="status">
              All detected foods were removed. Go back to choose another photo, or cancel.
            </p>
          )}
          {pendingPortions && (
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              onClick={() => setFoods((current) => confirmAllEstimatedPortions(current))}
            >
              Confirm all estimated portions
            </Button>
          )}
          <div className="space-y-2">
            {foods.map((item) => (
              <MealReviewCard
                key={item.id}
                item={item}
                onQuantityChange={(value) =>
                  setFoods((current) =>
                    current.map((food) => (food.id === item.id ? updateReviewQuantity(food, value) : food)),
                  )
                }
                onServingChange={(servingId) =>
                  setFoods((current) =>
                    current.map((food) => (food.id === item.id ? updateReviewServing(food, servingId) : food)),
                  )
                }
                onConfirmMatch={() =>
                  setFoods((current) => updateReviewFood(current, item.id, { confirmed: true }))
                }
                onConfirmPortion={() =>
                  setFoods((current) =>
                    current.map((food) => (food.id === item.id ? confirmEstimatedPortion(food) : food)),
                  )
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

          <MealTypePicker name="photo-meal-type" value={mealType} onChange={setMealType} />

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
