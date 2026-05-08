import type { BattleRules, BattleSide, BattleState, TrainerInfo } from './types'
import type { PokemonInstance } from '../types/pokemon'
import { makeDefaultRules } from './rules'
import { calcStats } from '../pokemon/stats'

interface CreateBattleParams {
  player: TrainerInfo
  opponent: TrainerInfo
  playerTeam: PokemonInstance[]
  opponentTeam: PokemonInstance[]
  rules?: BattleRules
}

function makeDefaultStatStages() {
  return {
    atk: 0,
    def: 0,
    spa: 0,
    spd: 0,
    spe: 0,
    accuracy: 0,
    evasion: 0
  }
}

function makeSide(trainer: TrainerInfo, team: PokemonInstance[]): BattleSide {
  const [active, ...bench] = team

  if (!active) {
    throw new Error('Battle requires at least one Pokemon per side.')
  }

  const stats = calcStats(active.speciesId, active.level)

  return {
    trainer,
    active: {
      instance: active,
      currentHP: stats.hp,
      status: null,
      sleepTurns: 0,
      chosenAction: null
    },
    bench,
    statStages: makeDefaultStatStages(),
    volatileStatus: [],
    megaUsed: false
  }
}

export function createBattle(params: CreateBattleParams): BattleState {
  const rules = params.rules ?? makeDefaultRules()

  return {
    turn: 0,
    rules,
    phase: 'choosing',
    weather: null,
    weatherTurnsLeft: 0,
    terrain: null,
    terrainTurnsLeft: 0,
    sides: [
      makeSide(params.player, params.playerTeam),
      makeSide(params.opponent, params.opponentTeam)
    ],
    log: [],
    winner: null
  }
}
