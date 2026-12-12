interface LogoProps {
  showWordmark?: boolean;
  size?: number;
  className?: string;
}

export function Logo({ showWordmark = true, size = 24, className = '' }: LogoProps) {
  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <img
        src="/logo.png"
        alt="HomeView"
        className="w-auto object-contain shrink-0 select-none transition-transform duration-200 hover:scale-105"
        style={{
          height: `${size}px`,
          maxHeight: `${size}px`,
          filter: 'drop-shadow(0 1px 4px rgba(0, 0, 0, 0.4))',
        }}
      />
      {showWordmark && (
        <span className="text-[13.5px] font-medium text-neutral-100 tracking-normal whitespace-nowrap">
          HomeView
        </span>
      )}
    </div>
  );
}
