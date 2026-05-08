import { useEffect, useState } from 'react'

const STORAGE_KEY = 'starterId'

export function useStarter() {
  const [starterId, setStarterId] = useState<string | null>(() => {
    return window.localStorage.getItem(STORAGE_KEY)
  })

  const saveStarter = (speciesId: string) => {
    window.localStorage.setItem(STORAGE_KEY, speciesId)
    setStarterId(speciesId)
  }

  const clearStarter = () => {
    window.localStorage.removeItem(STORAGE_KEY)
    setStarterId(null)
  }

  return { starterId, saveStarter, clearStarter }
}
