import { Navigate, Route, Routes } from 'react-router-dom'
import TitleScreen from './screens/TitleScreen/TitleScreen'
import WorldScreen from './screens/WorldScreen/WorldScreen'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<TitleScreen />} />
      <Route path="/game/world" element={<WorldScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
