import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Eye,
  Footprints,
  LogOut,
  Navigation,
  Search,
  Zap,
} from 'lucide-react';
import { NearbyPrompt } from '../types/game';

export interface InputControlState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (positive = forward)
  sprint: boolean;
  jumpRequested: boolean;
  gas: boolean;
  brake: boolean;
  autoForward: boolean;
  steer: number; // -1..1 (+1 = left, -1 = right)
}

interface MobileControlsProps {
  inputRef: React.MutableRefObject<InputControlState>;
  isDriving: boolean;
  nearbyPrompt: NearbyPrompt | null;
  sprintActive: boolean;
  onToggleSprint: () => void;
  onJump: () => void;
  onSitOrExitCar: () => void;
  onInteract: () => void;
  onToggleDriveCamera: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  inputRef,
  isDriving,
  nearbyPrompt,
  sprintActive,
  onToggleSprint,
  onJump,
  onSitOrExitCar,
  onInteract,
  onToggleDriveCamera,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const wheelPointerId = useRef<number | null>(null);

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [wheelAngleDeg, setWheelAngleDeg] = useState(0);
  const [autoForwardOn, setAutoForwardOn] = useState(false);

  const maxRadius = 46;

  // Reset auto-forward when exiting car
  useEffect(() => {
    if (!isDriving) {
      setAutoForwardOn(false);
      inputRef.current.autoForward = false;
      inputRef.current.gas = false;
      inputRef.current.brake = false;
      inputRef.current.steer = 0;
      setWheelAngleDeg(0);
    }
  }, [isDriving, inputRef]);

  // Walking joystick handlers
  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    inputRef.current.moveX = dx / maxRadius;
    inputRef.current.moveY = -dy / maxRadius;
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    inputRef.current.moveX = 0;
    inputRef.current.moveY = 0;
  };

  // Interactive Steering Wheel handlers (drag horizontally or radially around center)
  const updateSteeringWheel = (clientX: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const normRight = Math.max(-1, Math.min(1, (clientX - cx) / 56));
    // Positive steer in Three.js physics turns left (+Y rotation), negative turns right
    inputRef.current.steer = -normRight;
    setWheelAngleDeg(normRight * 125);
  };

  const resetSteeringWheel = () => {
    wheelPointerId.current = null;
    inputRef.current.steer = 0;
    setWheelAngleDeg(0);
  };

  const toggleAutoForward = () => {
    setAutoForwardOn((prev) => {
      const next = !prev;
      inputRef.current.autoForward = next;
      return next;
    });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-6">
      {/* LEFT SIDE: Walk Joystick OR Interactive Car Steering Wheel */}
      {!isDriving ? (
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          <div
            ref={padRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              activePointerId.current = e.pointerId;
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (activePointerId.current !== e.pointerId) return;
              e.stopPropagation();
              updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (activePointerId.current !== e.pointerId) return;
              e.stopPropagation();
              resetStick();
            }}
            onPointerCancel={resetStick}
            aria-label="Movement Joystick"
            className="relative h-32 w-32 rounded-full border-2 border-white/25 bg-slate-950/65 shadow-xl touch-none flex items-center justify-center"
          >
            <div className="pointer-events-none absolute inset-3 rounded-full border border-white/10" />
            <div
              style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
              className="h-14 w-14 rounded-full border border-white/40 bg-slate-200/90 shadow-lg flex items-center justify-center transition-transform duration-75"
            >
              <div className="h-5 w-5 rounded-full bg-slate-900/30" />
            </div>
          </div>
          <span className="text-[11px] font-medium text-slate-200/80 tracking-wide">Move</span>
        </div>
      ) : (
        /* Interactive Car Steering Wheel + Quick Left/Right Steer Buttons */
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Steer Left"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.steer = 1;
                setWheelAngleDeg(-115);
              }}
              onPointerUp={() => {
                inputRef.current.steer = 0;
                setWheelAngleDeg(0);
              }}
              onPointerLeave={() => {
                if (wheelPointerId.current === null) {
                  inputRef.current.steer = 0;
                  setWheelAngleDeg(0);
                }
              }}
              className="flex h-14 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-900/85 text-white active:bg-sky-500 active:text-slate-950 shadow-lg"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <div
              ref={wheelRef}
              aria-label="Car Steering Wheel"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                wheelPointerId.current = e.pointerId;
                updateSteeringWheel(e.clientX);
              }}
              onPointerMove={(e) => {
                if (wheelPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                updateSteeringWheel(e.clientX);
              }}
              onPointerUp={(e) => {
                if (wheelPointerId.current !== e.pointerId) return;
                e.stopPropagation();
                resetSteeringWheel();
              }}
              onPointerCancel={resetSteeringWheel}
              className="relative h-30 w-30 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            >
              {/* Realistic Rotating Steering Wheel SVG */}
              <svg
                viewBox="0 0 100 100"
                style={{ transform: `rotate(${wheelAngleDeg}deg)` }}
                className="h-28 w-28 drop-shadow-xl transition-transform duration-75"
              >
                {/* Outer leather rim */}
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="12"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="8"
                />
                {/* Top center racing stripe on wheel */}
                <rect x="47" y="4" width="6" height="9" rx="2" fill="#ef4444" />
                {/* 3 metallic spokes */}
                <rect x="12" y="46" width="76" height="8" rx="3" fill="#64748b" />
                <rect x="46" y="50" width="8" height="38" rx="3" fill="#64748b" />
                {/* Center airbag hub */}
                <circle cx="50" cy="50" r="15" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
                <circle cx="50" cy="50" r="5" fill="#38bdf8" />
              </svg>
            </div>

            <button
              type="button"
              aria-label="Steer Right"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.steer = -1;
                setWheelAngleDeg(115);
              }}
              onPointerUp={() => {
                inputRef.current.steer = 0;
                setWheelAngleDeg(0);
              }}
              onPointerLeave={() => {
                if (wheelPointerId.current === null) {
                  inputRef.current.steer = 0;
                  setWheelAngleDeg(0);
                }
              }}
              className="flex h-14 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-900/85 text-white active:bg-sky-500 active:text-slate-950 shadow-lg"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
          <span className="text-[11px] font-medium text-slate-200/85 tracking-wide">
            Steering Wheel
          </span>
        </div>
      )}

      {/* RIGHT SIDE: Walk Actions OR Driving Forward / Brake / Auto-Drive / Camera / Exit */}
      {!isDriving ? (
        <div className="pointer-events-auto flex flex-col items-end gap-3">
          <div className="flex items-center gap-2.5">
            {nearbyPrompt?.canInspect && (
              <button
                type="button"
                onClick={onInteract}
                className="flex h-13 items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500 px-4 text-sm font-bold text-slate-950 shadow-lg active:scale-95 transition-transform"
              >
                <Search className="h-4 w-4" />
                <span className="whitespace-nowrap">
                  {nearbyPrompt.type === 'station'
                    ? 'Open Shop'
                    : nearbyPrompt.type === 'buyer_npc'
                    ? 'Talk to Buyer'
                    : 'Inspect / Buy'}
                </span>
              </button>
            )}

            {nearbyPrompt?.canEnterCar && (
              <button
                type="button"
                onClick={onSitOrExitCar}
                className="flex h-13 items-center gap-2 rounded-xl border border-blue-300/50 bg-blue-600 px-4 text-sm font-bold text-white shadow-lg active:scale-95 transition-transform"
              >
                <CarFront className="h-4 w-4" />
                <span className="whitespace-nowrap">Sit in Car</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleSprint}
              aria-pressed={sprintActive}
              className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border text-xs font-bold shadow-lg active:scale-95 transition-all ${
                sprintActive
                  ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                  : 'border-white/25 bg-slate-900/85 text-white hover:bg-slate-800'
              }`}
            >
              {sprintActive ? <Zap className="h-5 w-5 mb-0.5" /> : <Footprints className="h-5 w-5 mb-0.5" />}
              <span>RUN</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="flex h-18 w-18 flex-col items-center justify-center rounded-2xl border border-white/30 bg-slate-900/90 text-xs font-bold text-white shadow-xl active:scale-95 transition-transform"
            >
              <ArrowUp className="h-6 w-6 mb-0.5 text-sky-400" />
              <span>JUMP</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pointer-events-auto flex flex-col items-end gap-2.5">
          {/* Driving Utility Row: Shop, Auto-Forward Help, Camera View & Exit */}
          <div className="flex flex-wrap justify-end items-center gap-2">
            {nearbyPrompt?.type === 'station' && (
              <button
                type="button"
                onClick={onInteract}
                className="flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500 px-3 text-xs font-bold text-slate-950 shadow-lg active:scale-95"
              >
                <Search className="h-4 w-4" />
                <span>Use {nearbyPrompt.title}</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleAutoForward}
              aria-pressed={autoForwardOn}
              className={`flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold shadow-lg active:scale-95 transition-colors ${
                autoForwardOn
                  ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                  : 'border-white/25 bg-slate-900/85 text-slate-100'
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{autoForwardOn ? 'Auto-Fwd ON' : 'Auto-Fwd'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleDriveCamera}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-white/25 bg-slate-900/85 px-3 text-xs font-semibold text-white shadow-lg active:scale-95"
            >
              <Eye className="h-4 w-4 text-sky-400" />
              <span>Cam</span>
            </button>
            <button
              type="button"
              onClick={onSitOrExitCar}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-600 px-3 text-xs font-bold text-white shadow-lg active:scale-95"
            >
              <LogOut className="h-4 w-4" />
              <span>Exit</span>
            </button>
          </div>

          {/* Forward & Reverse/Brake Pedals */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setAutoForwardOn(false);
                inputRef.current.autoForward = false;
                inputRef.current.brake = true;
              }}
              onPointerUp={() => {
                inputRef.current.brake = false;
              }}
              onPointerLeave={() => {
                inputRef.current.brake = false;
              }}
              onPointerCancel={() => {
                inputRef.current.brake = false;
              }}
              className="flex h-16 w-20 flex-col items-center justify-center rounded-2xl border border-rose-400/40 bg-slate-900/90 text-[11px] font-bold text-rose-300 shadow-lg active:bg-rose-600 active:text-white"
            >
              <ArrowDown className="h-5 w-5 mb-0.5" />
              <span>REVERSE</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inputRef.current.gas = true;
              }}
              onPointerUp={() => {
                inputRef.current.gas = false;
              }}
              onPointerLeave={() => {
                inputRef.current.gas = false;
              }}
              onPointerCancel={() => {
                inputRef.current.gas = false;
              }}
              className="flex h-20 w-24 flex-col items-center justify-center rounded-2xl border border-emerald-400/60 bg-emerald-600 text-xs font-bold text-white shadow-xl active:bg-emerald-500 active:scale-95"
            >
              <ArrowUp className="h-6 w-6 mb-0.5" />
              <span>FORWARD</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
