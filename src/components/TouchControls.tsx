import { useEffect, useRef, useState } from 'react';
import type { TouchAction } from '../main.js';

interface TouchControlsProps {
  onMove: (x: number, y: number) => void;
  onAimFire: (active: boolean, x: number, y: number, firing: boolean) => void;
  onAction: (action: TouchAction, pressed: boolean) => void;
  onReset: () => void;
  specialLabel?: string;
  specialReady?: boolean;
  specialCharges?: number;
  reloading?: boolean;
}

const STICK_RADIUS = 44;
const AIM_RADIUS = 42;

export function TouchControls({
  onMove,
  onAimFire,
  onAction,
  onReset,
  specialLabel = 'Spezial',
  specialReady = true,
  specialCharges = 99,
  reloading = false,
}: TouchControlsProps) {
  const moveTouchId = useRef<number | null>(null);
  const moveCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimTouchId = useRef<number | null>(null);
  const aimCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [moveKnob, setMoveKnob] = useState({ x: 0, y: 0, active: false });
  const [aimKnob, setAimKnob] = useState({ x: 0, y: 0, active: false });
  const [pressedBtns, setPressedBtns] = useState<Record<string, boolean>>({});

  useEffect(() => {
    return () => {
      onReset();
    };
  }, [onReset]);

  const handleMoveStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (moveTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    moveTouchId.current = touch.identifier;
    moveCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateMoveStick(touch.clientX, touch.clientY);
  };

  const updateMoveStick = (clientX: number, clientY: number) => {
    const dx = clientX - moveCenter.current.x;
    const dy = clientY - moveCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setMoveKnob({ x: kx, y: ky, active: true });
    onMove(kx / STICK_RADIUS, ky / STICK_RADIUS);
  };

  const handleMoveMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (moveTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === moveTouchId.current) {
        e.preventDefault();
        updateMoveStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleMoveEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (moveTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === moveTouchId.current) {
        moveTouchId.current = null;
        setMoveKnob({ x: 0, y: 0, active: false });
        onMove(0, 0);
        break;
      }
    }
  };

  const handleAimStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (aimTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    aimTouchId.current = touch.identifier;
    aimCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    setAimKnob({ x: 0, y: 0, active: true });
    onAimFire(false, 0, 0, true);
  };

  const handleAimMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (aimTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === aimTouchId.current) {
        e.preventDefault();
        const dx = t.clientX - aimCenter.current.x;
        const dy = t.clientY - aimCenter.current.y;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, AIM_RADIUS);
        const angle = Math.atan2(dy, dx);
        const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
        const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
        setAimKnob({ x: kx, y: ky, active: true });
        if (dist > 10) {
          onAimFire(true, kx / AIM_RADIUS, ky / AIM_RADIUS, true);
        } else {
          onAimFire(false, 0, 0, true);
        }
        break;
      }
    }
  };

  const handleAimEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (aimTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === aimTouchId.current) {
        aimTouchId.current = null;
        setAimKnob({ x: 0, y: 0, active: false });
        onAimFire(false, 0, 0, false);
        break;
      }
    }
  };

  const bindBtn = (action: TouchAction) => ({
    onTouchStart: (e: React.TouchEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setPressedBtns((p) => ({ ...p, [action]: true }));
      onAction(action, true);
    },
    onTouchEnd: (e: React.TouchEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setPressedBtns((p) => ({ ...p, [action]: false }));
      onAction(action, false);
    },
    onTouchCancel: (e: React.TouchEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setPressedBtns((p) => ({ ...p, [action]: false }));
      onAction(action, false);
    },
    onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setPressedBtns((p) => ({ ...p, [action]: true }));
      onAction(action, true);
    },
    onMouseUp: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setPressedBtns((p) => ({ ...p, [action]: false }));
      onAction(action, false);
    },
    onMouseLeave: () => {
      if (pressedBtns[action]) {
        setPressedBtns((p) => ({ ...p, [action]: false }));
        onAction(action, false);
      }
    },
  });

  const btnBase =
    'flex select-none items-center justify-center rounded-full border font-display text-xs font-bold tracking-wider transition-transform duration-75 active:scale-95 touch-none';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex items-end justify-between px-4 pb-5 sm:px-7 sm:pb-7"
      aria-label="Touch-Steuerung"
    >
      {/* Linker Daumen: Virtueller Bewegungs- & Leiter-Stick */}
      <div
        className="pointer-events-auto relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full border border-white/20 bg-[#060a13]/48 touch-none"
        onTouchStart={handleMoveStart}
        onTouchMove={handleMoveMove}
        onTouchEnd={handleMoveEnd}
        onTouchCancel={handleMoveEnd}
      >
        {/* Dezente Richtungspfeile */}
        <span className="absolute top-2 text-[10px] text-white/35">▲</span>
        <span className="absolute bottom-2 text-[10px] text-white/35">▼</span>
        <span className="absolute left-2.5 text-[10px] text-white/35">◀</span>
        <span className="absolute right-2.5 text-[10px] text-white/35">▶</span>
        <div
          className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full border transition-colors ${
            moveKnob.active
              ? 'border-[#f5b942] bg-[#f5b942]/45'
              : 'border-white/35 bg-white/18'
          }`}
          style={{
            transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)`,
          }}
        />
      </div>

      {/* Rechter Daumen: Feuer/Zielen-Stick + Aktionsbuttons */}
      <div className="pointer-events-auto relative h-40 w-48 sm:h-44 sm:w-56 touch-none">
        {/* Nachladen */}
        <button
          type="button"
          {...bindBtn('reload')}
          className={`${btnBase} absolute left-10 top-1 h-11 w-11 ${
            pressedBtns.reload || reloading
              ? 'border-[#f5b942] bg-[#f5b942]/40 text-white'
              : 'border-white/25 bg-[#060a13]/58 text-slate-200'
          }`}
        >
          R
        </button>

        {/* Spezialfähigkeit */}
        <button
          type="button"
          {...bindBtn('special')}
          title={specialLabel}
          className={`${btnBase} absolute right-12 top-0 h-12 w-12 flex-col leading-none ${
            pressedBtns.special
              ? 'border-[#f5b942] bg-[#f5b942]/55 text-[#0b0f18]'
              : specialReady
              ? 'border-[#f5b942]/75 bg-[#060a13]/62 text-[#fde68a]'
              : 'border-white/15 bg-[#060a13]/42 text-slate-400'
          }`}
        >
          <span>Q</span>
          {specialCharges < 50 && (
            <span className="font-mono-tabular text-[9px] font-medium">
              x{specialCharges}
            </span>
          )}
        </button>

        {/* Tür treten / Geisel retten */}
        <button
          type="button"
          {...bindBtn('interact')}
          className={`${btnBase} absolute left-0 top-14 h-12 w-12 ${
            pressedBtns.interact
              ? 'border-[#4ade80] bg-[#4ade80]/55 text-[#052e16]'
              : 'border-[#4ade80]/65 bg-[#060a13]/62 text-[#bbf7d0]'
          }`}
        >
          TRITT
        </button>

        {/* Ausweichrolle / Deckung */}
        <button
          type="button"
          {...bindBtn('crouch')}
          className={`${btnBase} absolute left-8 bottom-1 h-12 w-12 ${
            pressedBtns.crouch
              ? 'border-[#38bdf8] bg-[#38bdf8]/55 text-[#082f49]'
              : 'border-white/25 bg-[#060a13]/58 text-slate-200'
          }`}
        >
          ROLLE
        </button>

        {/* Springen */}
        <button
          type="button"
          {...bindBtn('jump')}
          className={`${btnBase} absolute right-1 top-10 h-12 w-12 ${
            pressedBtns.jump
              ? 'border-white bg-white/40 text-[#0b0f18]'
              : 'border-white/30 bg-[#060a13]/60 text-white'
          }`}
        >
          JUMP
        </button>

        {/* Hauptbutton: FEUER + Ziehen zum 360°-Zielen */}
        <div
          className={`absolute bottom-0 right-1 flex h-20 w-20 sm:h-22 sm:w-22 items-center justify-center rounded-full border-2 touch-none ${
            aimKnob.active
              ? 'border-[#f5b942] bg-[#f5b942]/38'
              : 'border-[#f5b942]/80 bg-[#dc2626]/38'
          }`}
          onTouchStart={handleAimStart}
          onTouchMove={handleAimMove}
          onTouchEnd={handleAimEnd}
          onTouchCancel={handleAimEnd}
        >
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-full font-display text-xs font-bold tracking-wider ${
              aimKnob.active
                ? 'bg-[#f5b942] text-[#0b0f18]'
                : 'bg-[#ef4444]/85 text-white'
            }`}
            style={{
              transform: `translate(${aimKnob.x * 0.48}px, ${aimKnob.y * 0.48}px)`,
            }}
          >
            FEUER
          </div>
        </div>
      </div>
    </div>
  );
}
