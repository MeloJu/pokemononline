import { useNavigate } from 'react-router-dom'
import { spriteCache } from '../../core/assets/SpriteCache'

export default function TitleScreen() {
  const navigate = useNavigate()
  const zoruaUrl = spriteCache.getSpriteUrl('zorua')

  return (
    <main>
      <h1>Pokemon Simulator</h1>
      <p>Base scaffold running with HashRouter.</p>
      <img src={zoruaUrl} alt="Zorua" width={96} height={96} loading="lazy" />
      <button onClick={() => navigate('/game/world')}>Start</button>
    </main>
  )
}
