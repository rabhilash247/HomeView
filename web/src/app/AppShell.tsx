import { useState, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { useAuth } from './AuthProvider';
import { AuthModal } from '@/features/auth/AuthModal';
import { LivingOrb } from '@/features/assistant/LivingOrb';
import { ChatPanel } from '@/features/assistant/ChatPanel';
import { useHomeQuery, useProfileQuery } from '@/features/settings/useHomeQuery';

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const { user, configured, loading } = useAuth();
  const { data: profile } = useProfileQuery();
  const { data: home } = useHomeQuery();

  const displayName = profile?.full_name || home?.resident_name || '';

  return (
    <div className="min-h-screen bg-[#121314] text-neutral-100 flex">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        displayName={displayName}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <main
        className={`flex-1 min-w-0 transition-all duration-200 ${
          collapsed ? 'ml-0' : 'ml-[240px]'
        }`}
      >
        {children}
      </main>

      {!chatOpen && <LivingOrb onClick={() => setChatOpen(true)} />}
      <ChatPanel
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        context={{
          grid_zone: home?.grid_zone,
          location_label: home ? `${home.area}, ${home.city}` : undefined,
        }}
      />

      <AuthModal
        open={authModalOpen || (configured && !loading && !user)}
        onClose={user || !configured ? () => setAuthModalOpen(false) : undefined}
      />
    </div>
  );
}
