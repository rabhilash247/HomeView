import { useCallback, useEffect, useRef, useState } from 'react';

interface LivingOrbProps {
  size?: 'sm' | 'lg';
  thinking?: boolean;
  onClick?: () => void;
}

export function LivingOrb({ size = 'lg', thinking = false, onClick }: LivingOrbProps) {
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [orbTilt, setOrbTilt] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isAcknowledging, setIsAcknowledging] = useState(false);

  const orbButtonRef = useRef<HTMLButtonElement>(null);
  const isScrollingRef = useRef(false);
  const isPointerNearRef = useRef(false);
  const lastScrollYRef = useRef(typeof window !== 'undefined' ? window.scrollY : 0);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Natural irregular blinking with 20% double-blink
  useEffect(() => {
    if (size === 'sm') return;
    let mounted = true;
    let timer: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      timer = setTimeout(() => {
        if (!mounted) return;
        setIsBlinking(true);
        const doubleBlink = Math.random() < 0.2;
        setTimeout(() => {
          if (!mounted) return;
          setIsBlinking(false);
          if (doubleBlink) {
            setTimeout(() => {
              if (!mounted) return;
              setIsBlinking(true);
              setTimeout(() => {
                if (!mounted) return;
                setIsBlinking(false);
                scheduleBlink();
              }, 95);
            }, 75);
          } else {
            scheduleBlink();
          }
        }, 115);
      }, Math.floor(Math.random() * 3200) + 4200);
    };

    scheduleBlink();
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [size]);

  // Idle wandering glance
  useEffect(() => {
    if (size === 'sm') return;
    let mounted = true;
    let timer: ReturnType<typeof setTimeout>;

    const scheduleGlance = () => {
      timer = setTimeout(() => {
        if (!mounted) return;
        if (!isScrollingRef.current && !isPointerNearRef.current) {
          const dir = Math.random() > 0.5 ? 1 : -1;
          setEyeOffset({ x: dir * (Math.random() * 1.5 + 1.2), y: (Math.random() - 0.4) * 1.2 });
          setTimeout(() => {
            if (mounted && !isScrollingRef.current && !isPointerNearRef.current) {
              setEyeOffset({ x: 0, y: 0 });
            }
          }, 1200);
        }
        scheduleGlance();
      }, Math.floor(Math.random() * 3000) + 5000);
    };

    scheduleGlance();
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [size]);

  // Scroll direction eye glance & subtle tilt
  const handleScrollActivity = useCallback((deltaY: number) => {
    if (Math.abs(deltaY) < 1) return;
    isScrollingRef.current = true;
    setEyeOffset({ x: 0, y: deltaY > 0 ? 3.2 : -3.2 });
    setOrbTilt(deltaY > 0 ? 3.0 : -3.0);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      isScrollingRef.current = false;
      setEyeOffset({ x: 0, y: 0 });
      setOrbTilt(0);
    }, 200);
  }, []);

  useEffect(() => {
    if (size === 'sm') return;
    const onWheel = (e: WheelEvent) => handleScrollActivity(e.deltaY);
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop;
      const delta = y - lastScrollYRef.current;
      lastScrollYRef.current = y;
      handleScrollActivity(delta);
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, [size, handleScrollActivity]);

  // Desktop mouse pointer tracking
  useEffect(() => {
    if (size === 'sm') return;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || isScrollingRef.current || !orbButtonRef.current) return;
      const rect = orbButtonRef.current.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < 420 && dist > 0) {
        isPointerNearRef.current = true;
        const strength = Math.pow(1 - dist / 420, 1.3);
        setEyeOffset({ x: (dx / dist) * 3.5 * strength, y: (dy / dist) * 2.8 * strength });
        setOrbTilt((dx / dist) * 2.5 * strength);
      } else if (isPointerNearRef.current) {
        isPointerNearRef.current = false;
        setEyeOffset({ x: 0, y: 0 });
        setOrbTilt(0);
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [size]);

  // Small header icon (exact AssistantOrbIcon match)
  if (size === 'sm') {
    return (
      <div
        className="relative w-8 h-8 rounded-full select-none shrink-0 flex items-center justify-center overflow-hidden"
        aria-hidden="true"
      >
        <div
          className={`absolute inset-0 rounded-full overflow-hidden living-orb-ring-spinner ${
            thinking ? 'living-orb-ring-fast' : ''
          }`}
        >
          <img
            src="/home-assistance-orb-body.png"
            alt=""
            className="w-full h-full object-contain rounded-full select-none pointer-events-none"
          />
        </div>
        <div className="absolute inset-[18%] rounded-full overflow-hidden bg-transparent flex items-center justify-center pointer-events-none">
          <img
            src="/home-assistance-orb-face.png"
            alt=""
            className="w-full h-full object-cover rounded-full select-none pointer-events-none"
          />
          <div className="absolute inset-0 flex items-center justify-center gap-[3px] pointer-events-none">
            <span className="w-[1.6px] h-[6px] rounded-full bg-white shadow-[0_0_2px_rgba(255,255,255,0.95)]" />
            <span className="w-[1.6px] h-[6px] rounded-full bg-white shadow-[0_0_2px_rgba(255,255,255,0.95)]" />
          </div>
        </div>
      </div>
    );
  }

  const handleClick = () => {
    setIsAcknowledging(true);
    setTimeout(() => {
      setIsAcknowledging(false);
      onClick?.();
    }, 160);
  };

  return (
    <button
      ref={orbButtonRef}
      type="button"
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title="Open Home Assistance AI"
      aria-label="Open Home Assistance AI"
      className={`fixed bottom-6 right-6 z-40 w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center cursor-pointer select-none bg-transparent focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none transition-transform duration-300 ${
        isAcknowledging ? 'scale-90' : isHovered ? 'scale-105' : 'hover:scale-105 active:scale-95'
      }`}
    >
      <div className="relative w-full h-full flex items-center justify-center living-orb-float">
        <div
          className={`absolute inset-0 rounded-full overflow-hidden pointer-events-none select-none living-orb-ring-spinner ${
            isHovered ? 'living-orb-ring-hover' : thinking ? 'living-orb-ring-fast' : ''
          }`}
          aria-hidden="true"
        >
          <img
            src="/home-assistance-orb-body.png"
            alt=""
            className="w-full h-full object-contain rounded-full select-none pointer-events-none"
          />
        </div>

        <div
          className={`absolute inset-[18%] rounded-full overflow-hidden bg-transparent pointer-events-none transition-transform duration-200 ease-out ${
            thinking ? 'living-orb-thinking' : ''
          }`}
          style={{ transform: `rotate(${orbTilt}deg)` }}
        >
          <img
            src="/home-assistance-orb-face.png"
            alt=""
            className="w-full h-full object-cover rounded-full select-none pointer-events-none"
          />
          <div
            className="absolute left-1/2 top-1/2 flex items-center justify-center gap-[6px] sm:gap-[7.5px] pointer-events-none transition-transform duration-200 ease-out"
            style={{
              transform: `translate(calc(-50% + ${eyeOffset.x}px), calc(-50% + ${eyeOffset.y}px))`,
            }}
            aria-hidden="true"
          >
            <span
              className={`w-[2.5px] h-[9px] sm:w-[3.2px] sm:h-[11.5px] rounded-full bg-white shadow-[0_0_3px_rgba(255,255,255,0.95)] transition-all ease-out ${
                isBlinking || isAcknowledging ? 'scale-y-[0.08] duration-75' : 'scale-y-100 duration-150'
              }`}
            />
            <span
              className={`w-[2.5px] h-[9px] sm:w-[3.2px] sm:h-[11.5px] rounded-full bg-white shadow-[0_0_3px_rgba(255,255,255,0.95)] transition-all ease-out ${
                isBlinking || isAcknowledging ? 'scale-y-[0.08] duration-75' : 'scale-y-100 duration-150'
              }`}
            />
          </div>
        </div>
      </div>
    </button>
  );
}
