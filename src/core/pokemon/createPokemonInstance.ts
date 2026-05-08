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

function hashSeed(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function pickFrom<T>(seed: number, options: T[], offset: number): T {
  const index = (seed + offset) % options.length
  return options[index]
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
  const seed = hashSeed(`${speciesId}:${level}:${Date.now()}`)
  const temperament = pickFrom(seed, ['calm', 'impulsive', 'timid', 'stubborn', 'curious'], 1)
  const bondStyle = pickFrom(seed, ['affectionate', 'independent', 'loyal'], 7)
  const risk = pickFrom(seed, ['cautious', 'balanced', 'aggressive'], 13)

  return {
    uuid: createUuid(),
    speciesId,
    level,
    moves,
    isShiny,
    happiness,
    mood: getMood(happiness),
    personality: {
      temperament,
      bondStyle,
      risk,
      seed
    }
  }
}
