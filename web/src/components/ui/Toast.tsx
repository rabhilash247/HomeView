import { Sparkles } from 'lucide-react';

interface ToastProps {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
}

export function Toast({ message, actionLabel, onAction }: ToastProps) {
  if (!message) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#181c26]/95 border border-white/15 shadow-2xl backdrop-blur-xl">
      <Sparkles className="w-4 h-4 text-[#2ee59d] shrink-0" />
      <span className="text-xs font-medium text-neutral-100">{message}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-3 py-1 rounded-full bg-white text-black text-xs font-semibold hover:bg-neutral-200 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
