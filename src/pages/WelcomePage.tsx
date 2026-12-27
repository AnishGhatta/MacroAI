import { useState } from 'react'
import StorageRecoveryNotice from '../components/ui/StorageRecoveryNotice.tsx'
import Button from '../components/ui/Button.tsx'
import Card from '../components/ui/Card.tsx'
import Dialog from '../components/ui/Dialog.tsx'
import PageShell from '../components/ui/PageShell.tsx'
import {
  readPlanBackup,
  resetPlanStorage,
  STORAGE_UNAVAILABLE_PLAN,
  STORAGE_UNREADABLE_PLAN,
  type StorageAccess,
} from '../services/storage.ts'

export const DISCLAIMER =
  "I'm an AI assistant, not a medical professional. Check with your primary care physician before starting any new diet or making changes for a medical or dietary condition."

export default function WelcomePage({
  onStart,
  storageAccess = 'ok',
}: {
  onStart: (replaceUnreadable?: boolean) => void
  storageAccess?: StorageAccess
}) {
  const [confirmReplace, setConfirmReplace] = useState(false)
  const blocked = storageAccess !== 'ok'

  return (
    <PageShell width="max-w-2xl">
      <div className="flex min-h-[calc(100dvh-8rem)] flex-col justify-center motion-safe:animate-fade-up">
        {blocked && (
          <div className="mt-4">
            <StorageRecoveryNotice
              category="plan"
              access={storageAccess}
              malformedMessage={STORAGE_UNREADABLE_PLAN}
              unavailableMessage={STORAGE_UNAVAILABLE_PLAN}
              resetWarning="This deletes only the unreadable saved plan on this device. Food diary and weight history stay unchanged. Copy a backup first if you may need the original data."
              readBackup={readPlanBackup}
              resetStorage={resetPlanStorage}
            />
          </div>
        )}
        <h1 className="mt-3 text-[2rem] font-extrabold tracking-tight text-fg sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
          Hi! I'm your nutrition coach. Let's get your plan dialed in.
        </h1>
        <p className="mt-4 text-lg text-muted">
          Answer a few quick questions and MacroAI will calculate personalized
          calorie and macro targets built around your body, goal and lifestyle.
        </p>
        <Card className="mt-8 bg-muted-surface/60">
          <p className="text-sm leading-relaxed text-muted">{DISCLAIMER}</p>
        </Card>
        <Button
          onClick={() => {
            if (storageAccess === 'malformed') {
              setConfirmReplace(true)
              return
            }
            if (storageAccess === 'unavailable') return
            onStart()
          }}
          fullWidth
          className="mt-8 h-14 text-lg"
          disabled={storageAccess === 'unavailable'}
        >
          Get Started
        </Button>
        {storageAccess === 'unavailable' && (
          <p className="mt-3 text-sm text-muted">
            Starting onboarding is paused until plan storage can be read again.
          </p>
        )}
      </div>
      {confirmReplace && (
        <Dialog title="Replace unreadable plan data?" onClose={() => setConfirmReplace(false)}>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Starting again will replace the unreadable saved plan on this device. Copy a
            backup first if you may need the original data. Food diary and weight history
            will stay unchanged.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setConfirmReplace(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                setConfirmReplace(false)
                onStart(true)
              }}
            >
              Start again
            </Button>
          </div>
        </Dialog>
      )}
    </PageShell>
  )
}
