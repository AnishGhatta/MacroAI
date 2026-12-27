import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useBarcodeLookup } from '../../hooks/useBarcodeLookup.ts'
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner.ts'
import type { DetectedBarcode } from '../../services/barcodeScanner/detect.ts'
import type { BarcodeFormat, BarcodeProduct, BarcodeServing } from '../../types/barcode.ts'
import type { FoodEntryInput, MealType } from '../../types/food.ts'
import { barcodeInterpretations } from '../../utils/barcode.ts'
import { barcodeFormatFromScanner, parseBarcodeInput, parseScannedBarcode } from '../../utils/barcodeInput.ts'
import { barcodeManualFormValues } from '../../utils/barcodeToEntry.ts'
import type { FoodFormValues } from '../../utils/foodForm.ts'
import { useDiscardGuard } from '../../hooks/useDiscardGuard.ts'
import Button from '../ui/Button.tsx'
import Dialog from '../ui/Dialog.tsx'
import DiscardChangesDialog from '../ui/DiscardChangesDialog.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import TextField from '../ui/TextField.tsx'
import BarcodeReviewPanel from './BarcodeReviewPanel.tsx'
import FoodEntryForm from './FoodEntryForm.tsx'
import LoggingDateNote from './LoggingDateNote.tsx'

interface BarcodeLogDialogProps {
  dateKey: string
  saveError?: string | null
  onClose: () => void
  onSave: (entry: FoodEntryInput) => boolean
}

type Step = 'scan' | 'disambiguate' | 'review' | 'manual'

export default function BarcodeLogDialog({
  dateKey,
  saveError,
  onClose,
  onSave,
}: BarcodeLogDialogProps) {
  const barcodeId = useId()
  const lookup = useBarcodeLookup()
  const submitting = useRef(false)
  const [step, setStep] = useState<Step>('scan')
  const [barcodeText, setBarcodeText] = useState('')
  const [barcodeError, setBarcodeError] = useState<string | null>(null)
  const [pendingBarcode, setPendingBarcode] = useState('')
  const [mealType, setMealType] = useState<MealType>('breakfast')
  const [manualValues, setManualValues] = useState<FoodFormValues | undefined>()
  const [product, setProduct] = useState<BarcodeProduct | null>(null)

  const detectedHandler = useRef<(detected: DetectedBarcode) => void>(() => {})
  const {
    videoRef,
    status: scannerStatus,
    error: scannerError,
    start: startScanner,
    stop: stopScanner,
  } = useBarcodeScanner((detected) => detectedHandler.current(detected))
  const dirty =
    barcodeText.trim() !== '' ||
    Boolean(product) ||
    step !== 'scan' ||
    lookup.status === 'loading'
  const { confirmDiscard, requestClose, keepEditing, discard } = useDiscardGuard(dirty, () => {
    stopScanner()
    lookup.cancel()
    onClose()
  })

  const showLookupResult = useCallback((result: { product: BarcodeProduct } | null) => {
    if (!result) return
    setProduct(result.product)
    setStep('review')
  }, [])

  const lookupBarcodeValue = useCallback(
    async (barcode: string, format?: BarcodeFormat) => {
      stopScanner()
      showLookupResult(await lookup.lookup(barcode, format))
    },
    [lookup, showLookupResult, stopScanner],
  )

  const retryLookup = useCallback(async () => {
    showLookupResult(await lookup.retry())
  }, [lookup, showLookupResult])

  const handleDetected = useCallback(
    (detected: DetectedBarcode) => {
      const format = detected.format ?? barcodeFormatFromScanner(undefined)
      const parsed = parseScannedBarcode(detected.value, format)
      if (!parsed.ok) {
        if (parsed.reason === 'ambiguous') {
          setPendingBarcode(detected.value)
          setStep('disambiguate')
          return
        }
        setBarcodeError(parsed.message)
        return
      }
      setBarcodeText(parsed.value.barcode)
      void lookupBarcodeValue(parsed.value.barcode, parsed.value.format)
    },
    [lookupBarcodeValue],
  )

  useEffect(() => {
    detectedHandler.current = handleDetected
  }, [handleDetected])

  const saveLock = useRef(false)

  const closeDialog = requestClose

  const saveEntry = (entry: FoodEntryInput) => {
    if (saveLock.current) return false
    saveLock.current = true
    stopScanner()
    lookup.cancel()
    if (!onSave(entry)) {
      saveLock.current = false
      return false
    }
    return true
  }

  const startManualLookup = (event: FormEvent) => {
    event.preventDefault()
    if (submitting.current || lookup.status === 'loading') return
    const parsed = parseBarcodeInput(barcodeText)
    if (!parsed.ok) {
      if (parsed.reason === 'ambiguous') {
        setPendingBarcode(barcodeText)
        setBarcodeError(null)
        stopScanner()
        setStep('disambiguate')
        return
      }
      setBarcodeError(parsed.message)
      return
    }
    submitting.current = true
    setBarcodeError(null)
    stopScanner()
    void lookupBarcodeValue(parsed.value.barcode, parsed.value.format).finally(() => {
      submitting.current = false
    })
  }

  const chooseFormat = (format: BarcodeFormat) => {
    const parsed = parseBarcodeInput(pendingBarcode, format)
    if (!parsed.ok) {
      setBarcodeError(parsed.message)
      setStep('scan')
      return
    }
    setBarcodeText(parsed.value.barcode)
    void lookupBarcodeValue(parsed.value.barcode, parsed.value.format)
  }

  const openManual = (serving?: BarcodeServing, quantityText = '1') => {
    stopScanner()
    lookup.cancel()
    if (product) setManualValues(barcodeManualFormValues(product, mealType, serving, quantityText))
    setStep('manual')
  }

  const title =
    step === 'review' ? 'Review product' : step === 'manual' ? 'Enter food manually' : 'Scan barcode'

  return (
    <>
    <Dialog title={title} onClose={closeDialog} wide layout="sheet">
      <LoggingDateNote dateKey={dateKey} />
      {step === 'scan' && (
        <div className="mt-4 space-y-4">
          <p className="text-sm leading-relaxed text-muted">
            Scan a packaged-food barcode with your camera, or type the numbers yourself. Camera
            frames stay in this browser.
          </p>

          <div className="overflow-hidden rounded-2xl border border-border bg-camera">
            <div className="relative aspect-[4/3] max-h-72 bg-camera sm:aspect-video sm:max-h-80">
              <video
                ref={videoRef}
                className="h-full w-full object-cover"
                playsInline
                muted
                autoPlay
                aria-label="Barcode camera preview"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[10%] top-1/2 h-28 -translate-y-1/2 rounded-xl border-2 border-on-camera/85 sm:h-24"
              />
              {scannerStatus !== 'scanning' && (
                <div className="absolute inset-0 flex items-center justify-center bg-camera/70 px-4 text-center text-sm text-on-camera">
                  {scannerStatus === 'starting' ? (
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-4 shrink-0 animate-spin rounded-full border-2 border-on-camera/30 border-t-on-camera motion-reduce:animate-none"
                      />
                      Starting camera…
                    </span>
                  ) : (
                    'Camera preview starts after you choose Scan with camera.'
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              className="min-h-11 flex-1"
              onClick={() => {
                void startScanner()
              }}
              disabled={scannerStatus === 'starting' || scannerStatus === 'scanning'}
            >
              {scannerStatus === 'scanning' ? 'Scanning…' : 'Scan with camera'}
            </Button>
            {scannerStatus === 'scanning' && (
              <Button type="button" variant="secondary" className="min-h-11 flex-1" onClick={stopScanner}>
                Stop camera
              </Button>
            )}
          </div>

          <div aria-live="polite" className="min-h-6">
            {scannerStatus === 'scanning' && (
              <p className="text-sm text-muted">Align the barcode inside the frame.</p>
            )}
            {scannerError && (
              <p className="text-sm text-danger" role="alert">
                {scannerError}
              </p>
            )}
            {lookup.status === 'loading' && (
              <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
                <span
                  aria-hidden="true"
                  className="size-4 shrink-0 animate-spin rounded-full border-2 border-border-strong border-t-accent-text motion-reduce:animate-none"
                />
                <p className="text-sm font-medium text-fg-secondary">Finding product information...</p>
              </div>
            )}
            {lookup.status === 'error' && lookup.error && (
              <div className="space-y-2">
                <p className="text-sm text-danger" role="alert">
                  {lookup.error}
                </p>
                <Button type="button" variant="secondary" className="min-h-11" onClick={() => void retryLookup()}>
                  Retry lookup
                </Button>
              </div>
            )}
          </div>

          <form className="space-y-3" onSubmit={startManualLookup} noValidate>
            <TextField
              id={barcodeId}
              label="Enter barcode"
              name="barcode"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              value={barcodeText}
              onChange={(event) => {
                setBarcodeText(event.target.value)
                setBarcodeError(null)
              }}
              placeholder="016000275263"
              invalid={Boolean(barcodeError)}
              aria-describedby={barcodeError ? `${barcodeId}-error` : undefined}
            />
            {barcodeError && (
              <p id={`${barcodeId}-error`} className="text-sm text-danger" role="alert">
                {barcodeError}
              </p>
            )}
            <Button type="submit" className="min-h-11 w-full" disabled={lookup.status === 'loading'}>
              Look up barcode
            </Button>
            <Button type="button" variant="secondary" className="min-h-11 w-full" onClick={closeDialog}>
              Cancel
            </Button>
          </form>
        </div>
      )}

      {step === 'disambiguate' && (
        <div className="mt-4 space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            {pendingBarcode} could be a UPC-E or EAN-8 barcode. Choose the format printed on the
            package.
          </p>
          <div className="flex flex-col gap-2">
            {barcodeInterpretations(pendingBarcode).map((item) => (
              <Button
                key={item.format}
                type="button"
                variant="secondary"
                className="min-h-11"
                onClick={() => chooseFormat(item.format)}
              >
                Use {item.format}
              </Button>
            ))}
          </div>
          <button
            type="button"
            className={`min-h-11 text-sm font-semibold text-accent-text ${CONTROL_MOTION} ${FOCUS_RING} hover:text-accent-text`}
            onClick={() => setStep('scan')}
          >
            Back to barcode entry
          </button>
        </div>
      )}

      {step === 'review' && product && (
        <BarcodeReviewPanel
          dateKey={dateKey}
          product={product}
          mealType={mealType}
          onMealTypeChange={setMealType}
          onBack={() => {
            lookup.reset()
            setProduct(null)
            setStep('scan')
          }}
          onManual={openManual}
          saveError={saveError}
          onAdd={(entry) => {
            if (saveEntry(entry)) onClose()
          }}
        />
      )}

      {step === 'manual' && (
        <>
          <button
            type="button"
            className={`mt-3 min-h-11 text-sm font-semibold text-accent-text ${CONTROL_MOTION} ${FOCUS_RING} hover:text-accent-text`}
            onClick={() => setStep(product ? 'review' : 'scan')}
          >
            {product ? 'Back to product review' : 'Back to barcode entry'}
          </button>
          <FoodEntryForm
            key="barcode-manual"
            dateKey={dateKey}
            initialValues={manualValues}
            submitLabel="Add Food"
            saveError={saveError}
            onCancel={closeDialog}
            onSubmit={(entry) => {
              if (saveEntry(entry)) onClose()
            }}
          />
        </>
      )}
    </Dialog>
    {confirmDiscard && (
      <DiscardChangesDialog onKeepEditing={keepEditing} onDiscard={discard} />
    )}
    </>
  )
}
