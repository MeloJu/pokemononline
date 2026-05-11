import { dataService } from '../data/DataService'
import { calcStats } from '../pokemon/stats'
import type { PokemonInstance } from '../types/pokemon'
import type { BattleEvent } from './types'

export function calcDamage(attacker: PokemonInstance, defender: PokemonInstance, moveId: string): number {
  const move = dataService.getMove(moveId)
  if (!move || move.category === 'Status' || !move.basePower) {
    return 0
  }

  const level = attacker.level
  const attackerStats = calcStats(attacker.speciesId, attacker.level)
  const defenderStats = calcStats(defender.speciesId, defender.level)
  const attackStat = move.category === 'Physical' ? attackerStats.atk : attackerStats.spa
  const defenseStat = move.category === 'Physical' ? defenderStats.def : defenderStats.spd

  const base = Math.floor(
    Math.floor(
      Math.floor((2 * level) / 5 + 2) * move.basePower * (attackStat / Math.max(1, defenseStat))
    ) / 50
  )
  const stab = getStab(attacker, move.type)
  const effectiveness = getTypeEffectiveness(defender, move.type)
  const modifier = stab * effectiveness

  return Math.max(1, Math.floor((base + 2) * modifier))
}

function getStab(attacker: PokemonInstance, moveType: string): number {
  const species = dataService.getSpecies(attacker.speciesId)
  return species.types.includes(moveType as any) ? 1.5 : 1
}

function getTypeEffectiveness(defender: PokemonInstance, moveType: string): number {
  const defenderSpecies = dataService.getSpecies(defender.speciesId)
  const types = defenderSpecies.types
  let multiplier = 1

  for (const type of types) {
    const result = dataService.getType(type).damageTaken?.[moveType as any]
    if (result === 0) multiplier *= 0
    if (result === 1) multiplier *= 2
    if (result === 2) multiplier *= 0.5
    if (result === 3) multiplier *= 0
  }

  return multiplier
}

export function getEffectivenessLabel(multiplier: number): BattleEvent['effectiveness'] {
  if (multiplier === 0) return 'immune'
  if (multiplier >= 2) return 'super'
  if (multiplier > 0 && multiplier < 1) return 'not_very'
  return 'neutral'
}