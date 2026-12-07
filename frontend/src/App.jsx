import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import ComingSoon from './pages/ComingSoon.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="live" element={<ComingSoon title="Live scores" />} />
        <Route path="matches" element={<ComingSoon title="Matches" />} />
        <Route path="match/:id" element={<ComingSoon title="Match centre" />} />
        <Route path="teams" element={<ComingSoon title="Teams" />} />
        <Route path="teams/:id" element={<ComingSoon title="Team profile" />} />
        <Route path="players" element={<ComingSoon title="Players" />} />
        <Route path="players/:id" element={<ComingSoon title="Player profile" />} />
        <Route path="news" element={<ComingSoon title="News" />} />
        <Route path="news/:id" element={<ComingSoon title="Article" />} />
        <Route path="streams" element={<ComingSoon title="Streams" />} />
        <Route path="admin" element={<ComingSoon title="Admin console" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
