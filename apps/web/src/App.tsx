import { Route, Routes } from 'react-router-dom';
import { BonusPage } from './ui/pages/BonusPage';
import { ReviewPage } from './ui/pages/ReviewPage';
import { GamePage } from './ui/pages/GamePage';
import { DisplayPage } from './ui/pages/DisplayPage';
import { HistoryPage } from './ui/pages/HistoryPage';
import { HostPage } from './ui/pages/HostPage';
import { JoinPage } from './ui/pages/JoinPage';
import { PlaceholderPage } from './ui/pages/PlaceholderPage';
import { TeamDashboardPage } from './ui/pages/TeamDashboardPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<JoinPage />} />
      <Route path="/play" element={<TeamDashboardPage />} />
      <Route path="/play/bonus" element={<BonusPage />} />
      <Route path="/play/:gameId" element={<GamePage />} />
      <Route path="/play/:gameId/review" element={<ReviewPage />} />
      <Route path="/host" element={<HostPage />} />
      <Route path="/host/history" element={<HistoryPage />} />
      <Route path="/host/history/:sessionId" element={<HistoryPage />} />
      <Route path="/display/:pin" element={<DisplayPage />} />
      <Route
        path="*"
        element={<PlaceholderPage title="Stránka neexistuje" subtitle="Skontroluj adresu." />}
      />
    </Routes>
  );
}
