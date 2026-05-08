import { dataService } from '../data/DataService'

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe'

export type StatTable = Record<StatKey, number>

export interface StatOverrides {
  ivs?: Partial<StatTable>
  evs?: Partial<StatTable>
  nature?: Partial<Record<StatKey, number>>
}

const defaultIVs: StatTable = {
  hp: 31,
  atk: 31,
  def: 31,
  spa: 31,
  spd: 31,
  spe: 31
}

const defaultEVs: StatTable = {
  hp: 0,
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0
}

const neutralNature: Record<StatKey, number> = {
  hp: 1,
  atk: 1,
  def: 1,
  spa: 1,
  spd: 1,
  spe: 1
}

export function calcStats(speciesId: string, level: number, overrides: StatOverrides = {}): StatTable {
  const species = dataService.getSpecies(speciesId)
  const base = species.baseStats
  const ivs = { ...defaultIVs, ...overrides.ivs }
  const evs = { ...defaultEVs, ...overrides.evs }
  const nature = { ...neutralNature, ...overrides.nature }

  return {
    hp: calcHP(base.hp, ivs.hp, evs.hp, level),
    atk: calcStat(base.atk, ivs.atk, evs.atk, level, nature.atk),
    def: calcStat(base.def, ivs.def, evs.def, level, nature.def),
    spa: calcStat(base.spa, ivs.spa, evs.spa, level, nature.spa),
    spd: calcStat(base.spd, ivs.spd, evs.spd, level, nature.spd),
    spe: calcStat(base.spe, ivs.spe, evs.spe, level, nature.spe)
  }
}

export function calcHP(base: number, iv: number, ev: number, level: number): number {
  const term = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100)
  return term + level + 10
}

export function calcStat(base: number, iv: number, ev: number, level: number, nature: number): number {
  const term = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100)
  return Math.floor((term + 5) * nature)
}
