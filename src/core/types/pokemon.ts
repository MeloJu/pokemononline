export interface MoveSlot {
  moveId: string
  ppCurrent: number
  ppMax: number
}

export interface PokemonInstance {
  uuid: string
  speciesId: string
  level: number
  moves: MoveSlot[]
  heldItem?: string
  isShiny: boolean
  happiness: number
  mood: 'irritated' | 'sad' | 'neutral' | 'happy' | 'very_happy'
}
