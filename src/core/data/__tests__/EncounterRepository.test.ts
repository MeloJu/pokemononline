import { describe, expect, it } from 'vitest'
import { pickEncounter } from '../EncounterRepository'

function makeRolls(values: number[]) {
  let index = 0
  return () => {
    const value = values[Math.min(index, values.length - 1)]
    index += 1
    return value
  }
}

describe('EncounterRepository', () => {
  it('picks a common encounter when rare roll fails', () => {
    const roll = makeRolls([0.5, 0.1, 0.2])
    const result = pickEncounter('route-1', 'day', 'grass', roll)

    expect(result).not.toBeNull()
    expect(result?.isRare).toBe(false)
    expect(['pidgey', 'rattata', 'caterpie', 'weedle']).toContain(result?.speciesId)
  })

  it('picks a rare encounter when rare roll succeeds', () => {
    const roll = makeRolls([0.05, 0.2, 0.1])
    const result = pickEncounter('route-1', 'day', 'grass', roll)

    expect(result).not.toBeNull()
    expect(result?.isRare).toBe(true)
    expect(['pikachu', 'togepi']).toContain(result?.speciesId)
  })
})
