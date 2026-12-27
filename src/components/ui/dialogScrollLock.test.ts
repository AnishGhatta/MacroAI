import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  lockDialogScroll,
  resetDialogScrollLockForTests,
  unlockDialogScroll,
} from './dialogScrollLock.ts'

function stubDocument(htmlOverflow = '', bodyOverflow = '') {
  const documentElement = { style: { overflow: htmlOverflow } }
  const body = { style: { overflow: bodyOverflow } }
  vi.stubGlobal('document', { documentElement, body })
  return { documentElement, body }
}

afterEach(() => {
  resetDialogScrollLockForTests()
  vi.unstubAllGlobals()
})

describe('dialog scroll lock', () => {
  it('locks the scrolling element and restores overflow after a single dialog closes', () => {
    const { documentElement, body } = stubDocument('', '')
    lockDialogScroll()
    expect(documentElement.style.overflow).toBe('hidden')
    expect(body.style.overflow).toBe('hidden')
    unlockDialogScroll()
    expect(documentElement.style.overflow).toBe('')
    expect(body.style.overflow).toBe('')
  })

  it('keeps overflow hidden while a nested dialog is open', () => {
    const { documentElement, body } = stubDocument('', '')
    lockDialogScroll()
    lockDialogScroll()
    expect(documentElement.style.overflow).toBe('hidden')
    unlockDialogScroll()
    expect(documentElement.style.overflow).toBe('hidden')
    expect(body.style.overflow).toBe('hidden')
    unlockDialogScroll()
    expect(documentElement.style.overflow).toBe('')
    expect(body.style.overflow).toBe('')
  })

  it('restores overflow when the parent dialog unmounts before the nested dialog', () => {
    const { documentElement, body } = stubDocument('auto', 'auto')
    lockDialogScroll()
    lockDialogScroll()
    unlockDialogScroll()
    expect(documentElement.style.overflow).toBe('hidden')
    unlockDialogScroll()
    expect(documentElement.style.overflow).toBe('auto')
    expect(body.style.overflow).toBe('auto')
  })

  it('ignores extra unlock calls after the last dialog closes', () => {
    const { documentElement, body } = stubDocument('', '')
    lockDialogScroll()
    unlockDialogScroll()
    unlockDialogScroll()
    expect(documentElement.style.overflow).toBe('')
    expect(body.style.overflow).toBe('')
  })
})
