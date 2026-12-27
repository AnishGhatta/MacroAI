/** Prevents a second save while the first submission is still in flight. */
export function createSubmitLock() {
  let locked = false

  return {
    tryAcquire(): boolean {
      if (locked) return false
      locked = true
      return true
    },
    release(): void {
      locked = false
    },
  }
}
