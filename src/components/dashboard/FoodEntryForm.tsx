import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { FoodEntryInput } from '../../types/food.ts'
import {
  EMPTY_FOOD_FORM,
  FOOD_LIMITS,
  nutritionConsistencyWarning,
  parseFoodForm,
  type FoodFormErrors,
  type FoodFormValues,
} from '../../utils/foodForm.ts'
import Button from '../ui/Button.tsx'
import TextField from '../ui/TextField.tsx'
import MealTypePicker from './MealTypePicker.tsx'

interface FoodEntryFormProps {
  dateKey: string
  initialValues?: FoodFormValues
  submitLabel: string
  onCancel: () => void
  onSubmit: (entry: FoodEntryInput) => void
  onDirtyChange?: (dirty: boolean) => void
  saveError?: string | null
}

export default function FoodEntryForm({
  dateKey,
  initialValues = EMPTY_FOOD_FORM,
  submitLabel,
  onCancel,
  onSubmit,
  onDirtyChange,
  saveError,
}: FoodEntryFormProps) {
  const nameId = useId()
  const servingId = useId()
  const caloriesId = useId()
  const proteinId = useId()
  const carbsId = useId()
  const fatId = useId()
  const [values, setValues] = useState<FoodFormValues>(initialValues)
  const [errors, setErrors] = useState<FoodFormErrors>({})
  const consistencyWarning = nutritionConsistencyWarning(values)

  useEffect(() => {
    const dirty =
      values.mealType !== initialValues.mealType ||
      values.name !== initialValues.name ||
      values.serving !== initialValues.serving ||
      values.calories !== initialValues.calories ||
      values.proteinGrams !== initialValues.proteinGrams ||
      values.carbGrams !== initialValues.carbGrams ||
      values.fatGrams !== initialValues.fatGrams
    onDirtyChange?.(dirty)
  }, [values, initialValues, onDirtyChange])

  const setField = <K extends keyof FoodFormValues>(key: K, value: FoodFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
  }

  const describedBy = (id: string, error?: string) => (error ? id : undefined)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const result = parseFoodForm(values, dateKey)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    onSubmit(result.entry)
  }

  return (
    <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
      <MealTypePicker
        name="meal-type"
        value={values.mealType}
        onChange={(mealType) => setField('mealType', mealType)}
        error={errors.mealType}
      />

      <div>
        <TextField
          id={nameId}
          label="Food name"
          name="food-name"
          value={values.name}
          onChange={(event) => setField('name', event.target.value)}
          placeholder="Chicken and rice"
          autoComplete="off"
          maxLength={FOOD_LIMITS.nameMaxLength}
          invalid={Boolean(errors.name)}
          aria-describedby={describedBy(`${nameId}-error`, errors.name)}
        />
        {errors.name && (
          <p id={`${nameId}-error`} className="mt-1.5 text-sm text-danger" role="alert">
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <TextField
          id={servingId}
          label="Serving (optional)"
          name="serving"
          value={values.serving}
          onChange={(event) => setField('serving', event.target.value)}
          placeholder="6 oz chicken + 1 cup rice"
          autoComplete="off"
          maxLength={FOOD_LIMITS.servingMaxLength}
          invalid={Boolean(errors.serving)}
          aria-describedby={describedBy(`${servingId}-error`, errors.serving)}
        />
        {errors.serving && (
          <p id={`${servingId}-error`} className="mt-1.5 text-sm text-danger" role="alert">
            {errors.serving}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
        <p className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">Nutrition</p>
        <div>
          <TextField
            id={caloriesId}
            label="Calories"
            name="calories"
            inputMode="numeric"
            value={values.calories}
            onChange={(event) => setField('calories', event.target.value)}
            placeholder="0"
            suffix="kcal"
            autoComplete="off"
            invalid={Boolean(errors.calories)}
            aria-describedby={describedBy(`${caloriesId}-error`, errors.calories)}
          />
          {errors.calories && (
            <p id={`${caloriesId}-error`} className="mt-1.5 text-sm text-danger" role="alert">
              {errors.calories}
            </p>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 min-[380px]:grid-cols-3 sm:gap-3">
          <div>
            <TextField
              id={proteinId}
              label="Protein"
              name="protein"
              inputMode="decimal"
              value={values.proteinGrams}
              onChange={(event) => setField('proteinGrams', event.target.value)}
              placeholder="0"
              suffix="g"
              autoComplete="off"
              compact
              invalid={Boolean(errors.proteinGrams)}
              aria-describedby={describedBy(`${proteinId}-error`, errors.proteinGrams)}
            />
            {errors.proteinGrams && (
              <p id={`${proteinId}-error`} className="mt-1.5 text-sm text-danger" role="alert">
                {errors.proteinGrams}
              </p>
            )}
          </div>
          <div>
            <TextField
              id={carbsId}
              label="Carbs"
              name="carbs"
              inputMode="decimal"
              value={values.carbGrams}
              onChange={(event) => setField('carbGrams', event.target.value)}
              placeholder="0"
              suffix="g"
              autoComplete="off"
              compact
              invalid={Boolean(errors.carbGrams)}
              aria-describedby={describedBy(`${carbsId}-error`, errors.carbGrams)}
            />
            {errors.carbGrams && (
              <p id={`${carbsId}-error`} className="mt-1.5 text-sm text-danger" role="alert">
                {errors.carbGrams}
              </p>
            )}
          </div>
          <div>
            <TextField
              id={fatId}
              label="Fat"
              name="fat"
              inputMode="decimal"
              value={values.fatGrams}
              onChange={(event) => setField('fatGrams', event.target.value)}
              placeholder="0"
              suffix="g"
              autoComplete="off"
              compact
              invalid={Boolean(errors.fatGrams)}
              aria-describedby={describedBy(`${fatId}-error`, errors.fatGrams)}
            />
            {errors.fatGrams && (
              <p id={`${fatId}-error`} className="mt-1.5 text-sm text-danger" role="alert">
                {errors.fatGrams}
              </p>
            )}
          </div>
        </div>
        {consistencyWarning && (
          <p className="mt-3 text-sm leading-relaxed text-warning" role="status">
            {consistencyWarning}
          </p>
        )}
      </div>

      {saveError && (
        <p className="text-sm font-medium text-warning" role="alert">
          {saveError}
        </p>
      )}

      <div className="flex gap-3 pt-1">
        <Button type="button" variant="secondary" className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
