import { useCallback, useEffect, useRef, useState } from 'react'
import {
  readStoredState,
  saveStoredState,
  STORAGE_DRAFT_SAVE_ERROR,
  STORAGE_SAVE_ERROR,
  type StoredState,
} from '../services/storage.ts'
import type { OnboardingDraft, StepId } from '../types/onboarding.ts'
import type { CompletedOnboarding } from '../types/plan.ts'
import { calculatePlan } from '../utils/nutrition.ts'
import {
  EMPTY_DRAFT,
  buildProfile,
  profileToDraft,
} from '../utils/validation.ts'

/** `dashboard` is the saved-plan home screen. Stored data still uses `completed`. */
export type AppView = 'welcome' | 'onboarding' | 'results' | 'dashboard'

export interface AppState {
  view: AppView
  draft: OnboardingDraft
  stepId: StepId
  /** Plan being reviewed on the results screen. */
  pending: CompletedOnboarding | null
  completed: CompletedOnboarding | null
}

/**
 * In-progress answers win over a previously saved plan so Adjust/Edit + reload
 * does not throw the user back to the old completed screen.
 */
export function resolveInitialState(stored: StoredState): AppState {
  const { progress, completed } = stored
  if (progress) {
    return {
      view: 'onboarding',
      draft: progress.draft,
      stepId: progress.stepId,
      pending: null,
      completed,
    }
  }
  if (completed) {
    return {
      view: 'dashboard',
      draft: profileToDraft(completed.profile),
      stepId: 'name',
      pending: null,
      completed,
    }
  }
  return {
    view: 'welcome',
    draft: EMPTY_DRAFT,
    stepId: 'name',
    pending: null,
    completed: null,
  }
}

/** Screen-level state machine plus localStorage persistence. */
export function useAppState() {
  const [loaded] = useState(() => readStoredState())
  const [state, setState] = useState<AppState>(() => resolveInitialState(loaded.state))
  const stateRef = useRef(state)
  const [persistError, setPersistError] = useState<string | null>(null)
  const skipUnreadableWelcomeSave = useRef(loaded.unreadable)
  const replaceUnreadablePlan = useRef(false)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    if (state.view === 'welcome') return
    if (skipUnreadableWelcomeSave.current && state.view !== 'onboarding') return
    skipUnreadableWelcomeSave.current = false

    const saved =
      state.view === 'onboarding' || state.view === 'results'
        ? saveStoredState(
            {
              progress: { draft: state.draft, stepId: state.stepId },
              completed: state.completed,
            },
            { replaceUnreadable: replaceUnreadablePlan.current },
          )
        : saveStoredState(
            { progress: null, completed: state.completed },
            { replaceUnreadable: replaceUnreadablePlan.current },
          )
    setPersistError(
      saved
        ? null
        : state.view === 'onboarding' || state.view === 'results'
          ? STORAGE_DRAFT_SAVE_ERROR
          : STORAGE_SAVE_ERROR,
    )
  }, [state.view, state.draft, state.stepId, state.completed])

  const start = useCallback((replaceUnreadable = false) => {
    if (replaceUnreadable) replaceUnreadablePlan.current = true
    setState((s) => ({ ...s, view: 'onboarding' }))
  }, [])
  const backToWelcome = useCallback(
    () =>
      setState((s) =>
        s.completed
          ? {
              ...s,
              view: 'dashboard',
              draft: profileToDraft(s.completed.profile),
              stepId: 'name',
              pending: null,
            }
          : { ...s, view: 'welcome' },
      ),
    [],
  )
  const updateDraft = useCallback(
    (patch: Partial<OnboardingDraft>) =>
      setState((s) => ({ ...s, draft: { ...s.draft, ...patch } })),
    [],
  )
  const goToStep = useCallback(
    (stepId: StepId) => setState((s) => ({ ...s, stepId })),
    [],
  )

  const finishOnboarding = useCallback(() => {
    setState((s) => {
      const profile = buildProfile(s.draft)
      if (!profile) return s
      const pending: CompletedOnboarding = {
        profile,
        plan: calculatePlan(profile),
        completedAt: new Date().toISOString(),
      }
      return { ...s, view: 'results', pending }
    })
  }, [])

  const adjustPlan = useCallback(
    () => setState((s) => ({ ...s, view: 'onboarding' })),
    [],
  )

  const confirmPlan = useCallback(() => {
    const current = stateRef.current
    if (!current.pending) return false
    if (
      !saveStoredState(
        { progress: null, completed: current.pending },
        { replaceUnreadable: replaceUnreadablePlan.current },
      )
    ) {
      setPersistError(STORAGE_SAVE_ERROR)
      return false
    }
    setPersistError(null)
    setState({
      ...current,
      view: 'dashboard',
      completed: current.pending,
      pending: null,
    })
    return true
  }, [])

  const editAnswers = useCallback(
    () => setState((s) => ({ ...s, view: 'onboarding', stepId: 'name' })),
    [],
  )

  return {
    ...state,
    persistError,
    storageUnreadable: loaded.unreadable,
    storageAccess: loaded.access,
    start,
    backToWelcome,
    updateDraft,
    goToStep,
    finishOnboarding,
    adjustPlan,
    confirmPlan,
    editAnswers,
  }
}
