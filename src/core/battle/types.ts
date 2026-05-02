import type { PokemonInstance } from '../types/pokemon'

export type Side = 'player' | 'opponent'
export type Stat = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe'
export type Weather = 'sun' | 'rain' | 'sand' | 'hail' | 'snow'
export type Terrain = 'electric' | 'grassy' | 'misty' | 'psychic'
export type PersistentStatus = 'burn' | 'poison' | 'paralysis' | 'sleep' | 'freeze'
export type VolatileStatus = 'confusion' | 'flinch' | 'infatuation' | 'trap'

export interface BattleRules {
  baseGen: 9
  allowMega: boolean
  allowZMoves: boolean
  allowDynamax: boolean
  allowTera: boolean
}

export interface StatStages {
  atk: number
  def: number
  spa: number
  spd: number
  spe: number
  accuracy: number
  evasion: number
}

export interface TrainerInfo {
  id: string
  name: string
}

export interface ActivePokemon {
  instance: PokemonInstance
  currentHP: number
  status: PersistentStatus | null
  sleepTurns: number
  chosenAction: BattleAction | null
}

export interface BattleSide {
  trainer: TrainerInfo
  active: ActivePokemon
  bench: PokemonInstance[]
  statStages: StatStages
  volatileStatus: VolatileStatus[]
  megaUsed: boolean
}

export interface BattleState {
  turn: number
  rules: BattleRules
  phase: 'choosing' | 'resolving' | 'switching' | 'ended'
  weather: Weather | null
  weatherTurnsLeft: number
  terrain: Terrain | null
  terrainTurnsLeft: number
  sides: [BattleSide, BattleSide]
  log: BattleEvent[]
  winner: Side | null
}

export type BattleAction =
  | { type: 'move'; moveIndex: 0 | 1 | 2 | 3; mega: boolean }
  | { type: 'switch'; benchIndex: number }
  | { type: 'item'; itemId: string; targetSlot: number }
  | { type: 'run' }

export type BattleEvent =
  | { type: 'damage'; side: Side; amount: number; effectiveness: 'immune' | 'not_very' | 'neutral' | 'super' | 'ohko' }
  | { type: 'heal'; side: Side; amount: number }
  | { type: 'faint'; side: Side }
  | { type: 'move_used'; side: Side; moveName: string }
  | { type: 'status_set'; side: Side; status: PersistentStatus }
  | { type: 'stat_change'; side: Side; stat: Stat; stages: number }
  | { type: 'weather_set'; weather: Weather }
  | { type: 'terrain_set'; terrain: Terrain }
  | { type: 'mega_evolve'; side: Side; species: string }
  | { type: 'capture'; success: boolean; shakes: 0 | 1 | 2 | 3 }
  | { type: 'switch_in'; side: Side; species: string }
  | { type: 'message'; text: string }
  | { type: 'battle_end'; winner: Side }
