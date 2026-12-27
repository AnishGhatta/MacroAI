import { useState } from 'react'

/** Asks before closing when meaningful unsaved logging work would be lost. */
export function useDiscardGuard(isDirty: boolean, onClose: () => void) {
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const requestClose = () => {
    if (isDirty) {
      setConfirmDiscard(true)
      return
    }
    onClose()
  }

  return {
    confirmDiscard,
    requestClose,
    keepEditing: () => setConfirmDiscard(false),
    discard: () => {
      setConfirmDiscard(false)
      onClose()
    },
  }
}
