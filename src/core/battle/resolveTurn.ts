import type { BattleAction, BattleEvent, BattleSide, BattleState, Side } from './types'
import { calcDamage, getEffectivenessLabel, getTypeEffectiveness } from './damage'
import { dataService } from '../data/DataService'
import { getMoodEffect } from '../pokemon/mood'

function cloneSide(side: BattleSide): BattleSide {
  return {
    ...side,
    active: {
      ...side.active,
      instance: {
        ...side.active.instance,
        moves: side.active.instance.moves.map((move) => ({ ...move }))
      }
    },
    bench: side.bench.map((pokemon) => ({ ...pokemon, moves: pokemon.moves.map((move) => ({ ...move })) })),
    statStages: { ...side.statStages },
    volatileStatus: [...side.volatileStatus]
  }
}

function cloneBattleState(state: BattleState): BattleState {
  return {
    ...state,
    sides: [cloneSide(state.sides[0]), cloneSide(state.sides[1])],
    log: [...state.log]
  }
}

export function resolveTurn(
  state: BattleState,
  playerAction: BattleAction,
  opponentAction: BattleAction
): { newState: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = []
  const nextState = cloneBattleState(state)

  nextState.turn += 1
  nextState.phase = 'resolving'

  nextState.sides[0].active.chosenAction = playerAction
  nextState.sides[1].active.chosenAction = opponentAction

  const ordered = orderActions(playerAction, opponentAction, nextState)

  for (const entry of ordered) {
    if (entry.action.type === 'move') {
      const moveEvents = resolveMoveAction(nextState, entry.side, entry.action.moveIndex)
      events.push(...moveEvents)
      continue
    }

    events.push({
      type: 'message',
      text: `${entry.side} action (${entry.action.type}) resolved.`
    })
  }

  nextState.phase = 'choosing'

  nextState.log.push(...events)

  return { newState: nextState, events }
}

function resolveMoveAction(state: BattleState, side: Side, moveIndex: number): BattleEvent[] {
  const events: BattleEvent[] = []
  const attackerIndex = side === 'player' ? 0 : 1
  const defenderIndex = side === 'player' ? 1 : 0
  const attacker = state.sides[attackerIndex].active
  const defender = state.sides[defenderIndex].active
  const moveSlot = attacker.instance.moves[moveIndex]

  if (!moveSlot) {
    events.push({ type: 'message', text: 'No move available.' })
    return events
  }

  if (moveSlot.ppCurrent <= 0) {
    events.push({ type: 'message', text: 'No PP left for that move.' })
    return events
  }

  moveSlot.ppCurrent = Math.max(0, moveSlot.ppCurrent - 1)
  const moveName = dataService.getMove(moveSlot.moveId)?.name ?? moveSlot.moveId
  events.push({ type: 'move_used', side, moveName })

  const move = dataService.getMove(moveSlot.moveId)
  const attackerMood = getMoodEffect(attacker.instance.mood)
  const defenderMood = getMoodEffect(defender.instance.mood)
  const accuracy = move?.accuracy === true ? 1 : (move?.accuracy ?? 100) / 100
  const accuracyRoll = Math.random()
  const adjustedAccuracy = accuracy * attackerMood.accuracyModifier / defenderMood.evasionModifier

  if (accuracyRoll > adjustedAccuracy) {
    events.push({ type: 'message', text: 'The move missed.' })
    return events
  }

  const critChance = 0.0625 + (attackerMood.critModifier > 1 ? 0.03 : 0)
  const isCrit = Math.random() < critChance

  const effectiveness = getTypeEffectiveness(defender.instance, move?.type ?? '')
  const damage = Math.floor(calcDamage(attacker.instance, defender.instance, moveSlot.moveId) * (isCrit ? 1.5 : 1))
  if (damage <= 0) {
    events.push({ type: 'message', text: 'The move had no effect.' })
    return events
  }

  defender.currentHP = Math.max(0, defender.currentHP - damage)
  events.push({ type: 'damage', side: defenderIndex === 0 ? 'player' : 'opponent', amount: damage, effectiveness: getEffectivenessLabel(effectiveness) })
  if (effectiveness >= 2) {
    events.push({ type: 'message', text: 'It was super effective!' })
  } else if (effectiveness > 0 && effectiveness < 1) {
    events.push({ type: 'message', text: 'It was not very effective.' })
  }
  if (isCrit) {
    events.push({ type: 'message', text: 'A critical hit!' })
  }

  if (defender.currentHP === 0) {
    events.push({ type: 'faint', side: defenderIndex === 0 ? 'player' : 'opponent' })
  }

  return events
}

interface OrderedAction {
  side: Side
  action: BattleAction
}

function orderActions(
  playerAction: BattleAction,
  opponentAction: BattleAction,
  state: BattleState
): OrderedAction[] {
  const entries: OrderedAction[] = [
    { side: 'player', action: playerAction },
    { side: 'opponent', action: opponentAction }
  ]

  return entries.sort((a, b) => {
    const priorityA = getActionPriority(a.action)
    const priorityB = getActionPriority(b.action)

    if (priorityA !== priorityB) return priorityB - priorityA

    const speedA = getSideSpeed(a.side, state)
    const speedB = getSideSpeed(b.side, state)

    if (speedA !== speedB) return speedB - speedA

    return Math.random() < 0.5 ? -1 : 1
  })
}

function getActionPriority(action: BattleAction): number {
  switch (action.type) {
    case 'run':
      return 2
    case 'switch':
      return 1
    case 'item':
      return 1
    case 'move':
      return 0
    default:
      return 0
  }
}

function getSideSpeed(side: Side, state: BattleState): number {
  const index = side === 'player' ? 0 : 1
  const active = state.sides[index].active

  // Placeholder: replace with real speed calculation when stats are wired in.
  return active.instance.level
}
