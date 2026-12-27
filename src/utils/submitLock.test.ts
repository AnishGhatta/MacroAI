import { describe, expect, it } from 'vitest'
import { createSubmitLock } from './submitLock.ts'

describe('createSubmitLock', () => {
  it('allows one submission until the lock is released', () => {
    const lock = createSubmitLock()
    expect(lock.tryAcquire()).toBe(true)
    expect(lock.tryAcquire()).toBe(false)
    lock.release()
    expect(lock.tryAcquire()).toBe(true)
  })
})
