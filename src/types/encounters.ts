export type TimeOfDay = 'day' | 'night'
export type EncounterContext = 'grass' | 'water' | 'cave' | 'fishing'

export interface EncounterSlot {
  speciesId: string
  levelMin: number
  levelMax: number
  weight: number
}

export interface EncounterTable {
  [context: string]: EncounterSlot[]
}

export interface EncounterTablesByTime {
  day: EncounterTable
  night: EncounterTable
}

export interface RareEncounterTable {
  chance: number
  grass?: EncounterSlot[]
  water?: EncounterSlot[]
  cave?: EncounterSlot[]
  fishing?: EncounterSlot[]
}

export interface LocationEncounters {
  locationId: string
  tables: EncounterTablesByTime
  rare?: RareEncounterTable
}

export interface EncounterResult {
  speciesId: string
  level: number
  isRare: boolean
  context: EncounterContext
}
