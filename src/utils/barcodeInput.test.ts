import { describe, expect, it } from 'vitest'
import { barcodeFormatFromScanner, parseBarcodeInput, parseScannedBarcode } from './barcodeInput.ts'

describe('parseBarcodeInput', () => {
  it('preserves leading zeros and accepts a valid UPC-A code', () => {
    expect(parseBarcodeInput('016000275263')).toMatchObject({
      ok: true,
      value: { barcode: '016000275263', format: 'UPC-A' },
    })
    expect(parseBarcodeInput(' 0160-0027 5263 ')).toMatchObject({
      ok: true,
      value: { barcode: '016000275263' },
    })
  })

  it('rejects invalid check digits without calling lookup-oriented parsing twice', () => {
    expect(parseBarcodeInput('028400090859')).toMatchObject({
      ok: false,
      reason: 'invalid',
    })
    expect(parseBarcodeInput('12345')).toMatchObject({
      ok: false,
      reason: 'unsupported',
    })
  })

  it('requires a format choice when an 8-digit code is valid as both UPC-E and EAN-8', () => {
    expect(parseBarcodeInput('00000055')).toMatchObject({
      ok: false,
      reason: 'ambiguous',
    })
    expect(parseBarcodeInput('00000055', 'UPC-E')).toMatchObject({
      ok: true,
      value: { barcode: '00000055', format: 'UPC-E', lookupCode: '000000000055' },
    })
    expect(parseBarcodeInput('00000055', 'EAN-8')).toMatchObject({
      ok: true,
      value: { barcode: '00000055', format: 'EAN-8', lookupCode: '00000055' },
    })
  })

  it('asks for a format choice when a scanner reports an ambiguous 8-digit code', () => {
    expect(parseScannedBarcode('00000055', barcodeFormatFromScanner('ean_8'))).toMatchObject({
      ok: false,
      reason: 'ambiguous',
    })
    expect(parseScannedBarcode('04252614', barcodeFormatFromScanner('upc_e'))).toMatchObject({
      ok: true,
      value: { format: 'UPC-E' },
    })
  })

  it('uses scanner format information for unambiguous 8-digit codes', () => {
    expect(parseBarcodeInput('04252614', barcodeFormatFromScanner('upc_e'))).toMatchObject({
      ok: true,
      value: { format: 'UPC-E' },
    })
    expect(parseBarcodeInput('96385074', barcodeFormatFromScanner('ean_8'))).toMatchObject({
      ok: true,
      value: { format: 'EAN-8' },
    })
  })
})

describe('barcodeFormatFromScanner', () => {
  it('maps native and WASM scanner format names', () => {
    expect(barcodeFormatFromScanner('ean_13')).toBe('EAN-13')
    expect(barcodeFormatFromScanner('UPC-A')).toBe('UPC-A')
    expect(barcodeFormatFromScanner('EAN8')).toBe('EAN-8')
    expect(barcodeFormatFromScanner('ITF-14')).toBe('GTIN-14')
    expect(barcodeFormatFromScanner('qr_code')).toBeUndefined()
  })
})
