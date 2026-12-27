import type { DailyDiaryState, DailyMetrics } from '../types/daily.ts'
import type { FoodEntry } from '../types/food.ts'
import { MEAL_TYPES } from '../types/food.ts'
import type {
  ActivityLevel,
  EatingStyle,
  Goal,
  OnboardingDraft,
  Pace,
  Sex,
  StepId,
} from '../types/onboarding.ts'
import type { CompletedOnboarding } from '../types/plan.ts'
import { parseLocalDateKey } from '../utils/dates.ts'
import { calculatePlan } from '../utils/nutrition.ts'
import { getVisibleSteps } from '../utils/onboardingOptions.ts'
import { buildProfile } from '../utils/validation.ts'

const STORAGE_KEY = 'macroai:onboarding:v1'
const STORAGE_VERSION = 1
const FOOD_DIARY_KEY = 'macroai:food-diary:v1'
const FOOD_DIARY_VERSION = 1

export type StorageAccess = 'ok' | 'unavailable' | 'malformed'

export const STORAGE_SAVE_ERROR =
  'This change could not be saved on this device. Your last saved data is unchanged. Try again.'

export const STORAGE_DRAFT_SAVE_ERROR =
  'This draft could not be saved on this device. Your answers are still on this screen. Refreshing may restore the last saved draft. Try again.'

export const STORAGE_UNREADABLE_DIARY =
  'Saved food diary data could not be read and was left unchanged.'

export const STORAGE_UNAVAILABLE_DIARY =
  'Food diary storage is temporarily unavailable. Your last saved diary was not changed.'

export const STORAGE_UNREADABLE_PLAN =
  'Saved plan data could not be read and was left unchanged.'

export const STORAGE_UNAVAILABLE_PLAN =
  'Plan storage is temporarily unavailable. Your last saved plan was not changed.'

export const STORAGE_RESET_ERROR =
  'This saved data could not be reset. The original stored data is unchanged.'

export interface OnboardingProgress {
  draft: OnboardingDraft
  stepId: StepId
}

export interface StoredState {
  progress: OnboardingProgress | null
  completed: CompletedOnboarding | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  allowed.find((candidate) => candidate === value) ?? null

/** Accepts strings or finite numbers (profiles store numbers, drafts store text). */
const text = (value: unknown): string => {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

const SEXES: Sex[] = ['male', 'female']
const GOALS: Goal[] = ['lose', 'maintain', 'gain']
const ACTIVITIES: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'very', 'athlete']
const PACES: Pace[] = ['gentle', 'steady', 'aggressive']
const STYLES: EatingStyle[] = ['none', 'high-protein', 'low-carb', 'keto', 'vegetarian', 'vegan']
const ALL_STEPS = getVisibleSteps('lose')

/** Rebuilds a well-typed draft from untrusted data, dropping anything invalid. */
function coerceDraft(raw: unknown): OnboardingDraft | null {
  if (!isRecord(raw)) return null
  return {
    firstName: text(raw.firstName),
    age: text(raw.age),
    sex: oneOf(raw.sex, SEXES),
    heightFeet: text(raw.heightFeet),
    heightInches: text(raw.heightInches),
    weightLbs: text(raw.weightLbs),
    goal: oneOf(raw.goal, GOALS),
    goalWeightLbs: text(raw.goalWeightLbs),
    activityLevel: oneOf(raw.activityLevel, ACTIVITIES),
    pace: oneOf(raw.pace, PACES),
    eatingStyle: oneOf(raw.eatingStyle, STYLES),
    dietaryNotes: text(raw.dietaryNotes),
  }
}

function parseProgress(raw: unknown): OnboardingProgress | null {
  if (!isRecord(raw)) return null
  const draft = coerceDraft(raw.draft)
  if (!draft) return null
  const stepId = oneOf(raw.stepId, ALL_STEPS) ?? 'name'
  return { draft, stepId: getVisibleSteps(draft.goal).includes(stepId) ? stepId : 'name' }
}

function parseCompleted(raw: unknown): CompletedOnboarding | null {
  if (!isRecord(raw)) return null
  const draft = coerceDraft(raw.profile)
  const profile = draft ? buildProfile(draft) : null
  if (!profile) return null
  return {
    profile,
    // Recomputed so a stored plan can never disagree with its inputs.
    plan: calculatePlan(profile),
    completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : '',
  }
}

export function parseStoredState(serialized: string | null): StoredState {
  const empty: StoredState = { progress: null, completed: null }
  if (!serialized) return empty
  try {
    const raw: unknown = JSON.parse(serialized)
    if (!isRecord(raw) || raw.version !== STORAGE_VERSION) return empty
    return {
      progress: parseProgress(raw.progress),
      completed: parseCompleted(raw.completed),
    }
  } catch {
    return empty
  }
}

export function isReadableStoredState(serialized: string | null): boolean {
  if (serialized === null) return true
  try {
    const raw: unknown = JSON.parse(serialized)
    return isRecord(raw) && raw.version === STORAGE_VERSION
  } catch {
    return false
  }
}

function readStorageItem(key: string): { raw: string | null; readFailed: boolean } {
  try {
    return { raw: localStorage.getItem(key), readFailed: false }
  } catch {
    return { raw: null, readFailed: true }
  }
}

function writeStorageItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function removeStorageItem(key: string): boolean {
  try {
    localStorage.removeItem(key)
    return localStorage.getItem(key) === null
  } catch {
    return false
  }
}

function accessFromRead(readFailed: boolean, readable: boolean): StorageAccess {
  if (readFailed) return 'unavailable'
  if (!readable) return 'malformed'
  return 'ok'
}

export function loadStoredState(): StoredState {
  return readStoredState().state
}

export function readStoredState(): {
  state: StoredState
  unreadable: boolean
  access: StorageAccess
} {
  const { raw, readFailed } = readStorageItem(STORAGE_KEY)
  const access = accessFromRead(readFailed, isReadableStoredState(raw))
  if (access !== 'ok') {
    return { state: { progress: null, completed: null }, unreadable: true, access }
  }
  return { state: parseStoredState(raw), unreadable: false, access }
}

export function readPlanBackup(): { raw: string | null; access: StorageAccess } {
  const { raw, readFailed } = readStorageItem(STORAGE_KEY)
  return { raw, access: accessFromRead(readFailed, isReadableStoredState(raw)) }
}

export function resetPlanStorage(): boolean {
  return removeStorageItem(STORAGE_KEY)
}

export function saveStoredState(
  state: StoredState,
  options: { replaceUnreadable?: boolean } = {},
): boolean {
  const current = readStoredState()
  if (current.access === 'unavailable') return false
  if (current.access === 'malformed' && !options.replaceUnreadable) return false
  return writeStorageItem(
    STORAGE_KEY,
    JSON.stringify({ version: STORAGE_VERSION, ...state }),
  )
}

function parseFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function parseFoodEntry(raw: unknown): FoodEntry | null {
  if (!isRecord(raw)) return null
  const mealType = oneOf(raw.mealType, MEAL_TYPES)
  const calories = parseFiniteNumber(raw.calories)
  const proteinGrams = parseFiniteNumber(raw.proteinGrams)
  const carbGrams = parseFiniteNumber(raw.carbGrams)
  const fatGrams = parseFiniteNumber(raw.fatGrams)
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  const date = typeof raw.date === 'string' ? raw.date : ''
  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : ''
  if (
    !id ||
    !parseLocalDateKey(date) ||
    !mealType ||
    !name ||
    calories === null ||
    !Number.isInteger(calories) ||
    calories < 0 ||
    proteinGrams === null ||
    proteinGrams < 0 ||
    carbGrams === null ||
    carbGrams < 0 ||
    fatGrams === null ||
    fatGrams < 0 ||
    !createdAt
  ) {
    return null
  }

  const serving =
    typeof raw.serving === 'string' && raw.serving.trim() !== ''
      ? raw.serving.trim()
      : undefined

  return {
    id,
    date,
    mealType,
    name,
    ...(serving ? { serving } : {}),
    calories,
    proteinGrams,
    carbGrams,
    fatGrams,
    createdAt,
  }
}

const EMPTY_DIARY: DailyDiaryState = { entries: [], days: {} }

function parseWaterMl(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0
}

function parseDailyMetrics(raw: unknown): DailyMetrics | null {
  if (!isRecord(raw)) return null
  const waterMl = parseWaterMl(raw.waterMl)
  return waterMl > 0 ? { waterMl } : null
}

function parseDaysMap(raw: unknown): DailyDiaryState['days'] {
  if (!isRecord(raw)) return {}
  const days: DailyDiaryState['days'] = {}
  for (const [dateKey, value] of Object.entries(raw)) {
    if (!parseLocalDateKey(dateKey)) continue
    const metrics = parseDailyMetrics(value)
    if (metrics) days[dateKey] = metrics
  }
  return days
}

export function serializeDailyDiary(state: DailyDiaryState): string {
  const days: DailyDiaryState['days'] = {}
  for (const [dateKey, metrics] of Object.entries(state.days)) {
    if (parseLocalDateKey(dateKey) && metrics.waterMl > 0) {
      days[dateKey] = { waterMl: metrics.waterMl }
    }
  }
  return JSON.stringify({ version: FOOD_DIARY_VERSION, entries: state.entries, days })
}

export function isReadableDailyDiary(serialized: string | null): boolean {
  if (serialized === null) return true
  try {
    const raw: unknown = JSON.parse(serialized)
    return isRecord(raw) && raw.version === FOOD_DIARY_VERSION
  } catch {
    return false
  }
}

/** Rebuilds foods and per-day metrics. Missing/malformed water becomes zero. */
export function parseDailyDiary(serialized: string | null): DailyDiaryState {
  if (!serialized) return EMPTY_DIARY
  try {
    const raw: unknown = JSON.parse(serialized)
    if (!isRecord(raw) || raw.version !== FOOD_DIARY_VERSION) return EMPTY_DIARY
    const seenIds = new Set<string>()
    const entries = Array.isArray(raw.entries)
      ? raw.entries.flatMap((entry) => {
          const parsed = parseFoodEntry(entry)
          if (!parsed || seenIds.has(parsed.id)) return []
          seenIds.add(parsed.id)
          return [parsed]
        })
      : []
    return { entries, days: parseDaysMap(raw.days) }
  } catch {
    return EMPTY_DIARY
  }
}

export function serializeFoodDiary(entries: readonly FoodEntry[]): string {
  return serializeDailyDiary({ entries: [...entries], days: {} })
}

/** Rebuilds valid entries and drops anything malformed. */
export function parseFoodDiary(serialized: string | null): FoodEntry[] {
  return parseDailyDiary(serialized).entries
}

export function loadDailyDiary(): DailyDiaryState {
  return readDailyDiary().state
}

export function readDailyDiary(): {
  state: DailyDiaryState
  unreadable: boolean
  access: StorageAccess
} {
  const { raw, readFailed } = readStorageItem(FOOD_DIARY_KEY)
  const access = accessFromRead(readFailed, isReadableDailyDiary(raw))
  if (access !== 'ok') {
    return { state: { entries: [], days: {} }, unreadable: true, access }
  }
  return { state: parseDailyDiary(raw), unreadable: false, access }
}

export function readDiaryBackup(): { raw: string | null; access: StorageAccess } {
  const { raw, readFailed } = readStorageItem(FOOD_DIARY_KEY)
  return { raw, access: accessFromRead(readFailed, isReadableDailyDiary(raw)) }
}

export function resetDiaryStorage(): boolean {
  return removeStorageItem(FOOD_DIARY_KEY)
}

export function saveDailyDiary(state: DailyDiaryState): boolean {
  if (readDailyDiary().unreadable) return false
  return writeStorageItem(FOOD_DIARY_KEY, serializeDailyDiary(state))
}
