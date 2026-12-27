import { roundMacroGrams } from './foodServing.ts'

/** Display serving quantities with the same two-decimal precision used in calculations. */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return ''
  const rounded = roundMacroGrams(value)
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

export function formatQuantityText(value: number | null): string {
  return value === null ? '' : formatQuantity(value)
}
