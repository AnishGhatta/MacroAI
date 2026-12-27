import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import type { BarcodeProduct, BarcodeServing } from '../../types/barcode.ts'
import type { FoodEntryInput, MealType } from '../../types/food.ts'
import { nutritionForBarcodeServing } from '../../utils/barcodeServing.ts'
import {
  barcodeProductToEntry,
  canLogBarcodeProduct,
  type BarcodeLogErrors,
} from '../../utils/barcodeToEntry.ts'
import Button from '../ui/Button.tsx'
import { useDialogFooterMount } from '../ui/dialogFooterMount.ts'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import TextField from '../ui/TextField.tsx'
import MealTypePicker from './MealTypePicker.tsx'
import NutritionPreview from './NutritionPreview.tsx'

const REASON_LABELS: Record<string, string> = {
  missing_name: 'The product name is missing.',
  missing_nutrition: 'Nutrition information is incomplete.',
  missing_serving: 'A labeled serving is missing.',
  ambiguous_serving: 'The serving size is unclear.',
  incompatible_units: 'Some package units do not match the nutrition basis.',
}

interface BarcodeReviewPanelProps {
  dateKey: string
  product: BarcodeProduct
  mealType: MealType
  onMealTypeChange: (mealType: MealType) => void
  onBack: () => void
  onManual: (serving: BarcodeServing | undefined, quantityText: string) => void
  onAdd: (entry: FoodEntryInput) => void
  saveError?: string | null
}

function servingById(product: BarcodeProduct, id: string): BarcodeServing | undefined {
  return product.servings.find((serving) => serving.id === id)
}

export default function BarcodeReviewPanel({
  dateKey,
  product,
  mealType,
  onMealTypeChange,
  onBack,
  onManual,
  onAdd,
  saveError,
}: BarcodeReviewPanelProps) {
  const servingId = useId()
  const quantityId = useId()
  const servingRef = useRef<HTMLSelectElement>(null)
  const loggingLock = useRef(false)
  const footerMount = useDialogFooterMount()
  const formId = useId()
  const [servingKey, setServingKey] = useState(product.defaultServingId ?? product.servings[0]?.id ?? '')
  const [quantityText, setQuantityText] = useState('1')
  const [errors, setErrors] = useState<BarcodeLogErrors>({})
  const loggable = canLogBarcodeProduct(product)
  const serving = servingById(product, servingKey) ?? product.servings[0]
  const quantity = Number(quantityText)
  const preview =
    serving && Number.isFinite(quantity) && quantity > 0
      ? nutritionForBarcodeServing(product, serving, quantity)
      : serving
        ? nutritionForBarcodeServing(product, serving, 1)
        : null

  useEffect(() => {
    servingRef.current?.focus()
  }, [])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (loggingLock.current) return
    if (!serving) {
      setErrors({ nutrition: 'Choose a serving.' })
      return
    }
    const parsed = barcodeProductToEntry({
      product,
      serving,
      quantityText,
      mealType,
      dateKey,
    })
    if (!parsed.ok) {
      setErrors(parsed.errors)
      return
    }
    loggingLock.current = true
    setErrors({})
    onAdd(parsed.entry)
  }

  const bumpQuantity = (delta: number) => {
    const current = Number(quantityText)
    const base = Number.isFinite(current) && current > 0 ? current : 1
    const next = Math.round((base + delta) * 100) / 100
    if (next < 0.01 || next > 99) return
    setQuantityText(String(next))
  }

  const actions = (
    <>
      <div className="flex gap-3">
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
          onClick={onBack}
        >
          Back
        </Button>
        <Button
          type="submit"
          form={footerMount ? formId : undefined}
          disabled={!loggable}
          className="min-h-11 min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
        >
          Add Food
        </Button>
      </div>
      <button
        type="button"
        onClick={() => onManual(serving, quantityText)}
        className={`mt-2 min-h-11 text-sm font-semibold text-accent-text ${CONTROL_MOTION} ${FOCUS_RING}`}
      >
        Enter or correct manually
      </button>
    </>
  )

  return (
    <form id={formId} className="mt-4 space-y-4 pb-2" onSubmit={handleSubmit} noValidate>
      <div>
        <p className="text-lg font-semibold break-words text-fg">{product.name || 'Unnamed product'}</p>
        <p className="mt-0.5 text-sm break-words text-muted">
          {[product.sourceLabel, product.brand, product.barcode].filter(Boolean).join(' · ')}
        </p>
        {product.servingDescription && (
          <p className="mt-1 text-sm text-muted">Labeled serving: {product.servingDescription}</p>
        )}
      </div>

      <div className="rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-sm leading-relaxed text-warning">
        Nutrition comes from Open Food Facts community data and has not been independently verified.
        Check the package if a value looks wrong.
      </div>

      {product.incompleteReasons.length > 0 && (
        <ul className="space-y-1 text-sm text-fg-secondary" role="status">
          {product.incompleteReasons.map((reason) => (
            <li key={reason}>{REASON_LABELS[reason] ?? reason}</li>
          ))}
        </ul>
      )}

      {product.servings.length > 0 ? (
        <div>
          <label htmlFor={servingId} className="mb-1.5 block text-sm font-medium text-fg-secondary">
            Serving
          </label>
          <select
            ref={servingRef}
            id={servingId}
            name="barcode-serving"
            value={serving?.id ?? ''}
            onChange={(event) => setServingKey(event.target.value)}
            className={`h-14 w-full rounded-xl border border-border bg-elevated px-4 text-lg text-fg shadow-card ${CONTROL_MOTION} hover:border-border-strong focus:outline-2 focus:outline-offset-0 focus:outline-focus`}
          >
            {product.servings.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="text-sm text-muted">No supported serving is available for this product.</p>
      )}

      <div>
        <TextField
          id={quantityId}
          label="Quantity"
          name="quantity"
          inputMode="decimal"
          value={quantityText}
          onChange={(event) => setQuantityText(event.target.value)}
          placeholder="1"
          autoComplete="off"
          invalid={Boolean(errors.quantity)}
          aria-describedby={errors.quantity ? `${quantityId}-error` : undefined}
        />
        <div className="mt-2 flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 min-w-11 flex-1 px-3"
            onClick={() => bumpQuantity(-0.25)}
            aria-label="Decrease quantity by 0.25"
          >
            − 0.25
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 min-w-11 flex-1 px-3"
            onClick={() => bumpQuantity(0.25)}
            aria-label="Increase quantity by 0.25"
          >
            + 0.25
          </Button>
        </div>
        {errors.quantity && (
          <p id={`${quantityId}-error`} className="mt-1.5 text-sm text-danger" role="alert">
            {errors.quantity}
          </p>
        )}
      </div>

      <NutritionPreview
        label="Nutrition"
        calories={preview?.calories}
        proteinGrams={preview?.proteinGrams}
        carbGrams={preview?.carbGrams}
        fatGrams={preview?.fatGrams}
        emptyMessage={
          loggable ? 'Enter a quantity to see nutrition.' : 'Complete nutrition is not available.'
        }
      />
      {errors.nutrition && (
        <p className="text-sm text-danger" role="alert">
          {errors.nutrition}
        </p>
      )}
      {!loggable && (
        <p className="text-sm text-fg-secondary" role="status">
          Add Food is unavailable until this product has a name, complete nutrition, and a usable
          serving. Enter or correct it manually instead of treating missing values as zero.
        </p>
      )}

      <MealTypePicker
        name="barcode-meal-type"
        value={mealType}
        onChange={onMealTypeChange}
        error={errors.mealType}
      />

      <p className="text-sm leading-relaxed text-muted">
        {product.attribution}{' '}
        <a
          href="https://world.openfoodfacts.org"
          target="_blank"
          rel="noreferrer"
          className={`font-semibold text-accent-text ${FOCUS_RING}`}
        >
          Open Food Facts
        </a>
        {' · '}
        <a
          href={`https://world.openfoodfacts.org/product/${encodeURIComponent(product.barcode)}`}
          target="_blank"
          rel="noreferrer"
          className={`font-semibold text-accent-text ${FOCUS_RING}`}
        >
          Product page
        </a>
        {' · '}
        <a
          href="https://opendatacommons.org/licenses/odbl/1-0/"
          target="_blank"
          rel="noreferrer"
          className={`font-semibold text-accent-text ${FOCUS_RING}`}
        >
          Open Database License
        </a>
      </p>

      {saveError && (
        <p className="text-sm font-medium text-warning" role="alert">
          {saveError}
        </p>
      )}

      {footerMount ? createPortal(actions, footerMount) : actions}
    </form>
  )
}
