import { describe, expect, it } from 'vitest'
import { STORAGE_SAVE_ERROR } from '../services/storage.ts'
import {
  diarySaveErrorAfterFailure,
  diarySaveErrorAfterSuccess,
  dismissDialogDiarySaveError,
  EMPTY_DIARY_SAVE_ERROR,
} from './diarySaveError.ts'

describe('diary save-error lifecycle', () => {
  it('records a failed dialog save and clears it after discard', () => {
    const failed = diarySaveErrorAfterFailure('dialog')
    expect(failed).toEqual({ message: STORAGE_SAVE_ERROR, origin: 'dialog' })
    expect(dismissDialogDiarySaveError(failed)).toEqual(EMPTY_DIARY_SAVE_ERROR)
  })

  it('keeps a water or other page-level save error when a dialog is dismissed', () => {
    const failed = diarySaveErrorAfterFailure('page')
    expect(dismissDialogDiarySaveError(failed)).toEqual(failed)
  })

  it('clears any previous save error after a successful write', () => {
    expect(diarySaveErrorAfterSuccess()).toEqual(EMPTY_DIARY_SAVE_ERROR)
  })
})
