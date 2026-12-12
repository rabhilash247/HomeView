import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/app/AuthProvider';
import { supabase } from '@/lib/supabase';
import { useProfileQuery } from './useHomeQuery';

export function AccountSettingsPage() {
  const { user, signOut } = useAuth();
  const { data: profile } = useProfileQuery();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [organisation, setOrganisation] = useState(profile?.organisation ?? '');
  const [saved, setSaved] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!supabase || !user) return;
      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: fullName.trim(),
        organisation: organisation.trim(),
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!supabase || !user) return;
      await supabase.from('profiles').delete().eq('id', user.id);
      await signOut();
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    saveMutation.mutate();
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6 lg:p-8 pb-24">
      <h1 className="text-2xl font-semibold text-white tracking-tight mb-6">Settings</h1>

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-medium text-neutral-500 px-3">Access</span>
          <div className="px-3.5 py-2 rounded-xl bg-white/10 text-sm font-medium text-white">
            Account
          </div>
        </div>

        <div className="flex flex-col gap-6 max-w-2xl">
          <Card variant="surface" className="p-6">
            <h2 className="text-base font-semibold text-white">Personal details</h2>
            <p className="text-xs text-neutral-400 mt-0.5 mb-5">Update your personal settings.</p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-xs text-neutral-300">
                Full name
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-neutral-300">
                Email
                <input
                  value={user?.email ?? 'account@homeview.local'}
                  readOnly
                  disabled
                  className="h-10 px-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-sm text-neutral-400 cursor-not-allowed"
                />
                <span className="text-[11px] text-neutral-500">Contact us to change your email.</span>
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-neutral-300">
                Organization
                <input
                  value={organisation}
                  onChange={(e) => setOrganisation(e.target.value)}
                  className="h-10 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                />
              </label>

              <div className="flex items-center justify-between pt-3">
                <span className="text-xs text-neutral-400">
                  {saved ? 'Personal details saved.' : 'Changes will take effect immediately.'}
                </span>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-5 py-2 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </Card>

          <Card variant="surface" className="p-6 border border-rose-500/20">
            <h2 className="text-base font-semibold text-white">Delete account</h2>
            <p className="text-xs text-neutral-400 mt-1 mb-4">
              Permanently delete your account and terminate access to the API — remember to cancel any active subscriptions first.
            </p>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-xs font-semibold text-rose-300 cursor-pointer"
            >
              Delete account
            </button>
          </Card>
        </div>
      </div>

      <Dialog
        open={deleteOpen}
        title="Delete account?"
        subtitle="This removes your profile and signs you out. This action cannot be undone."
        onClose={() => setDeleteOpen(false)}
      >
        <div className="flex items-center justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="px-4 py-2 rounded-xl bg-white/10 text-xs text-neutral-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => deleteMutation.mutate()}
            className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold cursor-pointer"
          >
            Confirm delete
          </button>
        </div>
      </Dialog>
    </div>
  );
}
