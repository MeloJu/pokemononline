import { useEffect, useState } from 'react'
import type { PokemonInstance } from '../core/types/pokemon'
import { createPokemonInstance } from '../core/pokemon/createPokemonInstance'

const STORAGE_KEY = 'teamState'

interface TeamState {
  team: PokemonInstance[]
}

function loadTeam(): TeamState {
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return { team: [] }
  }

  try {
    return JSON.parse(raw) as TeamState
  } catch {
    return { team: [] }
  }
}

function saveTeam(state: TeamState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function useTeamStore() {
  const [state, setState] = useState<TeamState>(() => loadTeam())

  useEffect(() => {
    saveTeam(state)
  }, [state])

  const setStarter = (speciesId: string, level = 5) => {
    const starter = createPokemonInstance({ speciesId, level })
    setState({ team: [starter] })
  }

  const clearTeam = () => {
    setState({ team: [] })
  }

  return {
    team: state.team,
    setStarter,
    clearTeam
  }
}
