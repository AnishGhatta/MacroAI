export type WeightUnit = 'lb' | 'kg'

/** One weigh-in per local calendar date. Weight is stored in pounds. */
export interface WeighIn {
  date: string
  weightLbs: number
}

export interface WeightHistoryState {
  entries: WeighIn[]
  displayUnit: WeightUnit
}
