import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { FoodEntryInput, MealType } from '../../types/food.ts'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import type { SearchLogErrors } from '../../utils/foodSearchToEntry.ts'
import { searchResultToFoodEntry } from '../../utils/foodSearchToEntry.ts'
import { nutritionForServing, servingById } from '../../utils/foodServing.ts'
import Button from '../ui/Button.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import TextField from '../ui/TextField.tsx'
import MealTypePicker from './MealTypePicker.tsx'
import NutritionPreview from './NutritionPreview.tsx'

interface FoodConfirmPanelProps {
  dateKey: string
  result: FoodSearchResult
  onBack: () => void
  onManual: () => void
  onAdd: (entry: FoodEntryInput) => void
  saveError?: string | null
}

export default function FoodConfirmPanel({
  dateKey,
  result,
  onBack,
  onManual,
  onAdd,
  saveError,
}: FoodConfirmPanelProps) {
  const servingId = useId()
  const quantityId = useId()
  const servingRef = useRef<HTMLSelectElement>(null)
  const [servingKey, setServingKey] = useState(result.defaultServingId)
  const [quantityText, setQuantityText] = useState('1')
  const [mealType, setMealType] = useState<MealType>('breakfast')
  const [errors, setErrors] = useState<SearchLogErrors>({})

  useEffect(() => {
    servingRef.current?.focus()
  }, [])

  const serving = servingById(result, servingKey) ?? result.servings[0]
  const quantity = Number(quantityText)
  const preview =
    serving && Number.isFinite(quantity) && quantity > 0
      ? nutritionForServing(result, serving, quantity)
      : serving
        ? nutritionForServing(result, serving, 1)
        : null

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!serving) {
      setErrors({ nutrition: 'Choose a serving.' })
      return
    }
    const parsed = searchResultToFoodEntry({
      result,
      serving,
      quantityText,
      mealType,
      dateKey,
    })
    if (!parsed.ok) {
      setErrors(parsed.errors)
      return
    }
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

  return (
    <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
      <div>
        <p className="text-lg font-semibold break-words text-fg">{result.name}</p>
        <p className="mt-0.5 text-sm break-words text-muted">
          {result.brand && result.brand !== result.sourceLabel
            ? `${result.sourceLabel} · ${result.brand}`
            : result.sourceLabel}
        </p>
      </div>

      <div>
        <label htmlFor={servingId} className="mb-1.5 block text-sm font-medium text-fg-secondary">
          Serving
        </label>
        <select
          ref={servingRef}
          id={servingId}
          name="serving"
          value={serving?.id ?? ''}
          onChange={(event) => setServingKey(event.target.value)}
          className={`h-14 w-full rounded-xl border border-border bg-elevated px-4 text-lg text-fg shadow-card ${CONTROL_MOTION} hover:border-border-strong focus:outline-2 focus:outline-offset-0 focus:outline-focus`}
        >
          {result.servings.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
              {/\d+\s*g\b/i.test(option.label)
                ? ''
                : ` · ${Number.isInteger(option.gramWeight) ? option.gramWeight : option.gramWeight.toFixed(1)} g`}
            </option>
          ))}
        </select>
      </div>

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
        emptyMessage="Enter a quantity to see nutrition."
      />
      {errors.nutrition && (
        <p className="text-sm text-danger" role="alert">
          {errors.nutrition}
        </p>
      )}

      <MealTypePicker
        name="search-meal-type"
        value={mealType}
        onChange={setMealType}
        error={errors.mealType}
      />

      {saveError && (
        <p className="text-sm font-medium text-warning" role="alert">
          {saveError}
        </p>
      )}

      <div className="flex gap-3 pt-1">
        <Button type="button" variant="secondary" className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]">
          Add Food
        </Button>
      </div>

      <button
        type="button"
        onClick={onManual}
        className={`min-h-11 text-sm font-semibold text-accent-text ${CONTROL_MOTION} ${FOCUS_RING} hover:text-accent-text`}
      >
        Enter food manually
      </button>
    </form>
  )
}
