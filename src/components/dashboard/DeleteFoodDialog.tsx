import type { FoodEntry } from '../../types/food.ts'
import Button from '../ui/Button.tsx'
import Dialog from '../ui/Dialog.tsx'

interface DeleteFoodDialogProps {
  entry: FoodEntry
  saveError?: string | null
  onCancel: () => void
  onConfirm: () => void
}

export default function DeleteFoodDialog({
  entry,
  saveError,
  onCancel,
  onConfirm,
}: DeleteFoodDialogProps) {
  return (
    <Dialog title="Delete food?" onClose={onCancel}>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Remove <span className="font-semibold text-fg">{entry.name}</span> from
        this day? This cannot be undone.
      </p>
      {saveError && (
        <p className="mt-3 text-sm font-medium text-warning" role="alert">
          {saveError}
        </p>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" className="sm:min-w-[8rem]" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="danger" className="sm:min-w-[8rem]" onClick={onConfirm}>
          Delete
        </Button>
      </div>
    </Dialog>
  )
}
