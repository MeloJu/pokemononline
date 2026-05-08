import { Navigate, Route, Routes } from 'react-router-dom'
import TitleScreen from './screens/TitleScreen/TitleScreen'
import WorldScreen from './screens/WorldScreen/WorldScreen'
import BattleScreen from './screens/BattleScreen/BattleScreen'
import StarterScreen from './screens/StarterScreen/StarterScreen'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<TitleScreen />} />
      <Route path="/start" element={<StarterScreen />} />
      <Route path="/game/world" element={<WorldScreen />} />
      <Route path="/battle/wild" element={<BattleScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
