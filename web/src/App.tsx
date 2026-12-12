import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/app/AuthProvider';
import { QueryProvider } from '@/app/QueryProvider';
import { ThemeProvider } from '@/app/ThemeProvider';
import { AppShell } from '@/app/AppShell';
import { SmartHomePage } from '@/features/appliances/SmartHomePage';
import { EnergySharePage } from '@/features/energy-share/EnergySharePage';
import { AccountSettingsPage } from '@/features/settings/AccountSettingsPage';

export function App() {
  return (
    <ThemeProvider>
      <QueryProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppShell>
              <Routes>
                <Route path="/" element={<SmartHomePage activeTab="appliances" />} />
                <Route path="/home-flow" element={<SmartHomePage activeTab="home-flow" />} />
                <Route path="/community-share" element={<SmartHomePage activeTab="community" />} />
                <Route path="/share" element={<EnergySharePage />} />
                <Route path="/home-settings" element={<SmartHomePage activeTab="settings" />} />
                <Route path="/settings" element={<AccountSettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AppShell>
          </BrowserRouter>
        </AuthProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
