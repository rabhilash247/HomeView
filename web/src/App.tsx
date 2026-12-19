import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/app/AuthProvider';
import { QueryProvider } from '@/app/QueryProvider';
import { ThemeProvider } from '@/app/ThemeProvider';
import { LanguageProvider } from '@/lib/i18n';
import { AppShell } from '@/app/AppShell';
import { SmartHomePage } from '@/features/appliances/SmartHomePage';
import { EnergySharePage } from '@/features/energy-share/EnergySharePage';
import { WalletPage } from '@/features/wallet/WalletPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <QueryProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppShell>
              <Routes>
                <Route path="/" element={<SmartHomePage activeTab="appliances" />} />
                <Route path="/home-flow" element={<SmartHomePage activeTab="home-flow" />} />
                <Route path="/share" element={<EnergySharePage />} />
                <Route path="/wallet" element={<WalletPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/settings/:section" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AppShell>
          </BrowserRouter>
        </AuthProvider>
        </QueryProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
