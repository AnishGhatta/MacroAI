import type { BarcodeLookupErrorCode } from '../../types/barcode.ts'

export class BarcodeLookupError extends Error {
  readonly code: BarcodeLookupErrorCode
  readonly status?: number

  constructor(code: BarcodeLookupErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'BarcodeLookupError'
    this.code = code
    this.status = status
  }
}

export function isBarcodeLookupError(error: unknown): error is BarcodeLookupError {
  return error instanceof BarcodeLookupError
}

export function barcodeLookupErrorMessage(error: unknown): string {
  if (!isBarcodeLookupError(error)) {
    return "Couldn't look up that barcode. Check your connection and try again."
  }
  if (error.code === 'invalid') return 'Enter a valid UPC or EAN barcode.'
  if (error.code === 'unsupported') return 'That barcode format is not supported.'
  if (error.code === 'not_found') return 'No product was found for that barcode.'
  if (error.code === 'mismatch') return 'The product database returned a different barcode.'
  if (error.code === 'rate_limited') return 'Too many barcode lookups. Wait a moment and try again.'
  if (error.code === 'timeout') return 'Barcode lookup timed out. Try again.'
  if (error.code === 'aborted') return 'Barcode lookup was cancelled.'
  return "Couldn't look up that barcode. Check your connection and try again."
}
