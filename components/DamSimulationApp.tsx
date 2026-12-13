'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Waves,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Info,
} from 'lucide-react';
import DamSimulationViewport from './DamSimulationViewport';
import DamControlDock, { CameraPresetId } from './DamControlDock';
import {
  DEFAULT_DAM_GEOMETRY,
  DEFAULT_HYDRAULIC_INPUTS,
  evaluateHydraulicTelemetry,
  HydraulicInputParams,
  HydraulicTelemetry,
  stepReservoirSimulation,
} from '@/lib/dam/physics';

export default function DamSimulationApp() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // Initial volume ~42.5 million m3 (matches ~68m water elevation in reference photo)
  const [reservoirVolumeM3, setReservoirVolumeM3] = useState<number>(42500000.0);
  const [inputs, setInputs] = useState<HydraulicInputParams>(DEFAULT_HYDRAULIC_INPUTS);
  const [telemetry, setTelemetry] = useState<HydraulicTelemetry>(() =>
    evaluateHydraulicTelemetry(42500000.0, DEFAULT_HYDRAULIC_INPUTS)
  );

  const [running, setRunning] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('overview');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [zenMode, setZenMode] = useState<boolean>(false);

  // Ref holders for continuous physics simulation loop
  const volumeRef = useRef<number>(reservoirVolumeM3);
  const inputsRef = useRef<HydraulicInputParams>(inputs);
  const runningRef = useRef<boolean>(running);
  const speedRef = useRef<number>(speed);

  useEffect(() => {
    volumeRef.current = reservoirVolumeM3;
  }, [reservoirVolumeM3]);

  useEffect(() => {
    inputsRef.current = inputs;
  }, [inputs]);

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  // Keyboard shortcut 'H' to toggle dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // 10Hz decoupled physics integration loop
  useEffect(() => {
    const intervalMs = 100; // 10 ticks per second
    const dtSeconds = (intervalMs / 1000.0) * speed;

    const timer = window.setInterval(() => {
      if (!runningRef.current) return;

      const currentVol = volumeRef.current;
      const curInputs = inputsRef.current;
      const curSpeed = speedRef.current;
      const effectiveDt = (intervalMs / 1000.0) * curSpeed;

      const { nextVolumeM3, telemetry: nextTelem } = stepReservoirSimulation(
        currentVol,
        curInputs,
        effectiveDt,
        DEFAULT_DAM_GEOMETRY
      );

      volumeRef.current = nextVolumeM3;
      setReservoirVolumeM3(nextVolumeM3);
      setTelemetry(nextTelem);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [speed]);

  const handleUpdateInputs = useCallback((patch: Partial<HydraulicInputParams>) => {
    setInputs((prev) => {
      const updated = { ...prev, ...patch };
      inputsRef.current = updated;
      // Re-evaluate telemetry immediately for responsive UI
      const telem = evaluateHydraulicTelemetry(volumeRef.current, updated);
      setTelemetry(telem);
      return updated;
    });
  }, []);

  const handleReset = useCallback(() => {
    const initialVol = 42500000.0;
    volumeRef.current = initialVol;
    setReservoirVolumeM3(initialVol);
    setInputs(DEFAULT_HYDRAULIC_INPUTS);
    inputsRef.current = DEFAULT_HYDRAULIC_INPUTS;
    const telem = evaluateHydraulicTelemetry(initialVol, DEFAULT_HYDRAULIC_INPUTS);
    setTelemetry(telem);
    setActiveCamera('overview');
  }, []);

  if (!mounted) return null;

  // Status badge formatting
  const statusConfig = {
    NOMINAL: {
      label: 'NOMINAL POOL',
      badgeClass: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />,
    },
    ELEVATED: {
      label: 'ELEVATED STORAGE',
      badgeClass: 'bg-blue-950/80 text-blue-300 border-blue-700/60',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />,
    },
    HIGH_SPILL: {
      label: 'SPILLWAY DISCHARGING',
      badgeClass: 'bg-cyan-950/80 text-cyan-300 border-cyan-700/60',
      icon: <Waves className="w-3.5 h-3.5 text-cyan-400" />,
    },
    WARNING_FLOOD: {
      label: 'FLOOD SURGE WARNING',
      badgeClass: 'bg-amber-950/80 text-amber-300 border-amber-700/60',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />,
    },
    CRITICAL_OVERTOPPING: {
      label: 'CRITICAL OVERTOPPING',
      badgeClass: 'bg-rose-950/90 text-rose-200 border-rose-600 font-bold animate-pulse',
      icon: <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />,
    },
  }[telemetry.structuralStatus];

  return (
    <div className="w-screen h-screen flex flex-col bg-[#07090e] text-slate-100 overflow-hidden font-sans">
      {/* Top Bar: Minimal Scientific Spec Header */}
      {!zenMode && (
        <header className="h-12 px-4 border-b border-slate-800/90 bg-[#0a0f1b]/90 backdrop-blur-md flex items-center justify-between gap-4 shrink-0 z-20">
          {/* Brand & Project Spec */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-600/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                <Waves className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-xs font-bold tracking-wider uppercase text-slate-100">
                  HydroTwin Dam Simulation
                </h1>
                <p className="text-[10px] text-slate-400 font-mono hidden sm:block">
                  Three.js PBR • Conservation of Mass dV/dt • Orifice & Weir Hydraulics
                </p>
              </div>
            </div>

            {/* Live Structural / Hydraulic Alert Badge */}
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold tracking-wide ${statusConfig.badgeClass}`}
            >
              {statusConfig.icon}
              <span>{statusConfig.label}</span>
            </div>
          </div>

          {/* Quick Metrics in Header */}
          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="hidden md:flex items-center gap-2 border-r border-slate-800 pr-4">
              <span className="text-slate-400 text-[11px]">POOL:</span>
              <span className="font-bold text-cyan-300">
                {telemetry.waterElevationM.toFixed(1)}m MSL
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-2 border-r border-slate-800 pr-4">
              <span className="text-slate-400 text-[11px]">IN/OUT:</span>
              <span className="font-bold text-emerald-400">
                {telemetry.qInflowTotalM3s.toFixed(0)} / {telemetry.qOutflowTotalM3s.toFixed(0)} m³/s
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZenMode((z) => !z)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors"
                title="Toggle Fullscreen Zen Mode (H)"
                aria-label="Toggle zen mode"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main 3D Viewport Area */}
      <main className="flex-1 relative w-full h-full overflow-hidden">
        <DamSimulationViewport
          telemetry={telemetry}
          inputs={inputs}
          activeCamera={activeCamera}
        />

        {/* Floating Zen Mode Restore Button */}
        {zenMode && (
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="absolute top-4 right-4 z-40 p-2 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shadow-xl"
            title="Exit Zen Mode"
            aria-label="Exit zen mode"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        )}

        {/* Ergonomic Unified Bottom Control Dock */}
        {!zenMode && (
          <DamControlDock
            telemetry={telemetry}
            inputs={inputs}
            onUpdateInputs={handleUpdateInputs}
            running={running}
            onToggleRunning={() => setRunning((r) => !r)}
            onReset={handleReset}
            speed={speed}
            onSetSpeed={setSpeed}
            activeCamera={activeCamera}
            onSelectCamera={setActiveCamera}
            collapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((c) => !c)}
          />
        )}
      </main>
    </div>
  );
}
