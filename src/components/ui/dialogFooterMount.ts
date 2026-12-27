import { createContext, useContext } from 'react'

export const DialogFooterMountContext = createContext<HTMLElement | null>(null)

export function useDialogFooterMount() {
  return useContext(DialogFooterMountContext)
}
