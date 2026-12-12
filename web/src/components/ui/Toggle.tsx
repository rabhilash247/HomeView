export type ToggleTone = 'green' | 'blue' | 'teal' | 'purple' | 'amber';

interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  tone?: ToggleTone;
  size?: 'sm' | 'md';
  disabled?: boolean;
  ariaLabel: string;
}

const TONE_CLASSES: Record<ToggleTone, string> = {
  green: 'bg-[#2ee59d]',
  blue: 'bg-[#60a5fa]',
  teal: 'bg-teal-500',
  purple: 'bg-[#c084fc]',
  amber: 'bg-[#ffb020]',
};

export function Toggle({
  checked,
  onChange,
  tone = 'green',
  size = 'md',
  disabled = false,
  ariaLabel,
}: ToggleProps) {
  const trackSize = size === 'sm' ? 'w-8 h-[18px]' : 'w-10 h-[22px]';
  const thumbSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const translate =
    size === 'sm'
      ? checked
        ? 'translate-x-[15px]'
        : 'translate-x-[2px]'
      : checked
        ? 'translate-x-[20px]'
        : 'translate-x-[3px]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#60a5fa] ${trackSize} ${
        checked ? TONE_CLASSES[tone] : 'bg-white/20'
      } ${disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block rounded-full bg-white shadow transition-transform duration-200 ${thumbSize} ${translate}`}
      />
    </button>
  );
}
