export const GRID_BUY_PRICE_RS = 7.0;
export const GRID_SELL_PRICE_RS = 2.8;
export const SELLER_COST_PER_KWH_RS = 2.4;
export const CO2_KG_PER_KWH = 0.72;

export type FaultMode =
  | 'none'
  | 'cable_chewed'
  | 'string_wire_chewed'
  | 'partial_shading'
  | 'dirty_panels';

export function getPriceBounds() {
  return {
    min: Number((GRID_SELL_PRICE_RS + 0.05).toFixed(2)),
    max: Number(Math.min(4.85, GRID_BUY_PRICE_RS - 0.5).toFixed(2)),
    fair: calculateCommunityPrice(10),
  };
}

export function calculateCommunityPrice(marginPct = 10): number {
  const clamped = Math.max(0, Math.min(15, marginPct));
  const raw = SELLER_COST_PER_KWH_RS * (1 + clamped / 100);
  const rounded = Math.round(raw * 20) / 20;
  return Math.max(GRID_SELL_PRICE_RS + 0.05, Math.min(GRID_BUY_PRICE_RS - 0.5, rounded));
}

export function calculateWireLossPct(kind: 'neighbour' | 'ev' | 'grid', distanceKm: number): number {
  if (kind === 'neighbour') return 0.5 + 3.0 * distanceKm;
  if (kind === 'ev') return 0.8 + 2.0 * distanceKm;
  return 1.5 + 0.3 * distanceKm;
}

export function estimateShareEarnings(kw: number, durationMin: number, priceRs: number, distanceM = 80): {
  deliveredKwh: number;
  lostKwh: number;
  earningsRs: number;
} {
  const sentKwh = kw * (durationMin / 60);
  const lossPct = calculateWireLossPct('neighbour', distanceM / 1000);
  const lostKwh = sentKwh * (lossPct / 100);
  const deliveredKwh = Math.max(0, sentKwh - lostKwh);
  return {
    deliveredKwh,
    lostKwh,
    earningsRs: deliveredKwh * priceRs,
  };
}

export function estimateAskSavings(kw: number, durationMin: number, priceRs: number, distanceM = 80): {
  deliveredKwh: number;
  payRs: number;
  saveRs: number;
} {
  const { deliveredKwh, earningsRs } = estimateShareEarnings(kw, durationMin, priceRs, distanceM);
  const saveRs = deliveredKwh * Math.max(0, GRID_BUY_PRICE_RS - priceRs);
  return { deliveredKwh, payRs: earningsRs, saveRs };
}

export function computeMaxGiveableKw(params: {
  solarKw: number;
  homeKw: number;
  batteryPercent: number;
  reservePercent: number;
  batteryCapacityKwh: number;
  maxDischargeKw?: number;
}): number {
  const {
    solarKw,
    homeKw,
    batteryPercent,
    reservePercent,
    batteryCapacityKwh,
    maxDischargeKw = 4.0,
  } = params;
  const extraSolar = Math.max(0, solarKw - homeKw);
  const usableBatteryKwh = (Math.max(0, batteryPercent - reservePercent) / 100) * batteryCapacityKwh;
  const grossBatteryKw = Math.min(maxDischargeKw, usableBatteryKwh);
  const deficitKw = Math.max(0, homeKw - solarKw);
  const availableBatteryKw = Math.max(0, grossBatteryKw - Math.min(deficitKw, grossBatteryKw));
  return Number((extraSolar + availableBatteryKw).toFixed(1));
}

export function applyFaultModifier(expectedKw: number, fault: FaultMode): number {
  switch (fault) {
    case 'cable_chewed':
      return 0;
    case 'string_wire_chewed':
      return Number((expectedKw * 0.5).toFixed(2));
    case 'partial_shading':
      return Number((expectedKw * 0.55).toFixed(2));
    case 'dirty_panels':
      return Number((expectedKw * 0.8).toFixed(2));
    default:
      return expectedKw;
  }
}

export interface PriorityAllocation {
  solarKw: number;
  homeKw: number;
  toHomeKw: number;
  toBatteryKw: number;
  fromBatteryKw: number;
  toNeighboursKw: number;
  toGridKw: number;
  fromGridKw: number;
  reducedKw: number;
  batteryPercent: number;
  energyLossKwh: number;
  narrative: string;
}

export function allocateSolarPriority(input: {
  solarKw: number;
  homeKw: number;
  batteryPercent: number;
  batteryCapacityKwh: number;
  reservePercent: number;
  shareWithNeighbours: boolean;
  sendToGrid: boolean;
  neighboursTotalNeedKw: number;
  neighboursActiveCount: number;
  maxChargeKw?: number;
  maxExportKw?: number;
  maxShareKw?: number;
}): PriorityAllocation {
  const maxChargeKw = input.maxChargeKw ?? 3.5;
  const maxExportKw = input.maxExportKw ?? 5.0;
  const maxShareKw = input.maxShareKw ?? 3.0;

  const toHomeKw = Math.min(input.solarKw, input.homeKw);
  let remainingSolar = Math.max(0, input.solarKw - toHomeKw);
  const homeDeficit = Math.max(0, input.homeKw - toHomeKw);

  let fromBatteryKw = 0;
  let fromGridKw = 0;
  if (homeDeficit > 0) {
    const usableKwh =
      (Math.max(0, input.batteryPercent - input.reservePercent) / 100) * input.batteryCapacityKwh;
    fromBatteryKw = Math.min(homeDeficit, usableKwh * 2, 4.0);
    fromGridKw = Math.max(0, homeDeficit - fromBatteryKw);
  }

  const batterySpaceKwh = ((100 - input.batteryPercent) / 100) * input.batteryCapacityKwh;
  const toBatteryKw =
    remainingSolar > 0 && batterySpaceKwh > 0.05
      ? Math.min(remainingSolar, maxChargeKw, batterySpaceKwh * 2)
      : 0;
  remainingSolar = Math.max(0, remainingSolar - toBatteryKw);

  const toNeighboursKw =
    input.shareWithNeighbours && remainingSolar > 0 && input.neighboursTotalNeedKw > 0
      ? Math.min(remainingSolar, input.neighboursTotalNeedKw, maxShareKw)
      : 0;
  remainingSolar = Math.max(0, remainingSolar - toNeighboursKw);

  const toGridKw =
    input.sendToGrid && remainingSolar > 0 ? Math.min(remainingSolar, maxExportKw) : 0;
  remainingSolar = Math.max(0, remainingSolar - toGridKw);

  const reducedKw = remainingSolar;
  const energyLossKwh = Number((toGridKw * 0.045 * 2.5).toFixed(2));

  const parts: string[] = [
    `Your panels are generating ${input.solarKw.toFixed(1)} kW.`,
    `Home use is ${input.homeKw.toFixed(1)} kW.`,
  ];
  if (toBatteryKw > 0.05) {
    parts.push(`Charging battery at ${toBatteryKw.toFixed(1)} kW (${Math.round(input.batteryPercent)}%).`);
  } else if (fromBatteryKw > 0.05) {
    parts.push(`Battery is supplying ${fromBatteryKw.toFixed(1)} kW (${Math.round(input.batteryPercent)}%).`);
  }
  if (toNeighboursKw > 0.05) {
    parts.push(
      `${toNeighboursKw.toFixed(1)} kW is powering ${Math.max(1, input.neighboursActiveCount)} neighbours.`
    );
  } else if (toGridKw > 0.05) {
    parts.push(`Exporting ${toGridKw.toFixed(1)} kW to the local grid.`);
  }

  return {
    solarKw: input.solarKw,
    homeKw: input.homeKw,
    toHomeKw,
    toBatteryKw,
    fromBatteryKw,
    toNeighboursKw,
    toGridKw,
    fromGridKw,
    reducedKw,
    batteryPercent: input.batteryPercent,
    energyLossKwh,
    narrative: parts.join(' '),
  };
}
