import { dataService } from '../data/DataService'
import { calcStats } from '../pokemon/stats'
import type { PokemonInstance } from '../types/pokemon'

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

  return Math.max(1, base + 2)
}