export type HouseNodeId =
  | 'house-1'
  | 'house-2'
  | 'house-3'
  | 'house-4'
  | 'house-5'
  | 'house-6'
  | 'house-7'
  | 'house-8';

export type NodeId = HouseNodeId | 'ev-a' | 'ev-b' | 'grid';

export type FlowType =
  | 'share'
  | 'receive'
  | 'grid-export'
  | 'grid-import'
  | 'ev'
  | 'pending'
  | 'ambient';

export type FlowStatus = 'starting' | 'active' | 'ending';

export interface ColonyFlow {
  id: string;
  type: FlowType;
  from: NodeId;
  to: NodeId;
  kw: number;
  status: FlowStatus;
  label: string;
  targetName?: string;
}

export type HouseStyle = 'A' | 'B' | 'C' | 'D';

export type RoofMaterialKind = 'tile' | 'slate' | 'brown' | 'concrete';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface HouseSpec {
  id: HouseNodeId;
  houseNumber: number;
  sunCircleHomeId: string;
  neighbourId: string | null; // null for My House (house-3)
  defaultName: string;
  isMyHouse: boolean;
  style: HouseStyle;
  row: 'north' | 'south';
  plotCenter: { x: number; z: number };
  plotWidth: number;
  plotDepth: number;
  footprint: { w: number; d: number; h: number };
  wallColor: string;
  roofColor: string;
  roofKind: RoofMaterialKind;
  solarKwp: number;
  panelCount: number;
  hasCar: boolean;
  carColor: string;
  hasEvCharger: boolean;
  connectionBoxPos: Vec3Tuple;
  nearestPoleId: string;
}

export interface EvStationSpec {
  id: 'ev-a' | 'ev-b';
  stationKey: 'station_maple' | 'station_palm';
  name: string;
  row: 'north' | 'south';
  plotCenter: { x: number; z: number };
  plotWidth: number;
  plotDepth: number;
  cabinetPos: Vec3Tuple;
  nearestPoleId: string;
}

export interface SubstationSpec {
  id: 'grid';
  name: string;
  plotCenter: { x: number; z: number };
  plotWidth: number;
  plotDepth: number;
  terminalPos: Vec3Tuple;
  nearestPoleId: string;
}

export interface PoleSpec {
  id: string;
  x: number;
  z: number;
  side: 'north' | 'south';
  height: number;
  hasStreetLight: boolean;
}

export interface PylonSpec {
  id: string;
  x: number;
  z: number;
  height: number;
}

export type TreeSpecies = 'broadleaf' | 'palm' | 'ornamental';

export interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotationY: number;
  species: TreeSpecies;
}

export interface HedgePlacement {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export type LightMode = 'day' | 'midday' | 'night';
export type ColonyQuality = 'low' | 'high';
export type ResolvedQuality = 'low' | 'high';
export type CameraPreset = 'overview' | 'my-house' | 'ev-stations' | 'ev-maple' | 'ev-palm' | 'grid';
export type PreviewScenarioId = 'live' | 'share-house-2' | 'extra-to-ev' | 'grid-full';

export interface NodeTelemetry {
  id: NodeId;
  name: string;
  kind: 'house' | 'ev' | 'grid';
  isMyHouse?: boolean;
  solarKw?: number;
  homeUseKw?: number;
  batteryPct?: number;
  carsCharging?: number;
  chargingKw?: number;
  gridImportKw?: number;
  gridExportKw?: number;
  statusText: string;
  neighbourId?: string | null;
}

export const FLOW_COLORS: Record<FlowType, string> = {
  share: '#fb923c', // Orange (neighbours)
  receive: '#2ee59d', // Green (received from neighbour)
  'grid-export': '#60a5fa', // Blue (grid)
  'grid-import': '#60a5fa', // Blue (grid)
  ev: '#22d3ee', // Cyan (EV stations)
  pending: '#9ca3af', // Grey (waiting)
  ambient: '#94a3b8', // Muted slate for ambient neighbour flows
};
