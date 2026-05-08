import type { PokemonInstance } from '../types/pokemon'
import { getMood } from './mood'
import { getTimeOfDay } from '../time/gameClock'

export type InteractionType = 'talk' | 'feed' | 'play' | 'groom'

export interface InteractionResult {
  updated: PokemonInstance
  message: string
}

export interface InteractionState {
  lastInteractionDay: number | null
}

export function getDayStamp(date: Date = new Date()): number {
  const timeOfDay = getTimeOfDay(date)
  const dayOffset = timeOfDay === 'night' ? 1 : 0
  const base = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  return base + dayOffset
}

export function applyInteraction(
  pokemon: PokemonInstance,
  interaction: InteractionType,
  state: InteractionState,
  date: Date = new Date()
): InteractionResult {
  const today = getDayStamp(date)
  if (state.lastInteractionDay === today) {
    return { updated: pokemon, message: 'This Pokemon already interacted today.' }
  }

  const happinessDelta = interaction === 'feed' ? 12 : interaction === 'play' ? 10 : 6
  const nextHappiness = Math.min(255, pokemon.happiness + happinessDelta)
  const nextMood = getMood(nextHappiness)

  return {
    updated: {
      ...pokemon,
      happiness: nextHappiness,
      mood: nextMood
    },
    message: `${pokemon.speciesId} seems ${nextMood.replace('_', ' ')}.`
  }
}
