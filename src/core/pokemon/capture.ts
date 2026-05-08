import { dataService } from '../data/DataService'
import type { PokemonInstance } from '../types/pokemon'

export interface CaptureResult {
  shakes: 0 | 1 | 2 | 3
  success: boolean
}

export function calculateCapture(
  target: PokemonInstance,
  currentHp: number,
  maxHp: number,
  ballModifier: number,
  statusModifier: number
): CaptureResult {
  const species = dataService.getSpecies(target.speciesId)
  const catchRate = species.catchRate ?? 45
  const hpFactor = (3 * maxHp - 2 * currentHp) / (3 * maxHp)
  const a = Math.floor(((catchRate * ballModifier * statusModifier) * hpFactor))
  const clampA = Math.min(255, Math.max(1, a))

  const shakes = rollShakes(clampA)
  return { shakes, success: shakes === 3 }
}

function rollShakes(a: number): 0 | 1 | 2 | 3 {
  let shakes = 0
  for (let i = 0; i < 3; i += 1) {
    const roll = Math.random() * 255
    if (roll < a) {
      shakes += 1
    } else {
      break
    }
  }
  return shakes as 0 | 1 | 2 | 3
}
