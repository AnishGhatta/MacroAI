import { useEffect, useState } from 'react'
import CalorieProgress from '../components/dashboard/CalorieProgress.tsx'
import DashboardHeader from '../components/dashboard/DashboardHeader.tsx'
import DateNavigator from '../components/dashboard/DateNavigator.tsx'
import DeleteFoodDialog from '../components/dashboard/DeleteFoodDialog.tsx'
import FoodDiary from '../components/dashboard/FoodDiary.tsx'
import AiMealLogDialog from '../components/dashboard/AiMealLogDialog.tsx'
import BarcodeLogDialog from '../components/dashboard/BarcodeLogDialog.tsx'
import FoodLogDialog from '../components/dashboard/FoodLogDialog.tsx'
import PhotoLogDialog from '../components/dashboard/PhotoLogDialog.tsx'
import MacroProgress from '../components/dashboard/MacroProgress.tsx'
import QuickLogCard from '../components/dashboard/QuickLogCard.tsx'
import WaterCard from '../components/dashboard/WaterCard.tsx'
import Card from '../components/ui/Card.tsx'
import StatusNotice from '../components/ui/StatusNotice.tsx'
import { useFoodDiary } from '../hooks/useFoodDiary.ts'
import type { FoodEntry, FoodEntryInput } from '../types/food.ts'
import type { CompletedOnboarding } from '../types/plan.ts'
import { dashboardDayFromEntries } from '../utils/dashboardDisplay.ts'
import { isSameLocalDay, shiftSelectableDay, startOfLocalDay, toLocalDateKey } from '../utils/dates.ts'
import { entriesForDate } from '../utils/foodDiary.ts'
import { waterMlForDate } from '../utils/water.ts'

interface DashboardPageProps {
  result: CompletedOnboarding
  selectedDate: Date
  today: Date
  onSelectedDateChange: (date: Date) => void
  diary: ReturnType<typeof useFoodDiary>
  logOpenRequest: boolean
  onLogRequestHandled: () => void
}

export default function DashboardPage({
  result,
  selectedDate,
  today,
  onSelectedDateChange,
  diary,
  logOpenRequest,
  onLogRequestHandled,
}: DashboardPageProps) {
  const [foodDialog, setFoodDialog] = useState<
    'add' | 'manual' | 'ai' | 'photo' | 'barcode' | FoodEntry | null
  >(null)
  const [pendingDelete, setPendingDelete] = useState<FoodEntry | null>(null)
  const [logMessage, setLogMessage] = useState<string | null>(null)
  const [consumedLogOpenRequest, setConsumedLogOpenRequest] = useState(false)
  const {
    entries,
    days,
    addFood,
    addFoods,
    updateFood,
    deleteFood,
    adjustWater,
    saveError,
    dismissDialogSaveError,
  } = diary

  const closeFoodDialog = () => {
    dismissDialogSaveError()
    setFoodDialog(null)
  }

  if (logOpenRequest && !consumedLogOpenRequest) {
    setConsumedLogOpenRequest(true)
    setFoodDialog('add')
  }
  if (!logOpenRequest && consumedLogOpenRequest) {
    setConsumedLogOpenRequest(false)
  }

  useEffect(() => {
    if (!logOpenRequest) return
    onLogRequestHandled()
  }, [logOpenRequest, onLogRequestHandled])

  const isToday = isSameLocalDay(selectedDate, today)
  const dateKey = toLocalDateKey(selectedDate)
  const dayEntries = entriesForDate(entries, dateKey)
  const waterMl = waterMlForDate(days, dateKey)
  const day = dashboardDayFromEntries(result.plan, dayEntries, waterMl)
  const editingEntry =
    foodDialog &&
    foodDialog !== 'add' &&
    foodDialog !== 'manual' &&
    foodDialog !== 'ai' &&
    foodDialog !== 'photo' &&
    foodDialog !== 'barcode'
      ? foodDialog
      : null

  const boundToday = () => startOfLocalDay(new Date())
  const goByDays = (daysOffset: number) => {
    onSelectedDateChange(shiftSelectableDay(selectedDate, daysOffset, boundToday()))
  }

  const saveFood = (input: FoodEntryInput) => {
    if (editingEntry) {
      const saved = updateFood(editingEntry.id, { ...input, date: editingEntry.date })
      if (saved) setLogMessage('Food updated.')
      return saved
    }
    const saved = addFood(input)
    if (!saved) return false
    setLogMessage('Food added.')
    return true
  }

  const saveAiMeal = (inputs: FoodEntryInput[]) => {
    const saved = addFoods(inputs)
    if (!saved) return false
    setFoodDialog(null)
    setLogMessage(inputs.length === 1 ? 'Food added.' : `${inputs.length} foods added.`)
    return true
  }

  return (
    <div className="space-y-5 motion-safe:animate-fade-up sm:space-y-6 lg:space-y-7">
      <DashboardHeader
        firstName={result.profile.firstName}
        date={selectedDate}
        onLogFood={() => setFoodDialog('add')}
        toolbar={
          <DateNavigator
            selectedDate={selectedDate}
            today={today}
            isToday={isToday}
            canGoNext={!isToday}
            onPrevious={() => goByDays(-1)}
            onToday={() => onSelectedDateChange(boundToday())}
            onNext={() => goByDays(1)}
          />
        }
      />

      {saveError && (
        <StatusNotice tone="warning" role="alert">
          {saveError}
        </StatusNotice>
      )}
      {logMessage && (
        <StatusNotice tone="success" role="status">
          {logMessage}
        </StatusNotice>
      )}

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <section className="min-w-0" aria-label="Calorie progress">
          <CalorieProgress consumed={day.calories.consumed} target={day.calories.target} />
        </section>
        <section className="min-w-0" aria-label="Macro progress">
          <Card className="flex h-full flex-col p-5 sm:p-6 lg:p-7">
            <h2 className="text-lg font-semibold tracking-tight text-fg">Macronutrients</h2>
            <div className="mt-6 space-y-6">
              <MacroProgress
                label="Protein"
                consumed={day.protein.consumed}
                target={day.protein.target}
                accent="protein"
              />
              <MacroProgress
                label="Carbs"
                consumed={day.carbs.consumed}
                target={day.carbs.target}
                accent="carbs"
              />
              <MacroProgress
                label="Fat"
                consumed={day.fat.consumed}
                target={day.fat.target}
                accent="fat"
              />
            </div>
          </Card>
        </section>
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="order-1 min-w-0 lg:order-none">
          <QuickLogCard
            onDescribe={() => setFoodDialog('ai')}
            onPhoto={() => setFoodDialog('photo')}
            onBarcode={() => setFoodDialog('barcode')}
            onSearch={() => setFoodDialog('add')}
            onManual={() => setFoodDialog('manual')}
          />
        </div>
        <div className="order-3 min-w-0 lg:order-none">
          <WaterCard
            consumedMl={waterMl}
            targetLiters={day.waterLiters.target}
            onAdjust={(deltaMl) => adjustWater(dateKey, deltaMl)}
          />
        </div>
        <div className="order-2 min-w-0 lg:col-span-2 lg:order-none" aria-labelledby="meals-heading">
          <FoodDiary
            entries={dayEntries}
            heading={isToday ? "Today's meals" : 'Meals'}
            onAdd={() => setFoodDialog('add')}
            onEdit={setFoodDialog}
            onDelete={setPendingDelete}
          />
        </div>
      </div>

      {foodDialog === 'ai' && (
        <AiMealLogDialog dateKey={dateKey} onClose={closeFoodDialog} onSave={saveAiMeal} />
      )}

      {foodDialog === 'photo' && (
        <PhotoLogDialog dateKey={dateKey} onClose={closeFoodDialog} onSave={saveAiMeal} />
      )}

      {foodDialog === 'barcode' && (
        <BarcodeLogDialog
          dateKey={dateKey}
          saveError={saveError}
          onClose={closeFoodDialog}
          onSave={saveFood}
        />
      )}

      {(foodDialog === 'add' || foodDialog === 'manual' || editingEntry) && (
        <FoodLogDialog
          dateKey={dateKey}
          entry={editingEntry ?? undefined}
          saveError={saveError}
          initialMode={foodDialog === 'manual' ? 'manual' : 'search'}
          onClose={closeFoodDialog}
          onSave={saveFood}
          onLogWithAi={() => setFoodDialog('ai')}
          onLogWithPhoto={() => setFoodDialog('photo')}
          onScanBarcode={() => setFoodDialog('barcode')}
        />
      )}

      {pendingDelete && (
        <DeleteFoodDialog
          entry={pendingDelete}
          saveError={saveError}
          onCancel={() => {
            dismissDialogSaveError()
            setPendingDelete(null)
          }}
          onConfirm={() => {
            if (deleteFood(pendingDelete.id)) setPendingDelete(null)
          }}
        />
      )}
    </div>
  )
}
