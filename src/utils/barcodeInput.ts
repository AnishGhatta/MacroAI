import type { BarcodeFormat } from '../types/barcode.ts'
import {
  barcodeInterpretations,
  isAmbiguousEightDigitBarcode,
  parseBarcode,
  type ParsedBarcode,
} from './barcode.ts'

export type BarcodeInputResult =
  | { ok: true; value: ParsedBarcode }
  | { ok: false; reason: 'invalid' | 'unsupported' | 'ambiguous'; message: string }

const SCANNER_FORMATS: Record<string, BarcodeFormat> = {
  upc_a: 'UPC-A',
  'upc-a': 'UPC-A',
  upca: 'UPC-A',
  upc_e: 'UPC-E',
  'upc-e': 'UPC-E',
  upce: 'UPC-E',
  ean_8: 'EAN-8',
  'ean-8': 'EAN-8',
  ean8: 'EAN-8',
  ean_13: 'EAN-13',
  'ean-13': 'EAN-13',
  ean13: 'EAN-13',
  gtin_14: 'GTIN-14',
  itf_14: 'GTIN-14',
  'itf-14': 'GTIN-14',
  itf14: 'GTIN-14',
  itf: 'GTIN-14',
}

export function barcodeFormatFromScanner(format: string | undefined): BarcodeFormat | undefined {
  if (!format) return undefined
  return SCANNER_FORMATS[format.trim().toLowerCase().replace(/\s+/g, '_')]
}

export function barcodeInputError(reason: 'invalid' | 'unsupported' | 'ambiguous'): string {
  if (reason === 'unsupported') return 'That barcode format is not supported.'
  if (reason === 'ambiguous') {
    return 'This 8-digit code could be UPC-E or EAN-8. Choose the format printed on the package.'
  }
  return 'Enter a valid UPC or EAN barcode, including the check digit.'
}

export function parseScannedBarcode(
  input: string,
  formatHint?: BarcodeFormat,
): BarcodeInputResult {
  if (isAmbiguousEightDigitBarcode(input)) {
    return { ok: false, reason: 'ambiguous', message: barcodeInputError('ambiguous') }
  }
  return parseBarcodeInput(input, formatHint)
}

export function parseBarcodeInput(
  input: string,
  formatHint?: BarcodeFormat,
): BarcodeInputResult {
  if (!formatHint && barcodeInterpretations(input).length > 1) {
    return { ok: false, reason: 'ambiguous', message: barcodeInputError('ambiguous') }
  }
  const parsed = parseBarcode(input, formatHint)
  if (!parsed.ok) {
    return { ok: false, reason: parsed.reason, message: barcodeInputError(parsed.reason) }
  }
  return parsed
}
