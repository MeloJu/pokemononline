import { encounters } from '../../data/encounters'
import type {
  EncounterContext,
  EncounterResult,
  EncounterSlot,
  LocationEncounters,
  TimeOfDay
} from '../../types/encounters'

export function getLocationEncounters(locationId: string): LocationEncounters | undefined {
  return encounters.find((entry) => entry.locationId === locationId)
}

export function pickEncounter(
  locationId: string,
  timeOfDay: TimeOfDay,
  context: EncounterContext,
  roll: () => number = Math.random
): EncounterResult | null {
  const data = getLocationEncounters(locationId)
  if (!data) {
    return null
  }

  const rareTable = data.rare?.[context]
  const isRare = Boolean(rareTable && roll() < (data.rare?.chance ?? 0))
  const table = isRare ? rareTable ?? [] : data.tables[timeOfDay][context] ?? []

  if (table.length === 0) {
    return null
  }

  const chosen = pickWeighted(table, roll)
  const level = rollLevel(chosen, roll)

  return {
    speciesId: chosen.speciesId,
    level,
    isRare,
    context
  }
}

function pickWeighted(slots: EncounterSlot[], roll: () => number): EncounterSlot {
  const total = slots.reduce((sum, slot) => sum + slot.weight, 0)
  const target = roll() * total
  let acc = 0

  for (const slot of slots) {
    acc += slot.weight
    if (target <= acc) {
      return slot
    }
  }

  return slots[slots.length - 1]
}

function rollLevel(slot: EncounterSlot, roll: () => number): number {
  if (slot.levelMin === slot.levelMax) {
    return slot.levelMin
  }
  const range = slot.levelMax - slot.levelMin + 1
  return slot.levelMin + Math.floor(roll() * range)
}
