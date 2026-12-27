import { describe, expect, it } from 'vitest'
import {
  barcodeInterpretations,
  barcodesEquivalent,
  expandUpcE,
  hasValidGs1CheckDigit,
  isAmbiguousEightDigitBarcode,
  parseBarcode,
} from './barcode.ts'

describe('parseBarcode', () => {
  it('accepts valid UPC-A, EAN-13, EAN-8, and GTIN-14 codes and preserves leading zeros', () => {
    expect(parseBarcode('016000275263')).toMatchObject({
      ok: true,
      value: { barcode: '016000275263', format: 'UPC-A', lookupCode: '016000275263' },
    })
    expect(parseBarcode('3017620422003')).toMatchObject({
      ok: true,
      value: { barcode: '3017620422003', format: 'EAN-13' },
    })
    expect(parseBarcode('96385074')).toMatchObject({
      ok: true,
      value: { barcode: '96385074', format: 'EAN-8', lookupCode: '96385074' },
    })
    expect(parseBarcode('00016000275263')).toMatchObject({
      ok: true,
      value: { barcode: '00016000275263', format: 'GTIN-14' },
    })
  })

  it('expands a valid UPC-E code to UPC-A for lookup', () => {
    expect(expandUpcE('04252614')).toBe('042100005264')
    expect(parseBarcode('04252614')).toMatchObject({
      ok: true,
      value: {
        barcode: '04252614',
        format: 'UPC-E',
        lookupCode: '042100005264',
      },
    })
  })

  it('rejects bad check digits, non-numeric values, and unsupported lengths', () => {
    expect(parseBarcode('016000275264')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseBarcode('3017620422004')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseBarcode('abcdefghijkl')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseBarcode('01600027526')).toEqual({ ok: false, reason: 'unsupported' })
    expect(parseBarcode('123456789012345')).toEqual({ ok: false, reason: 'unsupported' })
  })

  it('does not turn an invalid code into a valid-looking one by stripping digits', () => {
    expect(parseBarcode('016000275263X')).toEqual({ ok: false, reason: 'invalid' })
    expect(hasValidGs1CheckDigit('016000275263')).toBe(true)
  })

  it('treats equivalent UPC-A and EAN-13 representations as the same GTIN', () => {
    expect(barcodesEquivalent('016000275263', '0016000275263')).toBe(true)
    expect(barcodesEquivalent('016000275263', '3017620422003')).toBe(false)
  })

  it('accepts a UPC-E scanner value that was already expanded to UPC-A or EAN-13', () => {
    expect(parseBarcode('042100005264', 'UPC-E')).toMatchObject({
      ok: true,
      value: { barcode: '042100005264', format: 'UPC-E', lookupCode: '042100005264' },
    })
    expect(parseBarcode('0042100005264', 'UPC-E')).toMatchObject({
      ok: true,
      value: { barcode: '0042100005264', format: 'UPC-E', lookupCode: '042100005264' },
    })
  })

  it('honors an explicit EAN-8 or UPC-E format hint for ambiguous 8-digit codes', () => {
    expect(isAmbiguousEightDigitBarcode('00000055')).toBe(true)
    expect(barcodeInterpretations('00000055').map((item) => item.format)).toEqual(['UPC-E', 'EAN-8'])
    expect(parseBarcode('00000055', 'EAN-8')).toMatchObject({
      ok: true,
      value: { format: 'EAN-8', lookupCode: '00000055' },
    })
    expect(parseBarcode('00000055', 'UPC-E')).toMatchObject({
      ok: true,
      value: { format: 'UPC-E', lookupCode: '000000000055' },
    })
  })
})
