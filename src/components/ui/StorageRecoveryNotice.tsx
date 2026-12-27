import { useState } from 'react'
import type { StorageAccess } from '../../services/storage.ts'
import { STORAGE_RESET_ERROR } from '../../services/storage.ts'
import Button from './Button.tsx'
import Dialog from './Dialog.tsx'

interface StorageRecoveryNoticeProps {
  category: string
  access: Exclude<StorageAccess, 'ok'>
  malformedMessage: string
  unavailableMessage: string
  resetWarning: string
  readBackup: () => { raw: string | null; access: StorageAccess }
  resetStorage: () => boolean
}

export default function StorageRecoveryNotice({
  category,
  access,
  malformedMessage,
  unavailableMessage,
  resetWarning,
  readBackup,
  resetStorage,
}: StorageRecoveryNoticeProps) {
  const [copyMessage, setCopyMessage] = useState<string | null>(null)
  const [resetError, setResetError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const malformed = access === 'malformed'

  const copyBackup = async () => {
    const backup = readBackup()
    if (backup.raw === null) {
      setCopyMessage('The stored data could not be copied because storage is unavailable.')
      return
    }
    try {
      await navigator.clipboard.writeText(backup.raw)
      setCopyMessage(`Copied the unreadable ${category} backup.`)
    } catch {
      setCopyMessage('The backup could not be copied. Try again, or reset only after saving it elsewhere.')
    }
  }

  const confirmAndReset = () => {
    if (!resetStorage()) {
      setResetError(STORAGE_RESET_ERROR)
      setConfirmReset(false)
      return
    }
    window.location.reload()
  }

  return (
    <div className="rounded-xl border border-warning-border bg-warning-soft px-4 py-3">
      <p className="text-sm font-medium text-warning" role="status">
        {malformed ? malformedMessage : unavailableMessage}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-warning">
        {malformed
          ? `The original ${category} data is still stored and has not been overwritten.`
          : `MacroAI could not open ${category} storage. Nothing was deleted.`}
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button type="button" variant="secondary" className="min-h-11" onClick={() => window.location.reload()}>
          Try again
        </Button>
        {malformed && (
          <>
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => void copyBackup()}>
              Copy backup
            </Button>
            <Button type="button" variant="danger" className="min-h-11" onClick={() => setConfirmReset(true)}>
              Reset {category}
            </Button>
          </>
        )}
      </div>
      {copyMessage && (
        <p className="mt-2 text-sm text-warning" role="status">
          {copyMessage}
        </p>
      )}
      {resetError && (
        <p className="mt-2 text-sm font-medium text-warning" role="alert">
          {resetError}
        </p>
      )}
      {confirmReset && (
        <Dialog title={`Reset ${category}?`} onClose={() => setConfirmReset(false)}>
          <p className="mt-2 text-sm leading-relaxed text-muted">{resetWarning}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={confirmAndReset}>
              Reset {category}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
