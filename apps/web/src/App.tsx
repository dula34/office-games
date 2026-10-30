import { Route, Routes } from 'react-router-dom';
import { PlaceholderPage } from './ui/pages/PlaceholderPage';

export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={<PlaceholderPage title="Pripoj sa do hry" subtitle="Join obrazovka (M5)." />}
      />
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
