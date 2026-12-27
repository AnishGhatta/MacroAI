import { lazy, Suspense, useState } from 'react'
import AppErrorBoundary from '../components/ui/AppErrorBoundary.tsx'
import AppShell from '../components/shell/AppShell.tsx'
import { useFoodDiary } from '../hooks/useFoodDiary.ts'
import { useHomeRoute } from '../hooks/useHomeRoute.ts'
import { useLocalToday } from '../hooks/useLocalToday.ts'
import type { CompletedOnboarding } from '../types/plan.ts'
import {
  isFutureLocalDay,
  startOfLocalDay,
  toLocalDateKey,
} from '../utils/dates.ts'
import LoadingStatus from '../components/ui/LoadingStatus.tsx'
import StorageRecoveryNotice from '../components/ui/StorageRecoveryNotice.tsx'
import {
  readDiaryBackup,
  resetDiaryStorage,
  STORAGE_UNAVAILABLE_DIARY,
  STORAGE_UNREADABLE_DIARY,
} from '../services/storage.ts'
import { resolveDashboardDate } from '../utils/homeRoute.ts'
import DashboardPage from './DashboardPage.tsx'

const ProgressPage = lazy(() => import('./ProgressPage.tsx'))

interface HomePageProps {
  result: CompletedOnboarding
  onEditPlan: () => void
}

/** Saved-plan shell. Diary state stays mounted while switching dashboard and progress. */
export default function HomePage({ result, onEditPlan }: HomePageProps) {
  const diary = useFoodDiary()
  const { route, navigate } = useHomeRoute()
  const today = useLocalToday()
  const dashboardDate = resolveDashboardDate(route.dateKey, today)
  const [logOpenRequest, setLogOpenRequest] = useState(false)

  const changeDashboardDate = (date: Date) => {
    const next = startOfLocalDay(date)
    const boundToday = startOfLocalDay(new Date())
    const safe = isFutureLocalDay(next, boundToday) ? boundToday : next
    const key = toLocalDateKey(safe)
    navigate({
      screen: 'dashboard',
      dateKey: key === toLocalDateKey(boundToday) ? null : key,
    })
  }

  const openDashboardDate = (dateKey: string) => {
    const parsed = resolveDashboardDate(dateKey, startOfLocalDay(new Date()))
    if (toLocalDateKey(parsed) !== dateKey) return
    navigate({ screen: 'dashboard', dateKey })
  }

  const requestLogFood = () => {
    if (route.screen !== 'dashboard') {
      navigate({ screen: 'dashboard', dateKey: null })
    }
    setLogOpenRequest(true)
  }

  const recovery =
    diary.storageAccess !== 'ok' ? (
      <div className="mb-4">
        <StorageRecoveryNotice
          category="food diary"
          access={diary.storageAccess}
          malformedMessage={STORAGE_UNREADABLE_DIARY}
          unavailableMessage={STORAGE_UNAVAILABLE_DIARY}
          resetWarning="This deletes only the unreadable food diary and water history on this device. Your plan and weight history stay unchanged. Copy a backup first if you may need the original data."
          readBackup={readDiaryBackup}
          resetStorage={resetDiaryStorage}
        />
      </div>
    ) : null

  return (
    <AppShell
      current={route.screen}
      firstName={result.profile.firstName}
      onEditPlan={onEditPlan}
      onLogFood={requestLogFood}
    >
      {recovery}
      {route.screen === 'progress' ? (
        <AppErrorBoundary
          title="Progress could not be opened"
          resetLabel="Back to dashboard"
          onReset={() => navigate({ screen: 'dashboard', dateKey: null })}
        >
          <Suspense
            fallback={<LoadingStatus label="Loading progress…" />}
          >
            <ProgressPage
              result={result}
              entries={diary.entries}
              days={diary.days}
              today={today}
              onOpenDate={openDashboardDate}
            />
          </Suspense>
        </AppErrorBoundary>
      ) : (
        <DashboardPage
          result={result}
          selectedDate={dashboardDate}
          today={today}
          onSelectedDateChange={changeDashboardDate}
          diary={diary}
          logOpenRequest={logOpenRequest}
          onLogRequestHandled={() => setLogOpenRequest(false)}
        />
      )}
    </AppShell>
  )
}
