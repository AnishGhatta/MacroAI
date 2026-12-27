import Button from './Button.tsx'
import Dialog from './Dialog.tsx'

interface DiscardChangesDialogProps {
  onKeepEditing: () => void
  onDiscard: () => void
}

export default function DiscardChangesDialog({
  onKeepEditing,
  onDiscard,
}: DiscardChangesDialogProps) {
  return (
    <Dialog title="Discard unsaved changes?" onClose={onKeepEditing}>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        This logging work has not been saved. If you leave now, those edits will be lost.
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onKeepEditing}>
          Keep editing
        </Button>
        <Button type="button" variant="danger" onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </Dialog>
  )
}
