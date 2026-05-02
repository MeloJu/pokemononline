import type { BattleAction, BattleEvent, BattleSide, BattleState, Side } from './types'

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
    events.push({
      type: 'message',
      text: `${entry.side} action (${entry.action.type}) resolved.`
    })
  }

  nextState.phase = 'choosing'

  nextState.log.push(...events)

  return { newState: nextState, events }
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
