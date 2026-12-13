'use client';

import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sliders,
  Activity,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Waves,
  ShieldAlert,
  ShieldCheck,
  Droplets,
  Gauge,
  Sparkles,
} from 'lucide-react';
import { HydraulicInputParams, HydraulicTelemetry } from '@/lib/dam/physics';

export type CameraPresetId =
  | 'overview'
  | 'crest'
  | 'sluice'
  | 'upstream'
  | 'cross_section';

interface DamControlDockProps {
  telemetry: HydraulicTelemetry;
  inputs: HydraulicInputParams;
  onUpdateInputs: (patch: Partial<HydraulicInputParams>) => void;
  running: boolean;
  onToggleRunning: () => void;
  onReset: () => void;
  speed: number;
  onSetSpeed: (spd: number) => void;
  activeCamera: CameraPresetId;
  onSelectCamera: (cam: CameraPresetId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export default function DamControlDock({
  telemetry,
  inputs,
  onUpdateInputs,
  running,
  onToggleRunning,
  onReset,
  speed,
  onSetSpeed,
  activeCamera,
  onSelectCamera,
  collapsed,
  onToggleCollapse,
}: DamControlDockProps) {
  const [activeTab, setActiveTab] = useState<'controls' | 'telemetry' | 'camera'>('controls');

  const capacityPct = Math.min(110, Math.max(0, telemetry.capacityPct));
  const capacityBarColor =
    capacityPct > 100
      ? 'bg-rose-500'
      : capacityPct > 90
      ? 'bg-amber-500'
      : capacityPct > 80
      ? 'bg-cyan-500'
      : 'bg-emerald-500';

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[95vw] max-w-[940px] z-30 select-none pointer-events-none">
      {/* Collapse / Expand Tab */}
      <div className="flex justify-center mb-1 pointer-events-auto">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0e1626]/90 border border-b-0 border-slate-700/80 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shadow-lg"
          aria-label={collapsed ? 'Show control dock' : 'Hide control dock'}
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
        </button>
      </div>

      {/* Main Dock Container */}
      {!collapsed && (
        <div className="bg-[#0b111e]/95 border border-slate-700/80 rounded-xl shadow-2xl p-3.5 text-slate-200 pointer-events-auto transition-all duration-200 backdrop-blur-md">
          {/* Top Row: Playback, Tabs, and Quick Status Gauge */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-3 gap-3 flex-wrap">
            {/* Simulation loop controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleRunning}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow transition-colors ${
                  running
                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                    : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                }`}
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{running ? 'Pause Sim' : 'Resume Sim'}</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs flex items-center justify-center transition-colors"
                title="Reset to Initial Reservoir State"
                aria-label="Reset simulation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              {/* Speed buttons */}
              <div className="flex items-center rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px] font-mono">
                {[1, 2, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSetSpeed(s)}
                    className={`px-2 py-0.5 rounded ${
                      speed === s
                        ? 'bg-cyan-700 text-white font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('controls')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors ${
                  activeTab === 'controls'
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Hydraulic Controls</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('telemetry')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors ${
                  activeTab === 'telemetry'
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Physics Telemetry</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('camera')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-colors ${
                  activeTab === 'camera'
                    ? 'bg-slate-800 text-cyan-300 font-semibold shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Camera Presets</span>
              </button>
            </div>

            {/* Mini Reservoir Capacity Indicator */}
            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="text-[10px] uppercase font-mono text-slate-400">Dam Storage</div>
                <div className="text-xs font-mono font-bold text-slate-200">
                  {capacityPct.toFixed(1)}% ({telemetry.waterElevationM.toFixed(1)}m)
                </div>
              </div>
              <div className="w-16 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                <div
                  className={`h-full ${capacityBarColor} transition-all duration-300`}
                  style={{ width: `${Math.min(100, capacityPct)}%` }}
                />
              </div>
            </div>
          </div>

          {/* TAB 1: HYDRAULIC CONTROLS */}
          {activeTab === 'controls' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* Tributary Inflow Rate */}
              <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                <div className="flex items-center justify-between text-slate-300 mb-1">
                  <span className="font-semibold flex items-center gap-1">
                    <Waves className="w-3.5 h-3.5 text-cyan-400" />
                    Tributary Inflow
                  </span>
                  <span className="font-mono text-cyan-300 font-bold">
                    {inputs.tributaryInflowM3s.toFixed(0)} m³/s
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2000"
                  step="20"
                  value={inputs.tributaryInflowM3s}
                  onChange={(e) =>
                    onUpdateInputs({ tributaryInflowM3s: parseFloat(e.target.value) })
                  }
                  className="w-full accent-cyan-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                  <span>0 (Dry)</span>
                  <span>420 (Normal)</span>
                  <span>2,000 (Torrent)</span>
                </div>
              </div>

              {/* Rain Storm Intensity */}
              <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                <div className="flex items-center justify-between text-slate-300 mb-1">
                  <span className="font-semibold flex items-center gap-1">
                    <CloudRain className="w-3.5 h-3.5 text-blue-400" />
                    Storm Rainfall
                  </span>
                  <span className="font-mono text-blue-300 font-bold">
                    {inputs.rainIntensityMmH.toFixed(0)} mm/h
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="80"
                  step="5"
                  value={inputs.rainIntensityMmH}
                  onChange={(e) =>
                    onUpdateInputs({ rainIntensityMmH: parseFloat(e.target.value) })
                  }
                  className="w-full accent-blue-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                  <span>0 (Clear)</span>
                  <span>20 (Rain)</span>
                  <span>80 (Monsoon)</span>
                </div>
              </div>

              {/* Low-Level Sluice Gate Opening */}
              <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                <div className="flex items-center justify-between text-slate-300 mb-1">
                  <span className="font-semibold flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-emerald-400" />
                    Sluice Chute Gate
                  </span>
                  <span className="font-mono text-emerald-300 font-bold">
                    {inputs.sluiceGateOpenPct.toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={inputs.sluiceGateOpenPct}
                  onChange={(e) =>
                    onUpdateInputs({ sluiceGateOpenPct: parseFloat(e.target.value) })
                  }
                  className="w-full accent-emerald-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                  <span>0% (Closed)</span>
                  <span>75% (Ref Image)</span>
                  <span>100% (Full)</span>
                </div>
              </div>

              {/* Crest Radial Spillway Gates */}
              <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
                <div className="flex items-center justify-between text-slate-300 mb-1">
                  <span className="font-semibold flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-amber-400" />
                    Spillway Radial Gates
                  </span>
                  <span className="font-mono text-amber-300 font-bold">
                    {inputs.spillwayGateOpenPct.toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={inputs.spillwayGateOpenPct}
                  onChange={(e) =>
                    onUpdateInputs({ spillwayGateOpenPct: parseFloat(e.target.value) })
                  }
                  className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                  <span>0% (Closed)</span>
                  <span>50% (Spill)</span>
                  <span>100% (Evacuate)</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LIVE TELEMETRY & STRUCTURAL LOADS */}
          {activeTab === 'telemetry' && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
              <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Water Elevation</div>
                <div className="text-sm font-mono font-bold text-cyan-300">
                  {telemetry.waterElevationM.toFixed(2)} m
                </div>
                <div className="text-[10px] text-slate-500 font-mono">Depth: {telemetry.waterDepthM.toFixed(1)}m</div>
              </div>

              <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Storage Volume</div>
                <div className="text-sm font-mono font-bold text-slate-100">
                  {(telemetry.reservoirVolumeM3 / 1e6).toFixed(2)} Mm³
                </div>
                <div className="text-[10px] text-slate-500 font-mono">Area: {(telemetry.surfaceAreaM2 / 1e6).toFixed(2)} km²</div>
              </div>

              <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Inflow vs Outflow</div>
                <div className="text-sm font-mono font-bold text-emerald-400">
                  +{telemetry.qInflowTotalM3s.toFixed(0)} / -{telemetry.qOutflowTotalM3s.toFixed(0)}
                </div>
                <div className={`text-[10px] font-mono ${telemetry.netFlowM3s >= 0 ? 'text-cyan-400' : 'text-amber-400'}`}>
                  Net: {telemetry.netFlowM3s >= 0 ? '+' : ''}{telemetry.netFlowM3s.toFixed(1)} m³/s
                </div>
              </div>

              <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Sluice Jet Velocity</div>
                <div className="text-sm font-mono font-bold text-cyan-300">
                  {telemetry.sluiceJetVelocityMps.toFixed(1)} m/s
                </div>
                <div className="text-[10px] text-slate-500 font-mono">Head: {telemetry.hydraulicHeadM.toFixed(1)}m</div>
              </div>

              <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Base Hydrostatic P</div>
                <div className="text-sm font-mono font-bold text-slate-200">
                  {telemetry.baseHydrostaticPressureKPa.toFixed(0)} kPa
                </div>
                <div className="text-[10px] text-slate-500 font-mono">Thrust: {telemetry.totalHorizontalThrustMN.toFixed(0)} MN</div>
              </div>

              <div className="bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-mono">Factor of Safety</div>
                <div className="text-sm font-mono font-bold text-emerald-400">
                  {telemetry.factorOfSafety.toFixed(2)} FOS
                </div>
                <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  Stable
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CAMERA PRESETS & QUICK SCENARIOS */}
          {activeTab === 'camera' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-400 mr-1">Camera Views:</span>
                {[
                  { id: 'overview' as CameraPresetId, label: 'Reference Overview' },
                  { id: 'crest' as CameraPresetId, label: 'Dam Crest Road' },
                  { id: 'sluice' as CameraPresetId, label: 'Sluice Jet Close-up' },
                  { id: 'upstream' as CameraPresetId, label: 'Upstream Headwaters' },
                  { id: 'cross_section' as CameraPresetId, label: 'Hydraulic Cross-Section' },
                ].map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onSelectCamera(cam.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      activeCamera === cam.id
                        ? 'bg-cyan-600 text-white font-bold'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-slate-800/80">
                <span className="text-xs font-semibold text-slate-400 mr-1">Quick Scenarios:</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateInputs({
                      tributaryInflowM3s: 420,
                      rainIntensityMmH: 15,
                      sluiceGateOpenPct: 75,
                      spillwayGateOpenPct: 0,
                    })
                  }
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 border border-slate-700"
                >
                  Photo Match
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateInputs({
                      tributaryInflowM3s: 1400,
                      rainIntensityMmH: 60,
                      sluiceGateOpenPct: 100,
                      spillwayGateOpenPct: 35,
                    })
                  }
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300 border border-slate-700"
                >
                  Monsoon Flood Rise
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateInputs({
                      tributaryInflowM3s: 500,
                      rainIntensityMmH: 0,
                      sluiceGateOpenPct: 100,
                      spillwayGateOpenPct: 100,
                    })
                  }
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-300 border border-slate-700"
                >
                  Full Discharge Evacuation
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
