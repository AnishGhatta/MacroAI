import type { ReviewTotals } from '../../utils/mealReview.ts'
import NutritionPreview from './NutritionPreview.tsx'

interface MealNutritionSummaryProps {
  totals: ReviewTotals
}

export default function MealNutritionSummary({ totals }: MealNutritionSummaryProps) {
  return (
    <NutritionPreview
      label={totals.complete ? 'Meal totals' : 'Partial meal totals'}
      calories={totals.nutrition?.calories}
      proteinGrams={totals.nutrition?.proteinGrams}
      carbGrams={totals.nutrition?.carbGrams}
      fatGrams={totals.nutrition?.fatGrams}
      emptyMessage="Nutrition will appear after servings are resolved."
      incompleteMessage={
        totals.complete
          ? undefined
          : 'Some foods still need a match, serving, or confirmation. These totals are incomplete.'
      }
    />
  )
}
