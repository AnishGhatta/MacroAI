/** Ignores stale async results after a newer request or a cancel. */
export function createRequestGate() {
  let current = 0

  return {
    next(): number {
      current += 1
      return current
    },
    isCurrent(id: number): boolean {
      return id === current
    },
    cancel(): void {
      current += 1
    },
  }
}
