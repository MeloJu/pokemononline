import { useNavigate } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { Button } from '../../components/Button/Button'
import PokemonSprite from '../../components/PokemonSprite/PokemonSprite'

function Icon({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export default function TitleScreen() {
  const navigate = useNavigate()
  const [showTooltip, setShowTooltip] = useState(false)

  return (
    <div className="screen-root title-screen">
      <div className="ambient-bg" />
      <div className="noise-layer" />
      <div className="ambient-blobs">
        <div className="blob blob-primary" />
        <div className="blob blob-accent" />
        <div className="blob blob-secondary" />
      </div>

      <div className="glass-card title-card">
        <div className="card-highlight" />

        <div className="help-control">
          <button
            className="help-button"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          >
            <Icon>
              <circle cx="12" cy="12" r="9" />
              <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4" />
              <circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none" />
            </Icon>
          </button>
          {showTooltip && <div className="tooltip">Este e um projeto em desenvolvimento.</div>}
        </div>

        <div className="title-header">
          <h1 className="title-text">Pokemon Simulator</h1>
          <p className="title-subtitle">Base scaffold running with HashRouter.</p>
        </div>

        <div className="divider" />

        <div className="sprite-pedestal">
          <div className="sprite-frame">
            <PokemonSprite speciesId="zorua" size={96} className="sprite" />
          </div>
          <div className="sprite-shadow" />
          <div className="sprite-label">
            <div className="sprite-name">Zorua</div>
            <div className="sprite-meta">Gen 9 data</div>
          </div>
        </div>

        <div className="chip-row">
          <div className="chip">
            <span className="chip-dot" />
            <span>Offline-first</span>
          </div>
          <div className="chip">
            <span className="chip-dot" />
            <span>Gen 9 base</span>
          </div>
          <div className="chip">
            <span className="chip-dot" />
            <span>Single-player</span>
          </div>
        </div>

        <div className="divider" />

        <div className="start-group">
          <Button
            className="start-button"
            onClick={() => navigate('/start')}
          >
            <span className="start-icon">
              <Icon>
                <polygon points="9 7 9 17 17 12" fill="currentColor" stroke="none" />
              </Icon>
            </span>
            <span>Start</span>
          </Button>
          <p className="start-caption">Enter world hub</p>
        </div>

        <div className="status-bar">
          <span>v0.0.1</span>
          <span className="status-dot" />
          <span>Assets local</span>
          <span className="status-dot" />
          <span>Gen 9</span>
        </div>
      </div>
    </div>
  )
}
