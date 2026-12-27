import type { FoodEntry, MealType } from '../../types/food.ts'
import { MEAL_TYPES } from '../../types/food.ts'
import {
  groupEntriesByMeal,
  MEAL_LABELS,
  type MealSectionData,
} from '../../utils/foodDiary.ts'
import Card from '../ui/Card.tsx'
import MealSection from './MealSection.tsx'

interface FoodDiaryProps {
  entries: FoodEntry[]
  heading: string
  onAdd: () => void
  onEdit: (entry: FoodEntry) => void
  onDelete: (entry: FoodEntry) => void
}

function sectionsForDay(entries: FoodEntry[]): MealSectionData[] {
  const grouped = new Map(
    groupEntriesByMeal(entries).map((section) => [section.mealType, section]),
  )
  return MEAL_TYPES.map((mealType: MealType) => {
    return (
      grouped.get(mealType) ?? {
        mealType,
        label: MEAL_LABELS[mealType],
        entries: [],
        calories: 0,
      }
    )
  })
}

export default function FoodDiary({
  entries,
  heading,
  onAdd,
  onEdit,
  onDelete,
}: FoodDiaryProps) {
  const sections = sectionsForDay(entries)

  return (
    <Card className="min-w-0 p-5 sm:p-6 lg:p-7">
      <h2 id="meals-heading" className="text-xl font-bold tracking-tight text-fg">
        {heading}
      </h2>
      <div className="mt-5 divide-y divide-border">
        {sections.map((section) => (
          <MealSection
            key={section.mealType}
            section={section}
            onAdd={onAdd}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </Card>
  )
}
