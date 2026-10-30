import { Route, Routes } from 'react-router-dom';
import { GamePage } from './ui/pages/GamePage';
import { JoinPage } from './ui/pages/JoinPage';
import { PlaceholderPage } from './ui/pages/PlaceholderPage';
import { TeamDashboardPage } from './ui/pages/TeamDashboardPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<JoinPage />} />
      <Route path="/play" element={<TeamDashboardPage />} />
      <Route path="/play/:gameId" element={<GamePage />} />
      <Route
        path="/host"
        element={<PlaceholderPage title="Host Dashboard" subtitle="Ovládanie session (M6)." />}
      />
      <Route
        path="/display/:pin"
        element={<PlaceholderPage title="Big Screen" subtitle="Poradie tímov (M6)." />}
      />
      <Route
        path="*"
        element={<PlaceholderPage title="Stránka neexistuje" subtitle="Skontroluj adresu." />}
      />
    </Routes>
  );
}
