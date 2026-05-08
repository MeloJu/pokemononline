import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { useMoves } from '../../hooks/useMoves'
import type { EncounterResult, TimeOfDay } from '../../types/encounters'
import { useBattleMock } from '../../hooks/useBattleMock'
import { resolveTurn } from '../../core/battle/resolveTurn'
import { calcStats } from '../../core/pokemon/stats'
import type { BattleState, BattleAction } from '../../core/battle/types'
import { dataService } from '../../core/data/DataService'
import { applyInteraction, getDayStamp } from '../../core/pokemon/interactions'
import { useTeamStore } from '../../store/teamStore'
import PokemonSprite from '../../components/PokemonSprite/PokemonSprite'
import { calculateCapture } from '../../core/pokemon/capture'
import { getPokeball } from '../../core/data/ItemRepository'

export default function BattleScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const battleState = location.state as
    | { locationId: string; timeOfDay: TimeOfDay; encounter: EncounterResult | null }
    | undefined
  const battle = useBattleMock({
    encounter: battleState?.encounter ?? null,
    locationId: battleState?.locationId ?? null,
    timeOfDay: battleState?.timeOfDay ?? null
  })
  const [state, setState] = useState<BattleState>(battle.battleState)

  useEffect(() => {
    setState(battle.battleState)
  }, [battle.battleState])

  const playerActive = state.sides[0].active
  const opponentActive = state.sides[1].active
  const moves = useMoves(playerActive.instance.speciesId, playerActive.instance.level)
  const moveSlots = playerActive.instance.moves
  const { interactionDayById, updatePokemon } = useTeamStore()
  const [interactionLog, setInteractionLog] = useState<string[]>([])
  const playerMaxHp = useMemo(() => calcStats(playerActive.instance.speciesId, playerActive.instance.level).hp, [playerActive.instance])
  const opponentMaxHp = useMemo(() => calcStats(opponentActive.instance.speciesId, opponentActive.instance.level).hp, [opponentActive.instance])

  const handleMove = (index: number) => {
    const moveIndex = Math.min(Math.max(index, 0), 3) as 0 | 1 | 2 | 3
    const playerAction: BattleAction = { type: 'move', moveIndex, mega: false }
    const opponentAction: BattleAction = { type: 'move', moveIndex: 0, mega: false }
    const result = resolveTurn(state, playerAction, opponentAction)
    setState(result.newState)
  }

  const handleInteraction = (interaction: 'talk' | 'feed' | 'play' | 'groom') => {
    const lastDay = interactionDayById[playerActive.instance.uuid] ?? null
    const result = applyInteraction(playerActive.instance, interaction, { lastInteractionDay: lastDay })
    const dayStamp = result.updated === playerActive.instance ? lastDay : getDayStamp()
    updatePokemon(result.updated, dayStamp)
    setInteractionLog((prev) => [...prev.slice(-6), result.message])
  }

  const handleThrowBall = (ballId: string) => {
    const ball = getPokeball(ballId)
    if (!ball) {
      return
    }
    const result = calculateCapture(
      opponentActive.instance,
      opponentActive.currentHP,
      opponentMaxHp,
      ball.modifier,
      1
    )
    const successText = result.success ? 'Capture success!' : `Capture failed (${result.shakes} shakes).`
    setInteractionLog((prev) => [...prev.slice(-6), successText])
  }

  const team = state.sides[0].bench.length > 0
    ? [state.sides[0].active, ...state.sides[0].bench]
    : [state.sides[0].active]

  return (
    <div className="screen-root battle-screen">
      <header className="battle-header">
        <div className="battle-header-left">
          <button className="icon-button" onClick={() => navigate('/game/world')}>
            <span className="arrow-left" />
          </button>
          <h2 className="battle-title">Battle</h2>
        </div>
        <span className="battle-turn">Turn 1</span>
      </header>

      <div className="battle-body">
        <div className="battle-left">
          <Card className="battle-field-card">
            <div className="battle-field-overlay" />

            <div className="battle-opponent">
              <div className="battle-info">
                <div className="battle-info-row">
                  <span className="battle-name">{battle.opponentName}</span>
                  <span className="battle-level">Lv. {opponentActive.instance.level}</span>
                </div>
                <div className="hp-bar">
                  <div className="hp-fill" style={{ width: `${(opponentActive.currentHP / opponentMaxHp) * 100}%` }} />
                </div>
                <div className="hp-text">HP: {opponentActive.currentHP}/{opponentMaxHp}</div>
              </div>
              <div className="battle-sprite">
                <PokemonSprite
                  speciesId={opponentActive.instance.speciesId}
                  size={120}
                />
              </div>
            </div>

            <div className="battle-player">
              <div className="battle-sprite">
                <PokemonSprite
                  speciesId={playerActive.instance.speciesId}
                  size={140}
                  back
                />
              </div>
              <div className="battle-info">
                <div className="battle-info-row">
                  <span className="battle-name">{battle.playerName}</span>
                  <span className="battle-level">Lv. {playerActive.instance.level}</span>
                </div>
                <div className="hp-bar">
                  <div className="hp-fill" style={{ width: `${(playerActive.currentHP / playerMaxHp) * 100}%` }} />
                </div>
                <div className="hp-text">HP: {playerActive.currentHP}/{playerMaxHp}</div>
              </div>
            </div>
          </Card>

          <div className="battle-actions-grid">
            <Card className="battle-panel">
              <h3>Attack</h3>
              <div className="move-grid">
                {moves.map((move, index) => {
                  const slot = moveSlots[index]
                  const ppText = slot ? `${slot.ppCurrent}/${slot.ppMax}` : '--'
                  const isDisabled = !slot || slot.ppCurrent <= 0
                  return (
                    <button
                      key={move.id}
                      className="move-button"
                      onClick={() => handleMove(index)}
                      disabled={isDisabled}
                    >
                    <div className="move-name">{move.name}</div>
                    <div className="move-meta">
                      <span>{move.type}</span>
                      <span>{ppText}</span>
                    </div>
                  </button>
                  )
                })}
              </div>
            </Card>

            <Card className="battle-panel">
              <h3>Options</h3>
              <div className="option-list">
                <Button variant="secondary" className="option-button">Switch</Button>
                <Button variant="secondary" className="option-button" onClick={() => handleThrowBall('pokeball')}>
                  Throw Ball
                </Button>
                <Button variant="secondary" className="option-button">Run</Button>
              </div>
            </Card>
          </div>
        </div>

        <div className="battle-right">
          <Card className="battle-panel">
            <h3>Battle Info</h3>
            <div className="info-list">
              <div className="info-row"><span>Format:</span><span>Single Battle</span></div>
              <div className="info-row"><span>Turn:</span><span>1</span></div>
              <div className="info-row"><span>Weather:</span><span>Clear</span></div>
              <div className="info-row"><span>Location:</span><span>{battle.locationId ?? 'Unknown'}</span></div>
              <div className="info-row"><span>Time:</span><span>{battle.timeOfDay ?? 'Unknown'}</span></div>
              <div className="info-row">
                <span>Encounter:</span>
                <span>{battleState?.encounter?.speciesId ?? 'Unknown'}</span>
              </div>
              <div className="info-row">
                <span>Level:</span>
                <span>{battleState?.encounter?.level ?? '--'}</span>
              </div>
              <div className="info-row">
                <span>Rarity:</span>
                <span>{battleState?.encounter?.isRare ? 'Rare' : 'Common'}</span>
              </div>
              <div className="info-row">
                <span>Mood:</span>
                <span className="mood-pill">{playerActive.instance.mood.replace('_', ' ')}</span>
              </div>
              <div className="info-row">
                <span>Happiness:</span>
                <span>{playerActive.instance.happiness}</span>
              </div>
            </div>
          </Card>

          <Card className="battle-panel">
            <h3>Interactions</h3>
            <div className="interaction-grid">
              <Button variant="secondary" className="option-button" onClick={() => handleInteraction('talk')}>Talk</Button>
              <Button variant="secondary" className="option-button" onClick={() => handleInteraction('feed')}>Feed</Button>
              <Button variant="secondary" className="option-button" onClick={() => handleInteraction('play')}>Play</Button>
              <Button variant="secondary" className="option-button" onClick={() => handleInteraction('groom')}>Groom</Button>
            </div>
          </Card>

          <Card className="battle-panel">
            <h3>Battle Log</h3>
            <div className="battle-log">
              {state.log.length === 0 ? (
                <p className="muted-text">No events yet.</p>
              ) : (
                state.log.slice(-8).map((event, index) => (
                  <div key={`${event.type}-${index}`} className="log-row">
                    {event.type === 'move_used' && `Move used: ${event.moveName}`}
                    {event.type === 'damage' && `Damage: ${event.amount}`}
                    {event.type === 'faint' && `Fainted: ${event.side}`}
                    {event.type === 'message' && event.text}
                  </div>
                ))
              )}
              {interactionLog.map((entry, index) => (
                <div key={`interaction-${index}`} className="log-row">
                  {entry}
                </div>
              ))}
            </div>
          </Card>

          <Card className="battle-panel team-panel">
            <h3>Your Team</h3>
            <div className="team-list">
              {team.map((pokemon) => (
                <div
                  key={pokemon.instance.uuid}
                  className={`team-item ${pokemon === state.sides[0].active ? 'active' : ''}`}
                >
                  <div className="team-row">
                    <span className="team-name">
                      {dataService.getSpecies(pokemon.instance.speciesId).name}
                    </span>
                    {pokemon === state.sides[0].active && <span className="team-badge">Active</span>}
                  </div>
                  <div className="hp-bar small">
                    <div
                      className="hp-fill"
                      style={{ width: `${(pokemon.currentHP / calcStats(pokemon.instance.speciesId, pokemon.instance.level).hp) * 100}%` }}
                    />
                  </div>
                  <div className="hp-text">
                    HP: {pokemon.currentHP}/{calcStats(pokemon.instance.speciesId, pokemon.instance.level).hp}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
