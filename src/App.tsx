import { useAppState } from './hooks/useAppState.ts'
import {
  clearPlanEditHistory,
  exitPlanEditHistory,
  usePlanEditHistory,
} from './hooks/usePlanEditHistory.ts'
import HomePage from './pages/HomePage.tsx'
import OnboardingPage from './pages/OnboardingPage.tsx'
import ResultsPage from './pages/ResultsPage.tsx'
import WelcomePage from './pages/WelcomePage.tsx'
export default function App() {
  const app = useAppState()
  const editingSavedPlan =
    Boolean(app.completed) && (app.view === 'onboarding' || app.view === 'results')
  usePlanEditHistory(editingSavedPlan, app.backToWelcome)

  switch (app.view) {
    case 'welcome':
      return (
        <WelcomePage onStart={app.start} storageAccess={app.storageAccess} />
      )
    case 'onboarding':
      return (
        <OnboardingPage
          draft={app.draft}
          stepId={app.stepId}
          persistError={app.persistError}
          onDraftChange={app.updateDraft}
          onStepChange={app.goToStep}
          onExitToWelcome={() => exitPlanEditHistory(app.backToWelcome)}
          onFinish={app.finishOnboarding}
        />
      )
    case 'results':
      return app.pending ? (
        <ResultsPage
          result={app.pending}
          persistError={app.persistError}
          onAdjust={app.adjustPlan}
          onContinue={() => {
            if (app.confirmPlan()) clearPlanEditHistory()
          }}
        />
      ) : null
    case 'dashboard':
      return app.completed ? (
        <HomePage result={app.completed} onEditPlan={app.editAnswers} />
      ) : null
  }
}
