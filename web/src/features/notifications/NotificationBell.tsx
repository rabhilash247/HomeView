import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Bell, Check, CheckCheck, Clock, ShieldAlert, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

type ShareRequestRow = Database['public']['Tables']['share_requests']['Row'];

interface FaultNotification {
  id: string;
  title: string;
  time: string;
  detail: string;
}

const LOCAL_PREVIEW_REQUEST: ShareRequestRow = {
  id: 'local-notif-rehan',
  requester_home_id: null,
  target_home_id: 'local-home',
  counterparty_user_id: null,
  counterparty_label: 'Rehan (House 2)',
  direction: 'incoming',
  kw: 1.0,
  duration_min: 60,
  start_at: new Date().toISOString(),
  price_per_kwh: 2.9,
  note: '',
  status: 'pending',
  delivered_kwh: 0,
  paid_rs: 0,
  saved_rs: 4.1,
  auto_accepted: false,
  created_at: new Date().toISOString(),
};

const LOCAL_PREVIEW_FAULT: FaultNotification = {
  id: 'local-fault-1',
  title: 'Solar Fault Alert: Animal chews main cable',
  time: '02:30 PM',
  detail: 'CRITICAL: Estimated loss 8.1 kWh. Tap to inspect.',
};

interface NotificationBellProps {
  homeId: string | undefined;
  activeFaultLabel?: string | null;
  onClearFault?: () => void;
  onOpenHomeFlow?: () => void;
}

export function NotificationBell({
  homeId,
  activeFaultLabel,
  onClearFault,
  onOpenHomeFlow,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'faults' | 'requests'>('all');
  const [localRequests, setLocalRequests] = useState<ShareRequestRow[]>([LOCAL_PREVIEW_REQUEST]);
  const [localFault, setLocalFault] = useState<FaultNotification | null>(LOCAL_PREVIEW_FAULT);
  const [allRead, setAllRead] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Close popover on click outside or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    const client = supabase;
    if (!client || !homeId) return;
    const channel = client
      .channel(`share-requests-${homeId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'share_requests', filter: `target_home_id=eq.${homeId}` },
        () => queryClient.invalidateQueries({ queryKey: ['incoming-requests', homeId] })
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [homeId, queryClient]);

  const requestsQuery = useQuery<ShareRequestRow[]>({
    queryKey: ['incoming-requests', homeId],
    enabled: Boolean(supabase && homeId),
    queryFn: async () => {
      if (!supabase || !homeId) return [];
      const { data, error } = await supabase
        .from('share_requests')
        .select('*')
        .eq('target_home_id', homeId)
        .eq('direction', 'incoming')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const respondMutation = useMutation({
    mutationFn: async (params: {
      id: string;
      status: 'accepted' | 'cancelled';
      label?: string;
      kw?: number;
    }) => {
      if (!isSupabaseConfigured || !supabase) {
        setLocalRequests((prev) => prev.filter((r) => r.id !== params.id));
        return;
      }
      const { error } = await supabase
        .from('share_requests')
        .update({ status: params.status })
        .eq('id', params.id);
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      if (vars.status === 'accepted' && vars.label) {
        setActionFeedback(`Sharing ${(vars.kw ?? 1).toFixed(1)} kW with ${vars.label}`);
        window.setTimeout(() => setActionFeedback(null), 3500);
      }
    },
    onSettled: () => {
      if (!isSupabaseConfigured || !homeId) return;
      queryClient.invalidateQueries({ queryKey: ['incoming-requests', homeId] });
      queryClient.invalidateQueries({ queryKey: ['share-requests', homeId] });
    },
  });

  const visibleRequests = (isSupabaseConfigured ? (requestsQuery.data ?? []) : localRequests).slice(0, 1);
  const activeFault: FaultNotification | null = activeFaultLabel
    ? {
        id: 'live-fault',
        title: `Solar Fault Alert: ${activeFaultLabel}`,
        time: 'Now',
        detail: 'CRITICAL: Estimated output drop detected. Tap to inspect.',
      }
    : !isSupabaseConfigured
      ? localFault
      : null;

  // Reset unread state whenever a new fault is triggered
  useEffect(() => {
    if (activeFaultLabel) {
      setAllRead(false);
    }
  }, [activeFaultLabel]);

  const visibleFaults = activeFault ? [activeFault] : [];
  const unreadCount = allRead ? 0 : visibleRequests.length + visibleFaults.length;
  const showFaults = filterTab === 'all' || filterTab === 'faults';
  const showRequests = filterTab === 'all' || filterTab === 'requests';
  const totalVisible =
    (showFaults ? visibleFaults.length : 0) + (showRequests ? visibleRequests.length : 0);

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="HomeView Notifications"
        className="w-[46px] h-[46px] rounded-2xl border flex items-center justify-center transition-all cursor-pointer glass-panel bg-white/[0.04] border-white/[0.08] text-neutral-300 hover:text-white hover:border-white/20 hover:bg-white/[0.08] shadow-md"
      >
        <Bell className="size-[19px]" strokeWidth={1.85} />
      </button>

      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -right-1.5 inline-flex min-w-[20px] h-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-none tabular-nums shadow-md ring-2 bg-white text-black ring-[#121314]"
        >
          {unreadCount}
        </span>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="HomeView Notifications"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            style={{
              background:
                'linear-gradient(155deg, rgba(255,255,255,0.11) 0%, rgba(22,24,29,0.78) 45%, rgba(14,16,20,0.88) 100%)',
              backdropFilter: 'blur(26px) saturate(165%)',
              WebkitBackdropFilter: 'blur(26px) saturate(165%)',
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -10px 24px rgba(0,0,0,0.28), 0 24px 64px rgba(0,0,0,0.72)',
            }}
            className="absolute right-0 top-[54px] z-50 w-[352px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/15 overflow-hidden text-neutral-100"
          >
            {/* Header */}
            <div className="px-4 pt-3.5 pb-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-[14px] font-semibold tracking-tight text-white">Notifications</h3>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-white/10 text-neutral-200">
                    {unreadCount}
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => setAllRead(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-400 hover:text-white transition-colors cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="px-3 py-2 border-b border-white/[0.06] bg-white/[0.015] flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'All', count: visibleFaults.length + visibleRequests.length },
                  { id: 'faults', label: 'Faults', count: visibleFaults.length },
                  { id: 'requests', label: 'Energy Share', count: visibleRequests.length },
                ] as const
              ).map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`px-2.5 py-1 rounded-xl text-[11.5px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-white/12 text-white border border-white/10'
                        : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span className="text-[10px] opacity-75 tabular-nums">{tab.count}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {actionFeedback && (
              <div className="px-4 py-2 border-b bg-emerald-500/15 border-emerald-500/25 text-emerald-300 text-[11.5px] font-medium">
                {actionFeedback}
              </div>
            )}

            {/* Notification List */}
            <div className="max-h-[360px] overflow-y-auto custom-scrollbar divide-y divide-white/[0.06]">
              {totalVisible === 0 ? (
                <div className="px-5 py-9 text-center flex flex-col items-center gap-2">
                  <div className="size-10 rounded-2xl border bg-white/[0.04] border-white/10 text-neutral-400 flex items-center justify-center">
                    <Bell className="size-4" />
                  </div>
                  <p className="text-[13px] font-medium text-neutral-200">All caught up</p>
                  <p className="text-[11.5px] max-w-[240px] text-neutral-400">
                    Home Flow fault alerts and Energy Share requests will appear here.
                  </p>
                </div>
              ) : (
                <>
                  {showRequests &&
                    visibleRequests.map((req) => {
                      const isUnread = !allRead;
                      return (
                        <div
                          key={req.id}
                          className={`px-4 py-3 flex flex-col gap-2.5 transition-colors ${
                            isUnread ? 'bg-orange-500/[0.05]' : 'bg-transparent'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="size-8 rounded-xl border bg-orange-500/15 border-orange-500/25 text-orange-300 flex items-center justify-center shrink-0 mt-0.5">
                              <Zap className="size-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[12.5px] font-semibold truncate text-white">
                                  Energy Request · {req.counterparty_label}
                                </span>
                                {isUnread && (
                                  <span className="size-1.5 rounded-full shrink-0 bg-orange-400" />
                                )}
                              </div>
                              <p className="text-[11.5px] text-neutral-400 mt-0.5">
                                Requesting <strong className="text-neutral-100">{req.kw.toFixed(1)} kW</strong> for{' '}
                                {req.duration_min} min at ₹{req.price_per_kwh.toFixed(1)}/kWh.
                              </p>
                              <div className="flex items-center justify-between gap-2 mt-2.5">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      respondMutation.mutate({
                                        id: req.id,
                                        status: 'accepted',
                                        label: req.counterparty_label,
                                        kw: req.kw,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white hover:bg-neutral-200 text-black text-[11.5px] font-semibold cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" /> Accept
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      respondMutation.mutate({ id: req.id, status: 'cancelled' })
                                    }
                                    className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-neutral-200 text-[11.5px] font-medium cursor-pointer"
                                  >
                                    Decline
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpen(false);
                                    navigate('/share');
                                  }}
                                  className="inline-flex items-center gap-0.5 text-[11px] text-neutral-400 hover:text-white cursor-pointer"
                                >
                                  Board <ArrowUpRight className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {showFaults &&
                    visibleFaults.map((fault) => (
                      <div
                        key={fault.id}
                        className="px-4 py-3 flex flex-col gap-2.5 hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="size-8 rounded-xl border bg-rose-500/15 border-rose-500/25 text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                            <ShieldAlert className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12.5px] font-semibold truncate text-white">
                                {fault.title}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[10px] text-neutral-500 shrink-0 tabular-nums">
                                <Clock className="w-2.5 h-2.5" />
                                {fault.time}
                              </span>
                            </div>
                            <p className="text-[11.5px] text-neutral-400 mt-0.5 truncate">
                              {fault.detail}
                            </p>
                            <div className="flex items-center gap-1.5 mt-2.5">
                              {onOpenHomeFlow && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpen(false);
                                    onOpenHomeFlow();
                                  }}
                                  className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-neutral-200 text-[11.5px] font-medium cursor-pointer"
                                >
                                  Open Home Flow
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setLocalFault(null);
                                  onClearFault?.();
                                }}
                                className="px-3 py-1 rounded-full bg-white hover:bg-neutral-200 text-black text-[11.5px] font-semibold cursor-pointer"
                              >
                                Mark fixed
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
