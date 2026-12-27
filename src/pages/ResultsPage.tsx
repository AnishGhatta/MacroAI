import Methodology from '../components/results/Methodology.tsx'
import MacroBreakdown from '../components/results/MacroBreakdown.tsx'
import StatTile from '../components/results/StatTile.tsx'
import Button from '../components/ui/Button.tsx'
import Card from '../components/ui/Card.tsx'
import PageShell from '../components/ui/PageShell.tsx'
import type { CompletedOnboarding } from '../types/plan.ts'
import {
  formatNumber,
  formatTimeline,
  formatWeeklyChange,
} from '../utils/format.ts'
import {
  EATING_STYLE_OPTIONS,
  GOAL_OPTIONS,
  optionLabel,
} from '../utils/onboardingOptions.ts'

interface ResultsPageProps {
  result: CompletedOnboarding
  persistError?: string | null
  onAdjust: () => void
  onContinue: () => void
}

export default function ResultsPage({
  result,
  persistError,
  onAdjust,
  onContinue,
}: ResultsPageProps) {
  const { profile, plan } = result
  const showTimeline = plan.goal !== 'maintain'
  const difference = plan.dailyCalorieDifference

  return (
    <PageShell width="max-w-3xl">
      <div className="space-y-4 motion-safe:animate-fade-up">
        <header className="mb-2">
          <p className="text-sm font-semibold tracking-wide text-accent-text uppercase">
            Your personalized plan
          </p>
          <h1 className="mt-1 text-[2rem] font-extrabold tracking-tight text-fg sm:text-4xl">
            {profile.firstName}'s Plan
          </h1>
          <p className="mt-2 text-muted">
            Goal: {optionLabel(GOAL_OPTIONS, plan.goal)}
            {profile.goalWeightLbs !== null &&
              ` (${profile.weightLbs} → ${profile.goalWeightLbs} lbs)`}
            {' · '}
            {optionLabel(EATING_STYLE_OPTIONS, profile.eatingStyle)}
          </p>
        </header>

        <Card className="border-accent bg-accent-soft">
          <p className="text-sm font-semibold tracking-wide text-accent-text uppercase">
            Daily calorie target
          </p>
          <p className="mt-1 text-5xl font-extrabold tracking-tight text-fg tabular-nums sm:text-6xl">
            {formatNumber(plan.calorieTarget)}
            <span className="ml-2 text-xl font-medium text-muted">kcal</span>
          </p>
          {difference !== 0 && (
            <p className="mt-2 text-sm text-fg-secondary">
              {formatNumber(Math.abs(difference))} kcal {difference < 0 ? 'below' : 'above'} your
              maintenance
            </p>
          )}
        </Card>

        {plan.calorieFloorApplied && (
          <p
            role="note"
            className="rounded-xl border border-warning-border bg-warning-soft p-4 text-sm text-warning"
          >
            Your calorie target is limited by a safety minimum, so your pace
            may be slower than the one you picked.
          </p>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatTile label="BMR" value={formatNumber(plan.bmr)} unit="kcal" hint="Calories at rest" />
          <StatTile label="Estimated TDEE" value={formatNumber(plan.tdee)} unit="kcal" hint="With activity" />
          <StatTile label="Water target" value={plan.waterLiters.toFixed(1)} unit="L / day" />
        </div>

        <MacroBreakdown macros={plan.macros} />

        <div className="grid gap-4 sm:grid-cols-2">
          <StatTile
            label="Estimated weekly change"
            value={formatWeeklyChange(plan.weeklyChangeLbs)}
          />
          {showTimeline && (
            <StatTile
              label="Estimated timeline"
              value={formatTimeline(plan)}
              hint={
                plan.timeline
                  ? `To reach ${profile.goalWeightLbs} lbs`
                  : 'No weekly change at this calorie level'
              }
            />
          )}
        </div>

        {profile.dietaryNotes && (
          <Card>
            <h2 className="text-base font-semibold text-fg">Your notes</h2>
            <p className="mt-2 text-sm whitespace-pre-line text-muted">
              {profile.dietaryNotes}
            </p>
          </Card>
        )}

        <Methodology />

        {persistError && (
          <p className="text-sm font-medium text-warning" role="alert">
            {persistError}
          </p>
        )}

        <div className="flex flex-col gap-3 pt-2 sm:flex-row-reverse">
          <Button onClick={onContinue} className="sm:flex-1">
            Continue to Dashboard
          </Button>
          <Button variant="secondary" onClick={onAdjust} className="sm:w-48">
            Adjust Plan
          </Button>
        </div>
      </div>
    </PageShell>
  )
}
