import type { BarcodeFormat } from '../types/barcode.ts'

export interface ParsedBarcode {
  barcode: string
  format: BarcodeFormat
  lookupCode: string
  gtin14: string
}

export type BarcodeParseFailure = 'invalid' | 'unsupported'

export type BarcodeParseResult =
  | { ok: true; value: ParsedBarcode }
  | { ok: false; reason: BarcodeParseFailure }

const DIGITS = /^\d+$/

export function gs1CheckDigit(body: string): number | null {
  if (!DIGITS.test(body) || body.length === 0) return null
  let sum = 0
  const reversed = [...body].reverse()
  for (let i = 0; i < reversed.length; i += 1) {
    const digit = Number(reversed[i])
    sum += i % 2 === 0 ? digit * 3 : digit
  }
  return (10 - (sum % 10)) % 10
}

export function hasValidGs1CheckDigit(code: string): boolean {
  if (!DIGITS.test(code) || code.length < 2) return false
  const expected = gs1CheckDigit(code.slice(0, -1))
  return expected !== null && expected === Number(code.slice(-1))
}

/** Expand an 8-digit UPC-E code to UPC-A. Returns null when expansion or check digit fails. */
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null
  const numberSystem = code[0] ?? ''
  const d1 = code[1] ?? ''
  const d2 = code[2] ?? ''
  const d3 = code[3] ?? ''
  const d4 = code[4] ?? ''
  const d5 = code[5] ?? ''
  const d6 = code[6] ?? ''
  const check = code[7] ?? ''

  let manufacturer = ''
  let product = ''
  if (d6 === '0' || d6 === '1' || d6 === '2') {
    manufacturer = `${numberSystem}${d1}${d2}${d6}00`
    product = `00${d3}${d4}${d5}`
  } else if (d6 === '3') {
    manufacturer = `${numberSystem}${d1}${d2}${d3}00`
    product = `000${d4}${d5}`
  } else if (d6 === '4') {
    manufacturer = `${numberSystem}${d1}${d2}${d3}${d4}0`
    product = `0000${d5}`
  } else {
    manufacturer = `${numberSystem}${d1}${d2}${d3}${d4}${d5}`
    product = `0000${d6}`
  }

  const body = `${manufacturer}${product}`
  const expected = gs1CheckDigit(body)
  if (expected === null || expected !== Number(check)) return null
  return `${body}${check}`
}

export function toGtin14(code: string): string | null {
  if (!DIGITS.test(code) || code.length === 0 || code.length > 14) return null
  return code.padStart(14, '0')
}

export function barcodesEquivalent(left: string, right: string): boolean {
  const a = toGtin14(left)
  const b = toGtin14(right)
  return a !== null && b !== null && a === b
}

function sanitizeBarcodeInput(input: string): string | null {
  const compact = input.trim().replace(/[\s-]/g, '')
  if (compact === '' || !DIGITS.test(compact)) return null
  return compact
}

function parsed(
  barcode: string,
  format: BarcodeFormat,
  lookupCode: string,
): BarcodeParseResult {
  const gtin14 = toGtin14(lookupCode)
  if (!gtin14) return { ok: false, reason: 'invalid' }
  return { ok: true, value: { barcode, format, lookupCode, gtin14 } }
}

export function barcodeInterpretations(input: string): ParsedBarcode[] {
  const barcode = sanitizeBarcodeInput(input)
  if (!barcode || barcode.length !== 8) return []
  const interpretations: ParsedBarcode[] = []
  const expanded = expandUpcE(barcode)
  if (expanded) {
    const upcE = parsed(barcode, 'UPC-E', expanded)
    if (upcE.ok) interpretations.push(upcE.value)
  }
  if (hasValidGs1CheckDigit(barcode)) {
    const ean8 = parsed(barcode, 'EAN-8', barcode)
    if (ean8.ok) interpretations.push(ean8.value)
  }
  return interpretations
}

export function isAmbiguousEightDigitBarcode(input: string): boolean {
  return barcodeInterpretations(input).length > 1
}

function parseExpandedUpcE(barcode: string): BarcodeParseResult | null {
  if (barcode.length === 12 && hasValidGs1CheckDigit(barcode)) {
    return parsed(barcode, 'UPC-E', barcode)
  }
  if (barcode.length === 13 && barcode.startsWith('0')) {
    const upcA = barcode.slice(1)
    if (hasValidGs1CheckDigit(upcA)) return parsed(barcode, 'UPC-E', upcA)
  }
  return null
}

/**
 * Validate a packaged-food barcode without inventing digits.
 * Spaces and hyphens are ignored; leading zeros are preserved.
 * An optional format hint is used for scanner results and manual disambiguation.
 */
export function parseBarcode(input: string, formatHint?: BarcodeFormat): BarcodeParseResult {
  const barcode = sanitizeBarcodeInput(input)
  if (!barcode) return { ok: false, reason: 'invalid' }

  if (formatHint === 'UPC-E' && barcode.length !== 8) {
    return parseExpandedUpcE(barcode) ?? { ok: false, reason: 'invalid' }
  }

  if (barcode.length === 8) {
    if (formatHint === 'EAN-8') {
      return hasValidGs1CheckDigit(barcode)
        ? parsed(barcode, 'EAN-8', barcode)
        : { ok: false, reason: 'invalid' }
    }
    if (formatHint === 'UPC-E') {
      const expanded = expandUpcE(barcode)
      return expanded ? parsed(barcode, 'UPC-E', expanded) : { ok: false, reason: 'invalid' }
    }
    const expanded = expandUpcE(barcode)
    if (expanded) return parsed(barcode, 'UPC-E', expanded)
    if (hasValidGs1CheckDigit(barcode)) return parsed(barcode, 'EAN-8', barcode)
    return { ok: false, reason: 'invalid' }
  }

  if (barcode.length === 12) {
    return hasValidGs1CheckDigit(barcode)
      ? parsed(barcode, 'UPC-A', barcode)
      : { ok: false, reason: 'invalid' }
  }

  if (barcode.length === 13) {
    return hasValidGs1CheckDigit(barcode)
      ? parsed(barcode, 'EAN-13', barcode)
      : { ok: false, reason: 'invalid' }
  }

  if (barcode.length === 14) {
    return hasValidGs1CheckDigit(barcode)
      ? parsed(barcode, 'GTIN-14', barcode)
      : { ok: false, reason: 'invalid' }
  }

  return { ok: false, reason: 'unsupported' }
}
