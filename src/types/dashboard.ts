/** Daily dashboard totals. Food consumed is derived; water comes from daily metrics. */
export interface QuantityProgress {
  consumed: number
  target: number
}

export interface DashboardDay {
  calories: QuantityProgress
  protein: QuantityProgress
  carbs: QuantityProgress
  fat: QuantityProgress
  waterLiters: QuantityProgress
}
