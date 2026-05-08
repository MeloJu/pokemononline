import { getActiveMoves } from '../data/MoveRepository'
import { dataService } from '../data/DataService'
import type { PokemonInstance } from '../types/pokemon'
import { getMood } from './mood'

interface CreatePokemonParams {
  speciesId: string
  level: number
  isShiny?: boolean
}

function createUuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function createPokemonInstance({ speciesId, level, isShiny = false }: CreatePokemonParams): PokemonInstance {
  const moveIds = getActiveMoves(speciesId, level)
  const moves = moveIds.map((moveId) => {
    const move = dataService.getMove(moveId)
    const pp = move.pp ?? 0
    return {
      moveId,
      ppCurrent: pp,
      ppMax: pp
    }
  })

  const happiness = 100

  return {
    uuid: createUuid(),
    speciesId,
    level,
    moves,
    isShiny,
    happiness,
    mood: getMood(happiness)
  }
}
