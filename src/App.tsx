import { Authenticator } from '@aws-amplify/ui-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProviders } from './app/providers';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { SaintsPage } from './features/saints/pages/SaintsPage';
import { SaintDetailPage } from './features/saints/pages/SaintDetailPage';
import { TagsPage } from './features/tags/pages/TagsPage';
import { MeetingTypesPage } from './features/meeting-types/pages/MeetingTypesPage';
import { MeetingsPage } from './features/meetings/pages/MeetingsPage';
import { MeetingDetailPage } from './features/meetings/pages/MeetingDetailPage';
import { CheckInPage } from './features/attendance/pages/CheckInPage';
import { ReportsPage } from './features/reports/pages/ReportsPage';

export default function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <AppProviders>
          <BrowserRouter>
            <AppShell user={user} onSignOut={() => void signOut?.()}>
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/saints" element={<SaintsPage />} />
                <Route path="/saints/:id" element={<SaintDetailPage />} />
                <Route path="/tags" element={<TagsPage />} />
                <Route path="/meeting-types" element={<MeetingTypesPage />} />
                <Route path="/meetings" element={<MeetingsPage />} />
                <Route path="/meetings/:id" element={<MeetingDetailPage />} />
                <Route path="/meetings/:id/check-in" element={<CheckInPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </AppShell>
          </BrowserRouter>
        </AppProviders>
      )}
    </Authenticator>
  );
}
