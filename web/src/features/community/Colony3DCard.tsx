import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Car,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sun,
  Sunset,
  Zap,
} from 'lucide-react';
import { ColonyErrorBoundary } from './colony3d/ColonyErrorBoundary';
import { ColonyFallback2D } from './colony3d/ColonyFallback2D';
import { DEFAULT_COLONY_LAYOUT } from './colony3d/layout';
import {
  FLOW_COLORS,
  type CameraPreset,
  type ColonyFlow,
  type LightMode,
  type NodeId,
  type NodeTelemetry,
} from './colony3d/types';
import type { CommunityNodeRow } from './useCommunityQuery';

const loadColonyScene = () =>
  import('./colony3d/ColonyScene3D').then((m) => ({ default: m.ColonyScene3D }));

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export interface ActiveCommunityFlow {
  id: string;
  fromNodeKey: string;
  toNodeKey: string;
  kw: number;
  kind: 'sharing' | 'received' | 'grid' | 'ev';
  label: string;
}

export interface Colony3DCardProps {
  mode: 'full' | 'compact';
  nodes: CommunityNodeRow[];
  flows: ActiveCommunityFlow[];
  focusedNeighbourNodeId?: NodeId | null;
  onShareWithNeighbour?: (neighbourId: string, neighbourName: string) => void;
  onAskNeighbour?: (neighbourId: string, neighbourName: string) => void;
  onSelectBuildingExternal?: (nodeId: NodeId | null) => void;
}

const LIQUID_GLASS_STYLE: React.CSSProperties = {
  background:
    'linear-gradient(150deg, rgba(255,255,255,0.14), rgba(255,255,255,0.05) 55%, rgba(18,21,29,0.42))',
  backdropFilter: 'blur(18px) saturate(145%)',
  WebkitBackdropFilter: 'blur(18px) saturate(145%)',
  boxShadow:
    'inset 0 1px 0 rgba(255,255,255,0.26), inset 0 -6px 14px rgba(0,0,0,0.16), 0 8px 22px rgba(0,0,0,0.34)',
};

const LIQUID_GLASS_ACTIVE_STYLE: React.CSSProperties = {
  background:
    'linear-gradient(150deg, rgba(255,255,255,0.24), rgba(255,255,255,0.10) 60%, rgba(255,255,255,0.06))',
  backdropFilter: 'blur(18px) saturate(150%)',
  WebkitBackdropFilter: 'blur(18px) saturate(150%)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.42), 0 8px 22px rgba(0,0,0,0.32)',
};

function describeFlow(flow: ColonyFlow, names: Record<NodeId, string>): string {
  const from = names[flow.from] ?? flow.from;
  const to = names[flow.to] ?? flow.to;
  return `${from} → ${to} (${flow.kw.toFixed(1)} kW)`;
}

function mapNodeKeyToId(key: string): NodeId {
  if (key === 'ev-maple' || key === 'ev-a') return 'ev-a';
  if (key === 'ev-palm' || key === 'ev-b') return 'ev-b';
  if (key === 'grid') return 'grid';
  if (key.startsWith('house-')) return key as NodeId;
  return 'house-3';
}

export function Colony3DCard({
  mode,
  nodes,
  flows,
  focusedNeighbourNodeId = null,
  onShareWithNeighbour,
  onAskNeighbour,
  onSelectBuildingExternal,
}: Colony3DCardProps) {
  const isCompact = mode === 'compact';
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [inView, setInView] = useState(true);
  const [tabHidden, setTabHidden] = useState(
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const [expanded, setExpanded] = useState(false);
  const [liveFlowsOpen, setLiveFlowsOpen] = useState(!isCompact);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<NodeId | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<NodeId | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);

  const [showFlows, setShowFlows] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showAmbientFlows, setShowAmbientFlows] = useState(true);
  const [lightMode, setLightMode] = useState<LightMode>('day');
  // Bumping this remounts the WebGL canvas and re-imports the scene chunk
  // (React.lazy caches a failed import, so a fresh lazy() is needed on retry).
  const [sceneKey, setSceneKey] = useState(0);
  const [webglOk, setWebglOk] = useState<boolean>(() => detectWebGLSupport());
  const LazyColonyScene3D = useMemo(() => lazy(loadColonyScene), [sceneKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const restartScene = () => {
    setWebglOk(detectWebGLSupport());
    setSceneKey((k) => k + 1);
  };

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        setInView(entry.isIntersecting);
      },
      { rootMargin: '160px 0px', threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const liveFlows = useMemo<ColonyFlow[]>(() => {
    return flows.map((f) => ({
      id: f.id,
      type:
        f.kind === 'sharing'
          ? 'share'
          : f.kind === 'received'
            ? 'receive'
            : f.kind === 'ev'
              ? 'ev'
              : 'grid-import',
      from: mapNodeKeyToId(f.fromNodeKey),
      to: mapNodeKeyToId(f.toNodeKey),
      kw: f.kw,
      status: 'active',
      label: f.label,
    }));
  }, [flows]);

  const { telemetryById, nodeNames } = useMemo(() => {
    const telemetry = {} as Record<NodeId, NodeTelemetry>;
    const names = {} as Record<NodeId, string>;

    const byKey = new Map<NodeId, CommunityNodeRow>();
    for (const n of nodes) {
      byKey.set(mapNodeKeyToId(n.node_key), n);
    }

    for (const h of DEFAULT_COLONY_LAYOUT.houses) {
      const dbNode = byKey.get(h.id);
      const displayName = h.isMyHouse
        ? 'My Home'
        : dbNode?.owner_name
          ? `${dbNode.owner_name} (${dbNode.label})`
          : dbNode?.label || h.defaultName;
      names[h.id] = displayName;

      const solarKw = dbNode ? dbNode.live_kw : Number((h.solarKwp * 0.45).toFixed(1));
      const homeUseKw = 1.4;
      const batteryPct = dbNode?.battery_percent ?? 72;

      const outFlow = liveFlows.find((f) => f.from === h.id && f.type !== 'ambient');
      const inFlow = liveFlows.find((f) => f.to === h.id && f.type !== 'ambient');

      let statusText = 'Idle';
      if (outFlow) {
        statusText = `Sharing ${outFlow.kw.toFixed(1)} kW`;
      } else if (inFlow) {
        statusText = `Receiving ${inFlow.kw.toFixed(1)} kW`;
      } else if (solarKw > homeUseKw + 0.1) {
        statusText = `Extra ${(solarKw - homeUseKw).toFixed(1)} kW solar`;
      } else if (homeUseKw > solarKw + 0.1) {
        statusText = `Needs ${(homeUseKw - solarKw).toFixed(1)} kW`;
      }

      telemetry[h.id] = {
        id: h.id,
        name: displayName,
        kind: 'house',
        isMyHouse: h.isMyHouse,
        solarKw,
        homeUseKw,
        batteryPct,
        statusText,
        neighbourId: h.neighbourId,
      };
    }

    for (const ev of DEFAULT_COLONY_LAYOUT.evStations) {
      const dbNode = byKey.get(ev.id);
      const chargingKw = dbNode ? dbNode.live_kw : ev.id === 'ev-a' ? 14.8 : 7.4;
      const carsCharging = ev.id === 'ev-a' ? 3 : 2;
      const label = dbNode?.label || ev.name;
      names[ev.id] = label;
      telemetry[ev.id] = {
        id: ev.id,
        name: label,
        kind: 'ev',
        carsCharging,
        chargingKw,
        statusText: `Charging ${carsCharging} cars at ${chargingKw.toFixed(1)} kW`,
      };
    }

    const gridNode = byKey.get('grid');
    const gridImport = gridNode?.live_kw ?? 0;
    names.grid = 'Grid Substation';
    telemetry.grid = {
      id: 'grid',
      name: 'Grid Substation',
      kind: 'grid',
      gridImportKw: gridImport,
      gridExportKw: 0,
      statusText: gridImport > 0.05 ? `Supplying ${gridImport.toFixed(1)} kW to colony` : 'Balanced',
    };

    return { telemetryById: telemetry, nodeNames: names };
  }, [nodes, liveFlows]);

  const handleSelectNode = (id: NodeId | null) => {
    setSelectedNodeId(id);
    onSelectBuildingExternal?.(id);
  };

  const triggerPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraNonce((n) => n + 1);
    if (preset === 'overview') {
      handleSelectNode(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      handleSelectNode(null);
    } else if (e.key === '1') {
      triggerPreset('overview');
    } else if (e.key === '2') {
      triggerPreset('my-house');
    } else if (e.key === '3') {
      triggerPreset('ev-stations');
    } else if (e.key === '4') {
      triggerPreset('grid');
    }
  };

  const primaryFlows = useMemo(
    () => liveFlows.filter((f) => f.type !== 'ambient').sort((a, b) => b.kw - a.kw),
    [liveFlows]
  );

  const captionText = useMemo(() => {
    if (primaryFlows.length > 0 && primaryFlows[0]) {
      return primaryFlows[0].label || describeFlow(primaryFlows[0], nodeNames);
    }
    const anyAmbient = liveFlows.find((f) => f.type === 'ambient');
    if (anyAmbient && showAmbientFlows) {
      return describeFlow(anyAmbient, nodeNames);
    }
    return 'No energy is moving right now';
  }, [primaryFlows, liveFlows, showAmbientFlows, nodeNames]);

  const hoveredTelemetry = hoveredNodeId ? telemetryById[hoveredNodeId] : null;
  const selectedTelemetry = selectedNodeId ? telemetryById[selectedNodeId] : null;
  const stepDate = useMemo(() => new Date(), []);

  const viewportHeightStyle: React.CSSProperties = isCompact
    ? { height: expanded ? 640 : 360 }
    : { height: 'clamp(420px, 62vh, 720px)' };

  const cycleLightMode = () => {
    setLightMode((m) => (m === 'day' ? 'midday' : m === 'midday' ? 'night' : 'day'));
  };

  return (
    <section
      ref={containerRef}
      aria-label={isCompact ? 'Live colony view' : 'Community Share 3D colony view'}
      className="glass-panel rounded-[26px] border border-white/10 overflow-hidden shadow-[0_14px_32px_rgba(0,0,0,0.38)]"
    >
      {isCompact && (
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-white">Live colony view</h2>
            <p className="text-xs text-neutral-400">
              See your shares, asks, and EV charging travel along the real street wires.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {expanded ? 'Compact' : 'Expand'}
          </button>
        </div>
      )}

      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseMove={(e) => {
          const rect = stageRef.current?.getBoundingClientRect();
          if (!rect) return;
          setPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }}
        onMouseLeave={() => {
          setPointerPos(null);
          setHoveredNodeId(null);
        }}
        style={viewportHeightStyle}
        className="relative w-full bg-[#11141a] outline-none focus-visible:ring-2 focus-visible:ring-white/80 transition-[height] duration-300"
      >
        {/* Top-left camera preset toolbar */}
        <div className="pointer-events-auto absolute left-3 top-3 z-20 flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'my-house', label: 'My Home' },
              { id: 'ev-maple', label: 'EV Maple' },
              { id: 'ev-palm', label: 'EV Palm' },
              ...(!isCompact ? [{ id: 'grid', label: 'Grid' }] : []),
            ] as Array<{ id: CameraPreset; label: string }>
          ).map((btn) => {
            const isActive = cameraPreset === btn.id && !selectedNodeId;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => triggerPreset(btn.id)}
                aria-pressed={isActive}
                style={isActive ? LIQUID_GLASS_ACTIVE_STYLE : LIQUID_GLASS_STYLE}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'border border-white/80 text-white'
                    : 'border border-white/18 text-white/85 hover:text-white hover:border-white/35'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => triggerPreset('overview')}
            title="Reset view"
            style={LIQUID_GLASS_STYLE}
            className="inline-flex items-center gap-1 rounded-full border border-white/18 px-3 py-1 text-xs font-medium text-white/85 hover:text-white hover:border-white/35 transition-all cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        {/* Top-right toggles (full mode) */}
        {!isCompact && (
          <div className="pointer-events-auto absolute right-3 top-3 z-20 flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowFlows((v) => !v)}
              aria-pressed={showFlows}
              style={showFlows ? LIQUID_GLASS_ACTIVE_STYLE : LIQUID_GLASS_STYLE}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                showFlows
                  ? 'border border-white/75 text-white'
                  : 'border border-white/18 text-white/65 hover:text-white'
              }`}
            >
              Flows
            </button>
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              aria-pressed={showLabels}
              style={showLabels ? LIQUID_GLASS_ACTIVE_STYLE : LIQUID_GLASS_STYLE}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                showLabels
                  ? 'border border-white/75 text-white'
                  : 'border border-white/18 text-white/65 hover:text-white'
              }`}
            >
              Labels
            </button>
            <button
              type="button"
              onClick={() => setShowAmbientFlows((v) => !v)}
              aria-pressed={showAmbientFlows}
              style={showAmbientFlows ? LIQUID_GLASS_ACTIVE_STYLE : LIQUID_GLASS_STYLE}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                showAmbientFlows
                  ? 'border border-white/75 text-white'
                  : 'border border-white/18 text-white/65 hover:text-white'
              }`}
            >
              Neighbours&apos; flows
            </button>
            <button
              type="button"
              onClick={cycleLightMode}
              style={LIQUID_GLASS_STYLE}
              className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-white/90 hover:text-white hover:border-white/40 transition-all cursor-pointer"
            >
              {lightMode === 'night' ? (
                <Moon className="h-3 w-3 text-blue-300" />
              ) : lightMode === 'midday' ? (
                <Sunset className="h-3 w-3 text-orange-300" />
              ) : (
                <Sun className="h-3 w-3 text-amber-300" />
              )}
              Light: {lightMode === 'day' ? 'Day' : lightMode === 'midday' ? 'Mid Day' : 'Night'}
            </button>
          </div>
        )}

        {/* Hover Tooltip (follows cursor with dark frosted glass for readability) */}
        {hoveredTelemetry && (() => {
          const stageW = stageRef.current?.clientWidth ?? 800;
          const stageH = stageRef.current?.clientHeight ?? 500;
          const rawX = pointerPos ? pointerPos.x + 16 : stageW / 2;
          const rawY = pointerPos ? pointerPos.y - 16 : 56;
          const clampedLeft = Math.max(12, Math.min(rawX, stageW - 248));
          const clampedTop = Math.max(52, Math.min(rawY, stageH - 110));
          return (
            <div
              style={{
                left: clampedLeft,
                top: clampedTop,
                background: 'rgba(16, 18, 24, 0.88)',
                backdropFilter: 'blur(18px) saturate(150%)',
                WebkitBackdropFilter: 'blur(18px) saturate(150%)',
                boxShadow: '0 12px 32px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.16)',
              }}
              className="pointer-events-none absolute z-30 w-max max-w-[240px] rounded-2xl border border-white/20 px-3.5 py-2.5 text-xs text-white"
            >
              <div className="font-semibold text-white">{hoveredTelemetry.name}</div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-200 tabular-nums">
                {hoveredTelemetry.kind === 'house' && (
                  <>
                    <span>Solar {hoveredTelemetry.solarKw?.toFixed(1)} kW</span>
                    <span>Use {hoveredTelemetry.homeUseKw?.toFixed(1)} kW</span>
                    <span>Battery {Math.round(hoveredTelemetry.batteryPct ?? 0)}%</span>
                  </>
                )}
                {hoveredTelemetry.kind === 'ev' && (
                  <>
                    <span>{hoveredTelemetry.carsCharging} cars charging</span>
                    <span>{hoveredTelemetry.chargingKw?.toFixed(1)} kW</span>
                  </>
                )}
                {hoveredTelemetry.kind === 'grid' && <span>{hoveredTelemetry.statusText}</span>}
              </div>
              <div className="mt-1 text-[11px] text-emerald-300/90">{hoveredTelemetry.statusText}</div>
            </div>
          );
        })()}

        {/* 3D Canvas, or EnergyMaps 2D schematic fallback when WebGL is unavailable / fails */}
        <ColonyErrorBoundary
            key={sceneKey}
            onRetry={restartScene}
            flows={liveFlows}
            telemetryById={telemetryById}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
            showFlows={showFlows}
            showAmbientFlows={showAmbientFlows}
            reducedMotion={reducedMotion}
        >
          {webglOk ? (
            <Suspense
              fallback={
                <ColonyFallback2D
                  flows={liveFlows}
                  telemetryById={telemetryById}
                  selectedNodeId={selectedNodeId}
                  onSelectNode={handleSelectNode}
                  showFlows={showFlows}
                  showAmbientFlows={showAmbientFlows}
                  reducedMotion={reducedMotion}
                  message="Preparing 3D colony view…"
                />
              }
            >
              <LazyColonyScene3D
                onWebGLContextLost={() => setWebglOk(false)}
                flows={liveFlows}
                telemetryById={telemetryById}
                selectedNodeId={selectedNodeId}
                focusedNeighbourNodeId={focusedNeighbourNodeId}
                onSelectNode={handleSelectNode}
                onHoverNode={setHoveredNodeId}
                showFlows={showFlows}
                showLabels={showLabels}
                showAmbientFlows={showAmbientFlows}
                lightMode={lightMode}
                quality="high"
                cameraPreset={cameraPreset}
                cameraRequestNonce={cameraNonce}
                paused={!inView || tabHidden}
                reducedMotion={reducedMotion}
                date={stepDate}
                latDeg={12.9716}
                lonDeg={77.5946}
              />
            </Suspense>
          ) : (
            <div className="relative h-full w-full">
              <ColonyFallback2D
                flows={liveFlows}
                telemetryById={telemetryById}
                selectedNodeId={selectedNodeId}
                onSelectNode={handleSelectNode}
                showFlows={showFlows}
                showAmbientFlows={showAmbientFlows}
                reducedMotion={reducedMotion}
                message="3D view is paused on this device."
              />
              <button
                type="button"
                onClick={restartScene}
                className="absolute right-3 top-14 z-30 rounded-full border border-white/15 bg-[#12151d]/85 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                Retry 3D
              </button>
            </div>
          )}
        </ColonyErrorBoundary>

        {/* Bottom caption bar + Legend chips (liquid glass) */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div
            style={LIQUID_GLASS_STYLE}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/20 px-3.5 py-1.5 text-xs text-white"
          >
            <Activity className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>{captionText}</span>
          </div>

          {!isCompact && (
            <div
              style={LIQUID_GLASS_STYLE}
              className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-full border border-white/20 px-3.5 py-1.5 text-[11px] text-white/90"
            >
              {[
                { label: 'Sharing', color: FLOW_COLORS.share },
                { label: 'Received', color: FLOW_COLORS.receive },
                { label: 'Grid', color: FLOW_COLORS['grid-export'] },
                { label: 'EV stations', color: FLOW_COLORS.ev },
                { label: 'Waiting', color: FLOW_COLORS.pending },
              ].map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inline Detail Strip when a building/station/grid is selected */}
      {selectedTelemetry && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-white/[0.03] px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">{selectedTelemetry.name}</span>
              <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[11px] text-neutral-300">
                {selectedTelemetry.statusText}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-neutral-400 tabular-nums">
              {selectedTelemetry.kind === 'house' && (
                <>
                  <span>Solar: {selectedTelemetry.solarKw?.toFixed(1)} kW</span>
                  <span>Home use: {selectedTelemetry.homeUseKw?.toFixed(1)} kW</span>
                  <span>Battery: {Math.round(selectedTelemetry.batteryPct ?? 0)}%</span>
                </>
              )}
              {selectedTelemetry.kind === 'ev' && (
                <>
                  <span>Cars charging: {selectedTelemetry.carsCharging}</span>
                  <span>Load: {selectedTelemetry.chargingKw?.toFixed(1)} kW</span>
                </>
              )}
              {selectedTelemetry.kind === 'grid' && (
                <>
                  <span>Import: {(selectedTelemetry.gridImportKw ?? 0).toFixed(1)} kW</span>
                  <span>Export: {(selectedTelemetry.gridExportKw ?? 0).toFixed(1)} kW</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedTelemetry.kind === 'house' &&
              !selectedTelemetry.isMyHouse &&
              selectedTelemetry.neighbourId && (
                <>
                  {onShareWithNeighbour && (
                    <button
                      type="button"
                      onClick={() =>
                        onShareWithNeighbour(selectedTelemetry.neighbourId!, selectedTelemetry.name)
                      }
                      className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
                    >
                      Share with {selectedTelemetry.name.split(' ')[0]}
                    </button>
                  )}
                  {onAskNeighbour && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskNeighbour(selectedTelemetry.neighbourId!, selectedTelemetry.name)
                      }
                      className="rounded-full border border-white/20 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
                    >
                      Ask {selectedTelemetry.name.split(' ')[0]} for energy
                    </button>
                  )}
                </>
              )}
            <button
              type="button"
              onClick={() => handleSelectNode(null)}
              className="rounded-full border border-white/12 px-3 py-1.5 text-xs text-neutral-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Live Flows text list */}
      <div className="border-t border-white/10 px-5 py-3">
        <button
          type="button"
          onClick={() => setLiveFlowsOpen((v) => !v)}
          aria-expanded={liveFlowsOpen}
          className="flex w-full items-center justify-between text-left text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            Live flows ({primaryFlows.length})
          </span>
          {liveFlowsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {liveFlowsOpen && (
          <ul className="mt-2.5 space-y-1.5 text-xs text-neutral-300">
            {primaryFlows.length === 0 ? (
              <li className="text-neutral-500">No active energy flows right now.</li>
            ) : (
              primaryFlows.map((flow) => (
                <li key={flow.id} className="flex items-center gap-2">
                  {flow.type === 'share' ? (
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" style={{ color: FLOW_COLORS.share }} />
                  ) : flow.type === 'receive' ? (
                    <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" style={{ color: FLOW_COLORS.receive }} />
                  ) : flow.type === 'ev' ? (
                    <Car className="h-3.5 w-3.5 shrink-0" style={{ color: FLOW_COLORS.ev }} />
                  ) : (
                    <Zap className="h-3.5 w-3.5 shrink-0" style={{ color: FLOW_COLORS[flow.type] }} />
                  )}
                  <span>{flow.label || describeFlow(flow, nodeNames)}</span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </section>
  );
}
