import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DialogFooterMountContext } from './dialogFooterMount.ts'
import { lockDialogScroll, unlockDialogScroll } from './dialogScrollLock.ts'
import { CONTROL_MOTION, FOCUS_RING } from './interactive.ts'

const FOCUSABLE =
  'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])'

const dialogStack: Array<() => void> = []

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  /** Full-height sheet on small screens. Used by logging flows. */
  layout?: 'card' | 'sheet'
}

export default function Dialog({
  title,
  onClose,
  children,
  footer,
  wide = false,
  layout = 'card',
}: DialogProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const [footerMount, setFooterMount] = useState<HTMLDivElement | null>(null)
  const sheet = layout === 'sheet'

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const closeTop = () => onCloseRef.current()
    dialogStack.push(closeTop)
    lockDialogScroll()

    const focusables = () => {
      const panel = panelRef.current
      if (!panel) return []
      return [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)]
    }

    const first = focusables()[0]
    if (first) first.focus()
    else panelRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (dialogStack[dialogStack.length - 1] !== closeTop) return
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (!firstItem || !lastItem) {
        event.preventDefault()
        panelRef.current?.focus()
        return
      }
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const index = dialogStack.lastIndexOf(closeTop)
      if (index >= 0) dialogStack.splice(index, 1)
      unlockDialogScroll()
      previous?.focus()
    }
  }, [])

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex justify-center ${
        sheet
          ? 'items-stretch p-0 sm:items-center sm:p-4'
          : 'items-center p-4'
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-overlay motion-safe:animate-overlay-in"
        onClick={() => {
          if (dialogStack[dialogStack.length - 1]) onClose()
        }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative z-10 flex w-full flex-col overflow-hidden border border-border bg-elevated shadow-elevated motion-safe:animate-dialog-in ${
          sheet
            ? 'h-[100dvh] max-h-[100dvh] rounded-none sm:h-auto sm:max-h-[94dvh] sm:rounded-2xl'
            : 'max-h-[94dvh] rounded-2xl'
        } ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'} ${sheet ? 'max-w-none' : 'max-w-lg'}`}
      >
        <div
          className={`flex items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-6 sm:py-4 ${
            sheet ? 'pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-4' : ''
          }`}
        >
          <h2 id={titleId} className="font-brand text-xl font-bold tracking-tight text-fg sm:text-[1.35rem]">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-muted-surface hover:text-fg ${CONTROL_MOTION} ${FOCUS_RING}`}
            onClick={onClose}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6 6 18"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <DialogFooterMountContext.Provider value={footerMount}>
          <div
            className={`min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 ${
              sheet ? 'pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5' : ''
            }`}
          >
            {children}
          </div>
        </DialogFooterMountContext.Provider>
        {footer ? (
          <div
            className={`shrink-0 border-t border-border bg-elevated px-4 pt-3 sm:px-6 ${
              sheet
                ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4'
                : 'pb-4'
            }`}
          >
            {footer}
          </div>
        ) : (
          <div
            ref={setFooterMount}
            className={`shrink-0 empty:hidden border-t border-border bg-elevated px-4 pt-3 sm:px-6 ${
              sheet
                ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4'
                : 'pb-4'
            }`}
          />
        )}
      </div>
    </div>,
    document.body,
  )
}
