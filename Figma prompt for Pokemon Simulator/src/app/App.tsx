import { HashRouter, Routes, Route } from 'react-router';
import { TitleScreen } from './screens/TitleScreen';
import { WorldScreen } from './screens/WorldScreen';
import { BattleScreen } from './screens/BattleScreen';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<TitleScreen />} />
        <Route path="/world" element={<WorldScreen />} />
        <Route path="/battle" element={<BattleScreen />} />
      </Routes>
    </HashRouter>
  );
}