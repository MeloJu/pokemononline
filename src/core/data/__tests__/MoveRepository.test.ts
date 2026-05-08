import { describe, expect, it, vi } from 'vitest'

vi.mock('../DataService', () => ({
  dataService: {
    getLearnset: (id: string) => {
      if (id !== 'bulbasaur') {
        return null
      }
      return {
        learnset: {
          tackle: ['L1'],
          growl: ['L3'],
          leechseed: ['L7']
        }
      }
    }
  }
}))

describe('MoveRepository', () => {
  it('returns a non-empty move list for known species via fallback', async () => {
    const { getActiveMoves } = await import('../MoveRepository')
    const moves = getActiveMoves('bulbasaur', 5)

    expect(moves.length).toBeGreaterThan(0)
  })

  it('uses the local moveset when available', async () => {
    const { getActiveMoves } = await import('../MoveRepository')
    const moves = getActiveMoves('pikachu', 10)

    expect(moves).toContain('thunderwave')
    expect(moves.length).toBe(4)
  })
})
