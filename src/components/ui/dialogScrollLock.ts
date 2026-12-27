let lockCount = 0
let originalHtmlOverflow = ''
let originalBodyOverflow = ''

export function lockDialogScroll(): void {
  if (typeof document === 'undefined') return
  if (lockCount === 0) {
    originalHtmlOverflow = document.documentElement.style.overflow
    originalBodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
  }
  lockCount += 1
}

export function unlockDialogScroll(): void {
  if (typeof document === 'undefined') return
  if (lockCount === 0) return
  lockCount -= 1
  if (lockCount === 0) {
    document.documentElement.style.overflow = originalHtmlOverflow
    document.body.style.overflow = originalBodyOverflow
  }
}

export function resetDialogScrollLockForTests(): void {
  lockCount = 0
  originalHtmlOverflow = ''
  originalBodyOverflow = ''
}
