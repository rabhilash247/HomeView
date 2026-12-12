/**
 * Physical electrical network graph for the 3D Colony.
 * Connects poles along north & south footpaths, cross-road links at x=0 and x=-78,
 * service drops to every house connection box, EV station cabinets, transformer, and west pylons.
 */

import type { ColonyLayout } from './layout';
import type { NodeId, Vec3Tuple } from './types';

export interface NetworkNode {
  id: string;
  pos: Vec3Tuple;
  kind: 'pole' | 'house' | 'ev' | 'grid' | 'pylon';
}

export interface NetworkEdge {
  from: string;
  to: string;
  length: number;
  sagRatio: number; // default 0.03 (3% of horizontal span)
  kind: 'overhead' | 'crossroad' | 'drop' | 'transmission';
}

export interface ColonyNetwork {
  nodes: Map<string, NetworkNode>;
  adjacency: Map<string, Array<{ to: string; edge: NetworkEdge }>>;
  edges: NetworkEdge[];
}

export function dist3(a: Vec3Tuple, b: Vec3Tuple): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Samples a parabolic/catenary wire curve between p0 and p1 with sag = sagRatio * horizontalSpan.
 * Default stepMeters = 0.5 m.
 */
export function sampleCatenary(
  p0: Vec3Tuple,
  p1: Vec3Tuple,
  sagRatio = 0.03,
  stepMeters = 0.5
): Vec3Tuple[] {
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  const horizSpan = Math.sqrt(dx * dx + dz * dz);
  const length = dist3(p0, p1);
  const sag = horizSpan * sagRatio;
  const segments = Math.max(2, Math.ceil(length / Math.max(0.1, stepMeters)));

  const pts: Vec3Tuple[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Parabolic sag: 4 * t * (1 - t) peaks at 1.0 at t = 0.5
    const drop = 4 * t * (1 - t) * sag;
    pts.push({
      x: p0.x + dx * t,
      y: p0.y + (p1.y - p0.y) * t - drop,
      z: p0.z + dz * t,
    });
  }
  return pts;
}

export function buildColonyNetwork(layout: ColonyLayout): ColonyNetwork {
  const nodes = new Map<string, NetworkNode>();
  const adjacency = new Map<string, Array<{ to: string; edge: NetworkEdge }>>();
  const edges: NetworkEdge[] = [];

  const addNode = (node: NetworkNode) => {
    nodes.set(node.id, node);
    if (!adjacency.has(node.id)) adjacency.set(node.id, []);
  };

  const addEdge = (
    from: string,
    to: string,
    kind: NetworkEdge['kind'],
    sagRatio = 0.03
  ) => {
    const a = nodes.get(from);
    const b = nodes.get(to);
    if (!a || !b) return;
    const length = dist3(a.pos, b.pos);
    const edge: NetworkEdge = { from, to, length, sagRatio, kind };
    edges.push(edge);
    adjacency.get(from)!.push({ to, edge });
    adjacency.get(to)!.push({ to: from, edge: { ...edge, from: to, to: from } });
  };

  // 1. Add poles (wire attachment height at top cross-arm: height - 0.5 = 10.5 m)
  const northPoles = layout.poles.filter((p) => p.side === 'north').sort((a, b) => a.x - b.x);
  const southPoles = layout.poles.filter((p) => p.side === 'south').sort((a, b) => a.x - b.x);

  for (const p of layout.poles) {
    addNode({
      id: p.id,
      pos: { x: p.x, y: p.height - 0.5, z: p.z },
      kind: 'pole',
    });
  }

  // Overhead lines along north & south roads
  for (let i = 0; i < northPoles.length - 1; i++) {
    addEdge(northPoles[i]!.id, northPoles[i + 1]!.id, 'overhead', 0.03);
  }
  for (let i = 0; i < southPoles.length - 1; i++) {
    addEdge(southPoles[i]!.id, southPoles[i + 1]!.id, 'overhead', 0.03);
  }

  // Cross-road connections at x = -78 (index 0) and x = 0 (index 3)
  const northAtWest = northPoles.find((p) => p.x === -78);
  const southAtWest = southPoles.find((p) => p.x === -78);
  if (northAtWest && southAtWest) {
    addEdge(northAtWest.id, southAtWest.id, 'crossroad', 0.03);
  }
  const northAtCenter = northPoles.find((p) => p.x === 0);
  const southAtCenter = southPoles.find((p) => p.x === 0);
  if (northAtCenter && southAtCenter) {
    addEdge(northAtCenter.id, southAtCenter.id, 'crossroad', 0.03);
  }

  // 2. Houses -> service drops to nearest pole
  for (const h of layout.houses) {
    addNode({
      id: h.id,
      pos: { ...h.connectionBoxPos },
      kind: 'house',
    });
    addEdge(h.id, h.nearestPoleId, 'drop', 0.03);
  }

  // 3. EV Stations -> service drops to nearest pole
  for (const ev of layout.evStations) {
    addNode({
      id: ev.id,
      pos: { ...ev.cabinetPos },
      kind: 'ev',
    });
    addEdge(ev.id, ev.nearestPoleId, 'drop', 0.03);
  }

  // 4. Substation (Grid) -> drop to nearest pole + west pylons
  addNode({
    id: layout.substation.id,
    pos: { ...layout.substation.terminalPos },
    kind: 'grid',
  });
  addEdge(layout.substation.id, layout.substation.nearestPoleId, 'drop', 0.03);

  for (const pylon of layout.pylons) {
    addNode({
      id: pylon.id,
      pos: { x: pylon.x, y: pylon.height - 2.5, z: pylon.z },
      kind: 'pylon',
    });
  }
  if (layout.pylons.length >= 1) {
    addEdge(layout.substation.id, layout.pylons[0]!.id, 'transmission', 0.03);
  }
  for (let i = 0; i < layout.pylons.length - 1; i++) {
    addEdge(layout.pylons[i]!.id, layout.pylons[i + 1]!.id, 'transmission', 0.03);
  }

  return { nodes, adjacency, edges };
}

export interface RouteResult {
  nodeIds: string[];
  points: Vec3Tuple[];
  totalLength: number;
  midpoint: Vec3Tuple;
}

/**
 * Dijkstra shortest path along the real electrical wires between nodeA and nodeB.
 * Returns a 3D polyline sampled every stepMeters (default 0.5 m) including 3% sag curves.
 */
export function routeBetween(
  network: ColonyNetwork,
  nodeA: NodeId | string,
  nodeB: NodeId | string,
  stepMeters = 0.5
): RouteResult | null {
  if (!network.nodes.has(nodeA) || !network.nodes.has(nodeB)) return null;
  if (nodeA === nodeB) {
    const p = network.nodes.get(nodeA)!.pos;
    return { nodeIds: [nodeA], points: [p], totalLength: 0, midpoint: p };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; edge: NetworkEdge }>();
  const visited = new Set<string>();

  for (const id of network.nodes.keys()) dist.set(id, Infinity);
  dist.set(nodeA, 0);

  while (visited.size < network.nodes.size) {
    let current: string | null = null;
    let bestD = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < bestD) {
        bestD = d;
        current = id;
      }
    }
    if (current === null || current === nodeB) break;
    visited.add(current);

    const neighbors = network.adjacency.get(current) || [];
    for (const { to, edge } of neighbors) {
      if (visited.has(to)) continue;
      // Avoid routing local colony transfers through external transmission pylons
      if (edge.kind === 'transmission' && nodeA !== 'pylon-1' && nodeB !== 'pylon-1' && nodeA !== 'pylon-2' && nodeB !== 'pylon-2') {
        continue;
      }
      const alt = bestD + edge.length;
      if (alt < (dist.get(to) ?? Infinity)) {
        dist.set(to, alt);
        prev.set(to, { nodeId: current, edge });
      }
    }
  }

  if (!prev.has(nodeB)) return null;

  const nodeIds: string[] = [];
  const segEdges: Array<{ from: string; to: string; sagRatio: number }> = [];
  let cur: string = nodeB;
  while (cur !== nodeA) {
    nodeIds.unshift(cur);
    const p = prev.get(cur)!;
    segEdges.unshift({ from: p.nodeId, to: cur, sagRatio: p.edge.sagRatio });
    cur = p.nodeId;
  }
  nodeIds.unshift(nodeA);

  const points: Vec3Tuple[] = [];
  let longestSegLen = -1;
  let longestSegMid: Vec3Tuple = network.nodes.get(nodeA)!.pos;

  for (let s = 0; s < segEdges.length; s++) {
    const seg = segEdges[s]!;
    const p0 = network.nodes.get(seg.from)!.pos;
    const p1 = network.nodes.get(seg.to)!.pos;
    const sampled = sampleCatenary(p0, p1, seg.sagRatio, stepMeters);
    const segLen = dist3(p0, p1);
    if (segLen > longestSegLen) {
      longestSegLen = segLen;
      longestSegMid = sampled[Math.floor(sampled.length / 2)]!;
    }
    for (let i = s === 0 ? 0 : 1; i < sampled.length; i++) {
      points.push(sampled[i]!);
    }
  }

  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    totalLength += dist3(points[i - 1]!, points[i]!);
  }

  return {
    nodeIds,
    points,
    totalLength,
    midpoint: longestSegMid,
  };
}

/**
 * Samples a point along a polyline at distance `targetDist` (in metres from start).
 */
export function samplePolylineAtDistance(
  points: Vec3Tuple[],
  cumulativeLengths: number[],
  targetDist: number
): Vec3Tuple {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  if (points.length === 1 || targetDist <= 0) return points[0]!;
  const total = cumulativeLengths[cumulativeLengths.length - 1] ?? 0;
  if (targetDist >= total) return points[points.length - 1]!;

  // Binary search for segment
  let lo = 0;
  let hi = cumulativeLengths.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if ((cumulativeLengths[mid] ?? 0) <= targetDist) lo = mid;
    else hi = mid;
  }

  const segStart = cumulativeLengths[lo] ?? 0;
  const segLen = Math.max(1e-6, (cumulativeLengths[hi] ?? segStart) - segStart);
  const t = (targetDist - segStart) / segLen;
  const a = points[lo]!;
  const b = points[hi]!;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function buildCumulativeLengths(points: Vec3Tuple[]): number[] {
  const out: number[] = [0];
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    acc += dist3(points[i - 1]!, points[i]!);
    out.push(acc);
  }
  return out;
}
