import { useEffect, useState } from 'react'
import type { PokemonInstance } from '../core/types/pokemon'
import { createPokemonInstance } from '../core/pokemon/createPokemonInstance'

const STORAGE_KEY = 'teamState'

interface TeamState {
  team: PokemonInstance[]
  interactionDayById: Record<string, number | null>
}

function loadTeam(): TeamState {
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return { team: [], interactionDayById: {} }
  }

  try {
    const parsed = JSON.parse(raw) as Partial<TeamState>
    return {
      team: parsed.team ?? [],
      interactionDayById: parsed.interactionDayById ?? {}
    }
  } catch {
    return { team: [], interactionDayById: {} }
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
    setState({ team: [starter], interactionDayById: {} })
  }

  const clearTeam = () => {
    setState({ team: [], interactionDayById: {} })
  }

  const updatePokemon = (updated: PokemonInstance, lastInteractionDay: number | null) => {
    setState((prev) => ({
      team: prev.team.map((pokemon) => (pokemon.uuid === updated.uuid ? updated : pokemon)),
      interactionDayById: {
        ...prev.interactionDayById,
        [updated.uuid]: lastInteractionDay
      }
    }))
  }

  return {
    team: state.team,
    interactionDayById: state.interactionDayById,
    setStarter,
    clearTeam,
    updatePokemon
  }
}
