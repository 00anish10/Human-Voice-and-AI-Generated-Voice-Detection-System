import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SettingsProvider } from './context/SettingsProvider';
import { ToastProvider } from './context/ToastProvider';
import { AnalysesProvider } from './context/AnalysesProvider';
import { Layout } from './components/layout/Layout';
import DashboardPage from './pages/DashboardPage';
import AnalyzePage from './pages/AnalyzePage';
import HistoryPage from './pages/HistoryPage';
import AnalysisDetailPage from './pages/AnalysisDetailPage';
import SettingsPage from './pages/SettingsPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <BrowserRouter>
      <SettingsProvider>
        <ToastProvider>
          <AnalysesProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<DashboardPage />} />
                <Route path="analyze" element={<AnalyzePage />} />
                <Route path="history" element={<HistoryPage />} />
                <Route path="history/:id" element={<AnalysisDetailPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </AnalysesProvider>
        </ToastProvider>
      </SettingsProvider>
    </BrowserRouter>
  );
}
