import { useNavigate } from 'react-router-dom'

export default function TitleScreen() {
  const navigate = useNavigate()

  return (
    <main>
      <h1>Pokemon Simulator</h1>
      <p>Base scaffold running with HashRouter.</p>
      <button onClick={() => navigate('/game/world')}>Start</button>
    </main>
  )
}
