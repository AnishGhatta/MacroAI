import type { ReactNode } from 'react'

import {
  QUESTION_ERROR_ID,
  QUESTION_HELPER_ID,
  QUESTION_TITLE_ID,
} from './questionIds.ts'

interface QuestionStepProps {
  title: string
  helper?: string
  error: string | null
  children: ReactNode
}

/** Shared layout for a single onboarding question: title, helper text, input, error. */
export default function QuestionStep({
  title,
  helper,
  error,
  children,
}: QuestionStepProps) {
  return (
    <div>
      <h1
        id={QUESTION_TITLE_ID}
        className="text-[1.75rem] font-extrabold tracking-tight text-fg sm:text-3xl"
      >
        {title}
      </h1>
      {helper && (
        <p id={QUESTION_HELPER_ID} className="mt-2 text-base text-muted">
          {helper}
        </p>
      )}
      <div className="mt-6">{children}</div>
      <p
        id={QUESTION_ERROR_ID}
        role="alert"
        className={error ? 'mt-3 text-sm font-medium text-danger' : 'sr-only'}
      >
        {error}
      </p>
    </div>
  )
}
