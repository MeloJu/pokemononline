import type { LocationDefinition, RegionDefinition } from '../../types/world'
import regionsData from './regions.json'
import locationsData from './locations.json'

export const regions = regionsData as RegionDefinition[]
export const locations = locationsData as LocationDefinition[]
