import { useMemo } from 'react'
import { dataService } from '../core/data/DataService'
import { getActiveMoves } from '../core/data/MoveRepository'

export interface MoveSummary {
  id: string
  name: string
  type: string
  pp: string
}

export function useMoves(speciesId: string, level: number): MoveSummary[] {
  return useMemo(() => {
    const moveIds = getActiveMoves(speciesId, level)
    return moveIds.map((moveId) => {
      const move = dataService.getMove(moveId)
      const pp = move.pp ?? 0
      return {
        id: moveId,
        name: move.name,
        type: move.type,
        pp: `${pp}/${pp}`
      }
    })
  }, [speciesId, level])
}
