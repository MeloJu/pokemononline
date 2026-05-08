import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { useMoves } from '../../hooks/useMoves'
import type { EncounterResult, TimeOfDay } from '../../types/encounters'
import { useBattleMock } from '../../hooks/useBattleMock'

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
  const moves = useMoves('pikachu', 10)

  const team = [
    { name: 'Pikachu', hp: 35, maxHp: 35, status: 'Active' },
    { name: 'Charizard', hp: 78, maxHp: 78, status: null },
    { name: 'Blastoise', hp: 79, maxHp: 79, status: null },
    { name: 'Venusaur', hp: 80, maxHp: 80, status: null },
    { name: 'Snorlax', hp: 160, maxHp: 160, status: null },
    { name: 'Dragonite', hp: 91, maxHp: 91, status: null }
  ]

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
                  <span className="battle-level">Lv. {battle.battleState.sides[1].active.instance.level}</span>
                </div>
                <div className="hp-bar">
                  <div className="hp-fill" style={{ width: '100%' }} />
                </div>
                <div className="hp-text">HP: --/--</div>
              </div>
              <div className="battle-sprite" />
            </div>

            <div className="battle-player">
              <div className="battle-sprite" />
              <div className="battle-info">
                <div className="battle-info-row">
                  <span className="battle-name">{battle.playerName}</span>
                  <span className="battle-level">Lv. {battle.battleState.sides[0].active.instance.level}</span>
                </div>
                <div className="hp-bar">
                  <div className="hp-fill" style={{ width: '100%' }} />
                </div>
                <div className="hp-text">HP: --/--</div>
              </div>
            </div>
          </Card>

          <div className="battle-actions-grid">
            <Card className="battle-panel">
              <h3>Attack</h3>
              <div className="move-grid">
                {moves.map((move) => (
                  <button key={move.id} className="move-button">
                    <div className="move-name">{move.name}</div>
                    <div className="move-meta">
                      <span>{move.type}</span>
                      <span>{move.pp}</span>
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="battle-panel">
              <h3>Options</h3>
              <div className="option-list">
                <Button variant="secondary" className="option-button">Switch</Button>
                <Button variant="secondary" className="option-button">Bag</Button>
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
            </div>
          </Card>

          <Card className="battle-panel team-panel">
            <h3>Your Team</h3>
            <div className="team-list">
              {team.map((pokemon) => (
                <div
                  key={pokemon.name}
                  className={`team-item ${pokemon.status === 'Active' ? 'active' : ''}`}
                >
                  <div className="team-row">
                    <span className="team-name">{pokemon.name}</span>
                    {pokemon.status === 'Active' && <span className="team-badge">Active</span>}
                  </div>
                  <div className="hp-bar small">
                    <div
                      className="hp-fill"
                      style={{ width: `${(pokemon.hp / pokemon.maxHp) * 100}%` }}
                    />
                  </div>
                  <div className="hp-text">HP: {pokemon.hp}/{pokemon.maxHp}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
