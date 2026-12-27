import { STORAGE_SAVE_ERROR } from '../services/storage.ts'

export type DiarySaveErrorOrigin = 'dialog' | 'page'

export interface DiarySaveErrorState {
  message: string | null
  origin: DiarySaveErrorOrigin | null
}

export const EMPTY_DIARY_SAVE_ERROR: DiarySaveErrorState = {
  message: null,
  origin: null,
}

export function diarySaveErrorAfterFailure(origin: DiarySaveErrorOrigin): DiarySaveErrorState {
  return { message: STORAGE_SAVE_ERROR, origin }
}

export function diarySaveErrorAfterSuccess(): DiarySaveErrorState {
  return EMPTY_DIARY_SAVE_ERROR
}

/** Clears a leftover dialog save error without hiding a water or other page-level error. */
export function dismissDialogDiarySaveError(current: DiarySaveErrorState): DiarySaveErrorState {
  if (current.origin !== 'dialog') return current
  return EMPTY_DIARY_SAVE_ERROR
}
