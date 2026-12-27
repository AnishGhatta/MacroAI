export const QUESTION_TITLE_ID = 'question-title'
export const QUESTION_HELPER_ID = 'question-helper'
export const QUESTION_ERROR_ID = 'question-error'

/** aria-describedby value for controls inside a QuestionStep. */
export const describedBy = (
  hasHelper: boolean,
  error: string | null,
): string | undefined => {
  const ids = [hasHelper ? QUESTION_HELPER_ID : null, error ? QUESTION_ERROR_ID : null]
    .filter(Boolean)
    .join(' ')
  return ids || undefined
}
