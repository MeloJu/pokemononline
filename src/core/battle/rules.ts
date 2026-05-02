import type { BattleRules } from './types'

export function makeDefaultRules(): BattleRules {
  return {
    baseGen: 9,
    allowMega: false,
    allowZMoves: false,
    allowDynamax: false,
    allowTera: false
  }
}
