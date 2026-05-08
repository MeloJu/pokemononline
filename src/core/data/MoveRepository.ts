import movesets from '../../data/pokemon/movesets.json'
import { dataService } from './DataService'

export interface LevelUpMoveEntry {
  level: number
  moves: string[]
}

export type MovesetTable = Record<string, LevelUpMoveEntry[]>

const table = movesets as MovesetTable

export function getLevelUpMoves(speciesId: string, level: number): string[] {
  const entries = table[speciesId] ?? buildEntriesFromLearnset(speciesId)
  const learned: string[] = []

  for (const entry of entries) {
    if (entry.level > level) {
      continue
    }
    for (const moveId of entry.moves) {
      if (!learned.includes(moveId)) {
        learned.push(moveId)
      }
    }
  }

  return learned
}

function buildEntriesFromLearnset(speciesId: string): LevelUpMoveEntry[] {
  const learnset = dataService.getLearnset(speciesId)
  const raw = learnset?.learnset as Record<string, string[]> | undefined

  if (!raw) {
    return []
  }

  const levelMap = new Map<number, Set<string>>()

  for (const [moveId, sources] of Object.entries(raw)) {
    for (const source of sources) {
      const match = source.match(/L(\d+)/)
      if (!match) {
        continue
      }
      const moveLevel = Number(match[1])
      if (!Number.isFinite(moveLevel)) {
        continue
      }
      if (!levelMap.has(moveLevel)) {
        levelMap.set(moveLevel, new Set())
      }
      levelMap.get(moveLevel)!.add(moveId)
    }
  }

  return Array.from(levelMap.entries())
    .sort(([levelA], [levelB]) => levelA - levelB)
    .map(([entryLevel, moves]) => ({
      level: entryLevel,
      moves: Array.from(moves)
    }))
}

export function getActiveMoves(speciesId: string, level: number, limit = 4): string[] {
  const learned = getLevelUpMoves(speciesId, level)
  if (learned.length > 0) {
    return learned.slice(-limit)
  }

  const fallback = ['tackle', 'growl', 'scratch', 'leer']
  return fallback.filter((moveId) => Boolean(dataService.getMove(moveId))).slice(0, limit)
}
