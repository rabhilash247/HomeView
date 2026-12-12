import type { ReactNode } from 'react';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: number;
}

interface TabsProps<T extends string> {
  items: TabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string>({ items, activeId, onChange, className = '' }: TabsProps<T>) {
  return (
    <div role="tablist" className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
              isActive
                ? 'bg-white/10 text-white border border-white/20'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-white/10 text-neutral-200">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
