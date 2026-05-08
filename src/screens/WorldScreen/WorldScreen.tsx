import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Badge } from '../../components/Badge/Badge'
import { locations, regions } from '../../data/world'
import { pickEncounter } from '../../core/data/EncounterRepository'
import type { EncounterResult, TimeOfDay } from '../../types/encounters'

export default function WorldScreen() {
  const navigate = useNavigate()
  const region = regions[0]
  const regionLocations = locations.filter((location) => location.regionId === region.id)
  const defaultLocation = regionLocations.find((location) => location.type !== 'city' && location.isUnlocked)
  const [selectedLocationId, setSelectedLocationId] = useState(defaultLocation?.id ?? '')
  const [encounter, setEncounter] = useState<EncounterResult | null>(null)
  const timeOfDay = useMemo<TimeOfDay>(() => {
    const hour = new Date().getHours()
    return hour >= 6 && hour < 18 ? 'day' : 'night'
  }, [])
  const selectedLocation = regionLocations.find((location) => location.id === selectedLocationId)

  const rollEncounter = () => {
    if (!selectedLocationId) {
      return
    }
    const result = pickEncounter(selectedLocationId, timeOfDay, 'grass')
    setEncounter(result)
  }

  const startBattle = () => {
    if (!selectedLocationId) {
      return
    }
    const result = encounter ?? pickEncounter(selectedLocationId, timeOfDay, 'grass')
    setEncounter(result)
    navigate('/battle/wild', {
      state: {
        locationId: selectedLocationId,
        timeOfDay,
        encounter: result
      }
    })
  }

  return (
    <div className="screen-root world-screen">
      <div className="ambient-bg world" />
      <div className="ambient-blobs world">
        <div className="blob blob-primary" />
        <div className="blob blob-accent" />
      </div>

      <header className="world-header">
        <div className="world-header-inner">
          <div>
            <h2 className="world-title">{region.name}</h2>
            <p className="title-subtitle">{region.description}</p>
          </div>
          <div className="world-actions">
            <Button variant="secondary" onClick={startBattle}>
              Battle mock
            </Button>
            <Button variant="secondary" onClick={() => navigate('/')}>Back to title</Button>
          </div>
        </div>
      </header>

      <div className="world-body">
        <div className="world-grid">
          <div className="world-panel">
            <h3 className="panel-title">Region Map</h3>
            <div className="map-card">
              <div className="map-overlay" />
              <div className="map-label">Static Region Map</div>
              <span className="map-pin" />
              <span className="map-pin" />
              <span className="map-pin muted" />
            </div>
          </div>

          <div className="world-panel">
            <h3 className="panel-title">Locations</h3>
            <div className="location-list">
              {regionLocations.map((location) => (
                <Card
                  key={location.id}
                  className={`location-card ${selectedLocationId === location.id ? 'selected' : ''}`}
                  onClick={() => setSelectedLocationId(location.id)}
                >
                  <div className="location-content">
                    <div>
                      <h4>{location.name}</h4>
                      <p>{location.description}</p>
                    </div>
                    <Badge variant={location.isUnlocked ? 'unlocked' : 'locked'}>
                      {location.isUnlocked ? 'Unlocked' : 'Locked'}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
            <Card className="encounter-preview">
              <div className="encounter-header">
                <div>
                  <h4>Encounter Preview</h4>
                  <p className="muted-text">
                    {selectedLocation ? selectedLocation.name : 'Select a location'}
                  </p>
                </div>
                <Button variant="secondary" onClick={rollEncounter} disabled={!selectedLocationId}>
                  Roll
                </Button>
              </div>
              <div className="encounter-body">
                {encounter ? (
                  <>
                    <div className="encounter-row">
                      <span>Pokemon</span>
                      <span>{encounter.speciesId}</span>
                    </div>
                    <div className="encounter-row">
                      <span>Level</span>
                      <span>{encounter.level}</span>
                    </div>
                    <div className="encounter-row">
                      <span>Time</span>
                      <span>{timeOfDay}</span>
                    </div>
                    <div className="encounter-row">
                      <span>Rarity</span>
                      <span>{encounter.isRare ? 'Rare' : 'Common'}</span>
                    </div>
                  </>
                ) : (
                  <p className="muted-text">No encounter rolled yet.</p>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
