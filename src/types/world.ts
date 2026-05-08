export type LocationType = 'city' | 'route' | 'dungeon' | 'special'

export interface RegionDefinition {
  id: string
  name: string
  description: string
  order: number
  mapAsset?: string
}

export interface LocationDefinition {
  id: string
  regionId: string
  name: string
  type: LocationType
  description: string
  isUnlocked: boolean
  requires?: string[]
}
