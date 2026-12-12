/**
 * Code-drawn 2D SVG schematic fallback for Colony 3D when WebGL is unavailable.
 * Generated directly from the exact same layout, network graph, and live flows data.
 */

import React, { useMemo } from 'react';
import { COLONY_BOUNDS, DEFAULT_COLONY_LAYOUT } from './layout';
import { buildColonyNetwork, routeBetween } from './network';
import {
  FLOW_COLORS,
  type ColonyFlow,
  type NodeId,
  type NodeTelemetry,
} from './types';

export interface ColonyFallback2DProps {
  flows: ColonyFlow[];
  telemetryById: Record<NodeId, NodeTelemetry>;
  selectedNodeId: NodeId | null;
  onSelectNode: (id: NodeId | null) => void;
  showFlows?: boolean;
  showAmbientFlows?: boolean;
  reducedMotion?: boolean;
  message?: string;
}

export const ColonyFallback2D: React.FC<ColonyFallback2DProps> = ({
  flows,
  telemetryById,
  selectedNodeId,
  onSelectNode,
  showFlows = true,
  showAmbientFlows = true,
  reducedMotion = false,
  message = '3D view is not available on this device.',
}) => {
  const layout = DEFAULT_COLONY_LAYOUT;
  const network = useMemo(() => buildColonyNetwork(layout), [layout]);

  const visibleFlows = useMemo(() => {
    if (!showFlows) return [];
    return flows.filter((f) => showAmbientFlows || f.type !== 'ambient');
  }, [flows, showFlows, showAmbientFlows]);

  const routed = useMemo(() => {
    return visibleFlows
      .map((flow) => {
        const route = routeBetween(network, flow.from, flow.to, 2.0);
        if (!route || route.points.length < 2) return null;
        const pathD = route.points
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.z.toFixed(1)}`)
          .join(' ');
        return { flow, pathD, mid: route.midpoint };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [visibleFlows, network]);

  return (
    <div
      data-slot="colony-fallback-2d"
      className="relative flex h-full w-full flex-col items-center justify-center bg-[#14171c] p-3"
    >
      <div className="mb-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] text-neutral-300">
        {message}
      </div>

      <svg
        viewBox={`${-COLONY_BOUNDS.halfW - 6} ${-COLONY_BOUNDS.halfD - 6} ${COLONY_BOUNDS.slabWidth + 12} ${COLONY_BOUNDS.slabDepth + 12}`}
        className="h-full w-full max-h-full"
        role="img"
        aria-label="2D Colony schematic showing live energy flows"
      >
        {/* Grass slab */}
        <rect
          x={-COLONY_BOUNDS.halfW}
          y={-COLONY_BOUNDS.halfD}
          width={COLONY_BOUNDS.slabWidth}
          height={COLONY_BOUNDS.slabDepth}
          rx={COLONY_BOUNDS.cornerRadius}
          fill="#2f4729"
          stroke="#4a7a3a"
          strokeWidth={1.2}
        />

        {/* Central road */}
        <rect
          x={-COLONY_BOUNDS.halfW}
          y={-5}
          width={COLONY_BOUNDS.slabWidth}
          height={10}
          fill="#2d3138"
        />
        <line
          x1={-COLONY_BOUNDS.halfW}
          y1={0}
          x2={COLONY_BOUNDS.halfW}
          y2={0}
          stroke="#9ca3af"
          strokeWidth={0.5}
          strokeDasharray="4 4"
        />

        {/* Physical wires */}
        {network.edges.map((edge, idx) => {
          const a = network.nodes.get(edge.from);
          const b = network.nodes.get(edge.to);
          if (!a || !b || edge.kind === 'transmission') return null;
          return (
            <line
              key={idx}
              x1={a.pos.x}
              y1={a.pos.z}
              x2={b.pos.x}
              y2={b.pos.z}
              stroke="#64748b"
              strokeWidth={0.45}
              opacity={0.65}
            />
          );
        })}

        {/* Poles */}
        {layout.poles.map((p) => (
          <circle key={p.id} cx={p.x} cy={p.z} r={0.9} fill="#cbd5e1" />
        ))}

        {/* Substation */}
        <g
          onClick={() => onSelectNode('grid')}
          className="cursor-pointer"
        >
          <rect
            x={layout.substation.plotCenter.x - 10}
            y={layout.substation.plotCenter.z - 9}
            width={20}
            height={18}
            rx={2}
            fill="#1e293b"
            stroke={selectedNodeId === 'grid' ? '#ffffff' : '#60a5fa'}
            strokeWidth={selectedNodeId === 'grid' ? 1.4 : 0.8}
          />
          <text
            x={layout.substation.plotCenter.x}
            y={layout.substation.plotCenter.z + 1}
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize={3.2}
            fontWeight="600"
          >
            Grid
          </text>
        </g>

        {/* EV Stations */}
        {layout.evStations.map((ev) => (
          <g
            key={ev.id}
            onClick={() => onSelectNode(ev.id)}
            className="cursor-pointer"
          >
            <rect
              x={ev.plotCenter.x - 10}
              y={ev.plotCenter.z - 6}
              width={20}
              height={12}
              rx={2}
              fill="#162b33"
              stroke={selectedNodeId === ev.id ? '#ffffff' : '#22d3ee'}
              strokeWidth={selectedNodeId === ev.id ? 1.4 : 0.8}
            />
            <text
              x={ev.plotCenter.x}
              y={ev.plotCenter.z + 1}
              textAnchor="middle"
              fill="#cffafe"
              fontSize={3.0}
              fontWeight="600"
            >
              {ev.id === 'ev-a' ? 'EV Maple' : 'EV Palm'}
            </text>
          </g>
        ))}

        {/* 8 Houses */}
        {layout.houses.map((h) => {
          const isSel = selectedNodeId === h.id;
          const label = telemetryById[h.id]?.name || h.defaultName;
          return (
            <g
              key={h.id}
              onClick={() => onSelectNode(h.id)}
              className="cursor-pointer"
            >
              <rect
                x={h.plotCenter.x - h.footprint.w / 2}
                y={h.plotCenter.z - h.footprint.d / 2}
                width={h.footprint.w}
                height={h.footprint.d}
                rx={1.5}
                fill={h.isMyHouse ? '#26323d' : '#1f242c'}
                stroke={isSel ? '#fb923c' : h.isMyHouse ? '#ffffff' : '#64748b'}
                strokeWidth={isSel || h.isMyHouse ? 1.2 : 0.7}
              />
              <text
                x={h.plotCenter.x}
                y={h.plotCenter.z + 1}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize={2.9}
                fontWeight="600"
              >
                {h.isMyHouse ? 'My Home' : `H${h.houseNumber}`}
              </text>
              <title>{label}</title>
            </g>
          );
        })}

        {/* Animated flows */}
        {routed.map(({ flow, pathD, mid }) => (
          <g key={flow.id}>
            <path
              d={pathD}
              fill="none"
              stroke={FLOW_COLORS[flow.type]}
              strokeWidth={flow.type === 'ambient' ? 0.9 : 1.8}
              opacity={flow.type === 'ambient' ? 0.45 : 0.95}
              strokeDasharray={flow.type === 'pending' ? '2.5 2.5' : '4 3'}
            >
              {!reducedMotion && (
                <animate
                  attributeName="stroke-dashoffset"
                  from="14"
                  to="0"
                  dur={flow.type === 'pending' ? '1.8s' : '0.8s'}
                  repeatCount="indefinite"
                />
              )}
            </path>
            {flow.type !== 'ambient' && flow.label && (
              <text
                x={mid.x}
                y={mid.z - 2.2}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={2.8}
                fontWeight="700"
              >
                {flow.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
};
