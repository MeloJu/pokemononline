import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button/Button'
import PokemonSprite from '../../components/PokemonSprite/PokemonSprite'
import { starters } from '../../data/pokemon'
import { dataService } from '../../core/data/DataService'
import { useStarter } from '../../hooks/useStarter'
import { useTeamStore } from '../../store/teamStore'

export default function StarterScreen() {
  const navigate = useNavigate()
  const { saveStarter } = useStarter()
  const { setStarter } = useTeamStore()
  const [selected, setSelected] = useState<string | null>(null)
  const starterGroups = useMemo(() => starters, [])

  const confirmStarter = () => {
    if (!selected) {
      return
    }
    saveStarter(selected)
    setStarter(selected)
    navigate('/game/world')
  }

  return (
    <div className="screen-root starter-screen">
      <div className="ambient-bg" />
      <div className="ambient-blobs">
        <div className="blob blob-primary" />
        <div className="blob blob-accent" />
      </div>

      <div className="starter-container">
        <header className="starter-header">
          <div>
            <h2>Choose your starter</h2>
            <p className="muted-text">Pick one from any generation to begin.</p>
          </div>
          <Button variant="secondary" onClick={() => navigate('/')}>
            Back
          </Button>
        </header>

        <div className="starter-groups">
          {starterGroups.map((group) => (
            <section key={group.gen} className="starter-group">
              <h3>{group.label}</h3>
              <div className="starter-grid">
                {group.starters.map((starterId) => {
                  const species = dataService.getSpecies(starterId)
                  return (
                    <button
                      key={starterId}
                      className={`starter-card ${selected === starterId ? 'selected' : ''}`}
                      onClick={() => setSelected(starterId)}
                    >
                      <PokemonSprite speciesId={starterId} size={72} />
                      <div className="starter-name">{species.name}</div>
                      <div className="starter-types">
                        {species.types.map((type) => (
                          <span key={type} className="type-chip">
                            {type}
                          </span>
                        ))}
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="starter-actions">
          <Button className="start-button" onClick={confirmStarter} disabled={!selected}>
            Confirm starter
          </Button>
        </div>
      </div>
    </div>
  )
}
