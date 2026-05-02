import { useNavigate } from 'react-router-dom'

export default function WorldScreen() {
  const navigate = useNavigate()

  return (
    <main>
      <h1>World Screen</h1>
      <p>Placeholder for the region hub.</p>
      <button onClick={() => navigate('/')}>Back to title</button>
    </main>
  )
}
