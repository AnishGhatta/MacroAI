import { describe, expect, it } from 'vitest'
import { formatQuantity, formatQuantityText } from './quantityFormat.ts'

describe('formatQuantity', () => {
  it('uses two-decimal display precision for converted servings', () => {
    expect(formatQuantity((4 * 28.349523125) / 100)).toBe('1.13')
    expect(formatQuantityText(1.1339809250000001)).toBe('1.13')
    expect(formatQuantityText(null)).toBe('')
  })
})
