import { useEffect, useMemo } from 'react'
import { createBattle } from '../core/battle/createBattle'
import { createPokemonInstance } from '../core/pokemon/createPokemonInstance'
import { dataService } from '../core/data/DataService'
import type { EncounterResult, TimeOfDay } from '../types/encounters'
import { useStarter } from './useStarter'
import { useTeamStore } from '../store/teamStore'

interface BattleMockInput {
  encounter: EncounterResult | null
  locationId: string | null
  timeOfDay: TimeOfDay | null
}

export function useBattleMock({ encounter, locationId, timeOfDay }: BattleMockInput) {
  const { starterId } = useStarter()
  const { team, setStarter } = useTeamStore()

  useEffect(() => {
    if (starterId && team.length === 0) {
      setStarter(starterId)
    }
  }, [starterId, setStarter, team.length])

  return useMemo(() => {
    const playerActive = team[0]
      ?? createPokemonInstance({ speciesId: starterId ?? 'pikachu', level: 10 })
    const opponentActive = encounter
      ? createPokemonInstance({ speciesId: encounter.speciesId, level: encounter.level })
      : createPokemonInstance({ speciesId: 'zorua', level: 5 })

    const battleState = createBattle({
      player: { id: 'player', name: 'Player' },
      opponent: { id: 'wild', name: 'Wild' },
      playerTeam: team.length > 0 ? team : [playerActive],
      opponentTeam: [opponentActive]
    })

    const playerName = dataService.getSpecies(playerActive.speciesId).name
    const opponentName = dataService.getSpecies(opponentActive.speciesId).name

    return {
      battleState,
      playerName,
      opponentName,
      locationId,
      timeOfDay
    }
  }, [encounter, locationId, timeOfDay, starterId, team])
}
