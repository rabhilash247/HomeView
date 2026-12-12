import React from 'react';
import type { PriorityAllocation } from '@/lib/energyMath';

interface SolarFlowDiagramProps {
  allocation: PriorityAllocation;
  evKw: number;
}

export const SolarFlowDiagram: React.FC<SolarFlowDiagramProps> = ({ allocation, evKw }) => {
  const {
    solarKw: solarNowKw,
    toHomeKw,
    toBatteryKw,
    fromBatteryKw,
    fromGridKw,
    toGridKw,
    batteryPercent,
    energyLossKwh,
  } = allocation;

  const batteryNextSoc = Math.round(batteryPercent);
  const isBatteryFull = batteryNextSoc >= 99;
  const monogram = 'GW';
  const hasLiveInverter = false;
  const isEvCharging = evKw > 0.05;

  // Key Coordinates (SVG 800x562 matching 1190x836 house.jpg aspect ratio)
  const INV = { x: 424, y: 320 }; // GoodWe Inverter on the wall ("Gw one")
  const SOL = { x: 496, y: 157 }; // Center of solar array on roof
  const POL = { x: 224, y: 270 }; // Grid utility pole attachment
  const BAT_HW = { x: 530, y: 400 }; // Battery hardware level
  const HSE = { x: 530, y: 320 }; // House window endpoint
  const EV = { x: 200, y: 360 }; // EV car body in carport
  const solarEaveY = 210;
  const evTurnY = 338;

  // Colors matching GoodWe Monitor specification
  const SOLAR_C = '#f59e0b';
  const HOUSE_C = '#60a5fa';
  const GRID_EXPORT_C = '#f59e0b';
  const GRID_IMPORT_C = '#f87171';
  const GRID_IDLE_C = '#60a5fa';
  const BAT_CHG_C = '#818cf8';
  const BAT_DIS_C = '#34d399';
  const BAT_IDLE_C = '#34d399';
  const EV_C = '#22d3ee';

  const gridColor = toGridKw > 0 ? GRID_EXPORT_C : fromGridKw > 0 ? GRID_IMPORT_C : GRID_IDLE_C;
  const batColor = toBatteryKw > 0 ? BAT_CHG_C : fromBatteryKw > 0 ? BAT_DIS_C : BAT_IDLE_C;

  const gridSub = toGridKw > 0 ? '↑ Exporting' : fromGridKw > 0 ? '↓ Importing' : '— Standby';
  const energyLostKwh = energyLossKwh;
  const batSub = isBatteryFull
    ? '— Full'
    : toBatteryKw > 0
    ? `↑ +${toBatteryKw.toFixed(2)} kW`
    : fromBatteryKw > 0
    ? `↓ -${fromBatteryKw.toFixed(2)} kW`
    : '— Standby';

  const isGridActive = toGridKw > 0 || fromGridKw > 0;
  const isBatActive = toBatteryKw > 0 || fromBatteryKw > 0;
  const isSolarActive = solarNowKw > 0;
  const isHouseActive = toHomeKw > 0;
  const isInverterActive = isSolarActive || isGridActive || isBatActive || isHouseActive;

  // Cable Polylines
  const ptsSolar = `M ${SOL.x} ${SOL.y} L ${SOL.x} ${solarEaveY} L ${INV.x} ${solarEaveY} L ${INV.x} ${INV.y}`;
  const ptsGrid = `M ${POL.x} ${POL.y} L ${POL.x} ${INV.y} L ${INV.x} ${INV.y}`;
  const ptsHouse = `M ${INV.x} ${INV.y} L ${HSE.x} ${HSE.y}`;
  const ptsBat = `M ${INV.x} ${INV.y} L ${INV.x} ${BAT_HW.y} L ${BAT_HW.x} ${BAT_HW.y}`;
  const ptsEV = `M ${INV.x} ${INV.y} L ${INV.x} ${evTurnY} L ${EV.x} ${evTurnY} L ${EV.x} ${EV.y}`;

  // Dash properties
  const dash = 10;
  const gap = 14;
  const total = dash + gap;

  return (
    <div className="w-full flex flex-col gap-2 select-none">
      {/* Battery Full Banner */}
      {isBatteryFull && (
        <div
          role="status"
          aria-live="polite"
          className="w-full px-3.5 py-1.5 rounded-xl bg-[#10b981]/15 border border-[#10b981]/30 text-[#34d399] text-xs font-medium flex items-center gap-2 animate-fadeIn shadow-xs"
        >
          <div className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse shrink-0" />
          <span>Battery is 100% full: Extra solar is exported directly to the grid.</span>
        </div>
      )}

      {/* Main Power Flow Card */}
      <div className="relative w-full rounded-2xl bg-[#07101f] border border-slate-800 overflow-hidden shadow-2xl flex flex-col">
        {/* Top Header */}
        <div className="px-5 pt-3.5 pb-1 z-20 flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-widest uppercase text-slate-400 font-mono">
            HOME FLOW
          </span>
        </div>

        {/* 3D Isometric House Graphic (aspect ratio 800/562 matches 1190/836) */}
        <div className="relative w-full aspect-[800/562] overflow-hidden bg-[#07101f] flex items-center justify-center">
          {/* Background Render */}
          <img
            src="/assets/smart_home_power_flow.jpg"
            alt="GoodWe Power Flow House Architecture"
            className="w-full h-full object-cover object-center absolute inset-0 opacity-95 pointer-events-none"
          />

          {/* Very Subtle Ambient Shadow (Lightened so pole and grid are crisp & visible) */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 90% 85% at 58% 52%, transparent 45%, rgba(7, 16, 31, 0.35) 100%)',
            }}
          />

          {/* SVG Overlay: Perfectly Scaled Coordinates */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            viewBox="0 0 800 562"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              {/* Glow Filters */}
              <filter id="glow-amber" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#f59e0b" floodOpacity="0.8" />
              </filter>
              <filter id="glow-blue" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#60a5fa" floodOpacity="0.8" />
              </filter>
              <filter id="glow-green" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#34d399" floodOpacity="0.8" />
              </filter>
              <filter id="glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#22d3ee" floodOpacity="0.8" />
              </filter>
            </defs>

            {/* ============================================================ */}
            {/* 0. OVERHEAD ELECTRICAL UTILITY GRID POWER LINES              */}
            {/* ============================================================ */}
            <g id="overhead-utility-grid">
              {/* High Voltage Lines running from pole crossbars offscreen left */}
              {/* Line 1: Top crossbar wire */}
              <path
                d="M 216 142 Q 100 162 0 138"
                fill="none"
                stroke={isGridActive ? gridColor : '#475569'}
                strokeWidth={isGridActive ? '2.4' : '1.8'}
                strokeOpacity={isGridActive ? '0.9' : '0.6'}
              />
              {/* Line 2: Middle wire */}
              <path
                d="M 234 146 Q 115 174 0 155"
                fill="none"
                stroke={isGridActive ? gridColor : '#475569'}
                strokeWidth={isGridActive ? '2.4' : '1.8'}
                strokeOpacity={isGridActive ? '0.9' : '0.6'}
              />
              {/* Line 3: Lower crossbar wire */}
              <path
                d="M 205 172 Q 95 198 0 182"
                fill="none"
                stroke={isGridActive ? gridColor : '#475569'}
                strokeWidth={isGridActive ? '2' : '1.5'}
                strokeOpacity={isGridActive ? '0.85' : '0.55'}
              />

              {/* Insulators on crossbars */}
              <circle cx="216" cy="142" r="3" fill="#94a3b8" />
              <circle cx="234" cy="146" r="3" fill="#94a3b8" />
              <circle cx="205" cy="172" r="2.8" fill="#94a3b8" />

              {/* Pole-mounted cylindrical utility transformer */}
              <rect x="217" y="180" width="14" height="24" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1" />
              <line x1="224" y1="204" x2="224" y2="270" stroke="#334155" strokeWidth="2" />

              {/* Animated Power Pulses along overhead lines when actively exporting or importing */}
              {isGridActive && (
                <>
                  <path
                    d="M 216 142 Q 100 162 0 138"
                    fill="none"
                    stroke={gridColor}
                    strokeWidth="3.5"
                    strokeDasharray="8 12"
                    filter="url(#glow-amber)"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from={toGridKw > 0 ? '0' : '-40'}
                      to={toGridKw > 0 ? '-40' : '0'}
                      dur="1.4s"
                      repeatCount="indefinite"
                    />
                  </path>
                  <path
                    d="M 234 146 Q 115 174 0 155"
                    fill="none"
                    stroke={gridColor}
                    strokeWidth="3.5"
                    strokeDasharray="8 12"
                    filter="url(#glow-amber)"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from={toGridKw > 0 ? '0' : '-40'}
                      to={toGridKw > 0 ? '-40' : '0'}
                      dur="1.4s"
                      repeatCount="indefinite"
                    />
                  </path>
                </>
              )}

              {/* ============================================================ */}
              {/* TRANSMISSION LOSS BADGE (Positioned directly near Grid Wires) */}
              {/* ============================================================ */}
              <g id="grid-wires-transmission-loss" transform="translate(38, 108)">
                <title>Utility Grid: Transmission Line Loss ~{energyLostKwh.toFixed(2)} kWh</title>

                {/* Precision telemetry probe line touching the overhead utility wire */}
                <line
                  x1="80"
                  y1="30"
                  x2="80"
                  y2="46"
                  stroke="#f59e0b"
                  strokeWidth="1.2"
                  strokeDasharray="2.5 2"
                  strokeOpacity="0.85"
                />
                <circle cx="80" cy="46" r="3.2" fill="#f59e0b" filter="url(#glow-amber)" />

                {/* Glassmorphism Badge Body */}
                <rect
                  x="0"
                  y="0"
                  width="162"
                  height="30"
                  rx="8"
                  fill="#07101f"
                  fillOpacity="0.96"
                  stroke="#f59e0b"
                  strokeWidth="1.3"
                  filter="url(#glow-amber)"
                />
                <rect
                  x="1"
                  y="1"
                  width="160"
                  height="28"
                  rx="7"
                  fill="#0b1729"
                  fillOpacity="0.94"
                />

                {/* Pulsing Transmission Indicator */}
                <circle cx="13" cy="15" r="3.2" fill="#f59e0b">
                  <animate attributeName="opacity" values="1;0.35;1" dur="1.8s" repeatCount="indefinite" />
                </circle>

                {/* Title */}
                <text
                  x="23"
                  y="12"
                  fill="#94a3b8"
                  fontSize="7.5"
                  fontWeight="700"
                  letterSpacing="0.08em"
                  fontFamily="system-ui, sans-serif"
                >
                  TRANSMISSION LOSS
                </text>

                {/* Value */}
                <text
                  x="23"
                  y="23"
                  fill="#fbbf24"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="system-ui, sans-serif"
                >
                  ~{energyLostKwh.toFixed(2)} kWh
                  <tspan fill="#64748b" fontSize="7.5" fontWeight="500"> (grid wires)</tspan>
                </text>
              </g>
            </g>

            {/* ============================================================ */}
            {/* 1. BACKGROUND CABLE CASINGS (Dark underlying paths)          */}
            {/* ============================================================ */}
            <path d={ptsSolar} fill="none" stroke="#0a1628" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
            <path d={ptsSolar} fill="none" stroke="#162236" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" />

            <path d={ptsGrid} fill="none" stroke="#0a1628" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
            <path d={ptsGrid} fill="none" stroke="#162236" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" />

            <path d={ptsHouse} fill="none" stroke="#0a1628" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
            <path d={ptsHouse} fill="none" stroke="#162236" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" />

            <path d={ptsBat} fill="none" stroke="#0a1628" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
            <path d={ptsBat} fill="none" stroke="#162236" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" />

            <path d={ptsEV} fill="none" stroke="#0a1628" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
            <path d={ptsEV} fill="none" stroke="#162236" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" />

            {/* ============================================================ */}
            {/* 2. ACTIVE ANIMATED FLOW DASHES                               */}
            {/* ============================================================ */}

            {/* Solar Flow (SOL -> INV: from roof down to inverter) */}
            {isSolarActive ? (
              <>
                <path
                  d={ptsSolar}
                  fill="none"
                  stroke={SOLAR_C}
                  strokeWidth="8"
                  strokeOpacity="0.18"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                  filter="url(#glow-amber)"
                >
                  <animate attributeName="stroke-dashoffset" from="0" to={`-${total}`} dur="1.1s" repeatCount="indefinite" />
                </path>
                <path
                  d={ptsSolar}
                  fill="none"
                  stroke={SOLAR_C}
                  strokeWidth="2.8"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                >
                  <animate attributeName="stroke-dashoffset" from="0" to={`-${total}`} dur="1.1s" repeatCount="indefinite" />
                </path>
              </>
            ) : (
              <path d={ptsSolar} fill="none" stroke={SOLAR_C} strokeWidth="2" strokeOpacity="0.4" strokeDasharray={`${dash} ${gap}`} />
            )}

            {/* Grid Flow (POL <-> INV: exporting reverse, importing forward) */}
            {isGridActive ? (
              <>
                <path
                  d={ptsGrid}
                  fill="none"
                  stroke={gridColor}
                  strokeWidth="8"
                  strokeOpacity="0.18"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from={toGridKw > 0 ? `-${total}` : '0'}
                    to={toGridKw > 0 ? '0' : `-${total}`}
                    dur="1.2s"
                    repeatCount="indefinite"
                  />
                </path>
                <path
                  d={ptsGrid}
                  fill="none"
                  stroke={gridColor}
                  strokeWidth="2.8"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from={toGridKw > 0 ? `-${total}` : '0'}
                    to={toGridKw > 0 ? '0' : `-${total}`}
                    dur="1.2s"
                    repeatCount="indefinite"
                  />
                </path>
              </>
            ) : (
              <path d={ptsGrid} fill="none" stroke={GRID_IDLE_C} strokeWidth="2" strokeOpacity="0.4" strokeDasharray={`${dash} ${gap}`} />
            )}

            {/* House Flow (INV -> HSE: forward into house) */}
            {isHouseActive ? (
              <>
                <path
                  d={ptsHouse}
                  fill="none"
                  stroke={HOUSE_C}
                  strokeWidth="8"
                  strokeOpacity="0.18"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                  filter="url(#glow-blue)"
                >
                  <animate attributeName="stroke-dashoffset" from="0" to={`-${total}`} dur="1.2s" repeatCount="indefinite" />
                </path>
                <path
                  d={ptsHouse}
                  fill="none"
                  stroke={HOUSE_C}
                  strokeWidth="2.8"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                >
                  <animate attributeName="stroke-dashoffset" from="0" to={`-${total}`} dur="1.2s" repeatCount="indefinite" />
                </path>
              </>
            ) : (
              <path d={ptsHouse} fill="none" stroke={HOUSE_C} strokeWidth="2" strokeOpacity="0.4" strokeDasharray={`${dash} ${gap}`} />
            )}

            {/* Battery Flow (INV <-> BAT_HW: charging down/right, discharging up/left) */}
            {isBatActive ? (
              <>
                <path
                  d={ptsBat}
                  fill="none"
                  stroke={batColor}
                  strokeWidth="8"
                  strokeOpacity="0.18"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                  filter="url(#glow-green)"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from={fromBatteryKw > 0 ? `-${total}` : '0'}
                    to={fromBatteryKw > 0 ? '0' : `-${total}`}
                    dur="1.2s"
                    repeatCount="indefinite"
                  />
                </path>
                <path
                  d={ptsBat}
                  fill="none"
                  stroke={batColor}
                  strokeWidth="2.8"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from={fromBatteryKw > 0 ? `-${total}` : '0'}
                    to={fromBatteryKw > 0 ? '0' : `-${total}`}
                    dur="1.2s"
                    repeatCount="indefinite"
                  />
                </path>
              </>
            ) : (
              <path d={ptsBat} fill="none" stroke={BAT_IDLE_C} strokeWidth="2" strokeOpacity="0.4" strokeDasharray={`${dash} ${gap}`} />
            )}

            {/* EV Flow (INV -> EV: through carport) */}
            {isEvCharging ? (
              <>
                <path
                  d={ptsEV}
                  fill="none"
                  stroke={EV_C}
                  strokeWidth="8"
                  strokeOpacity="0.18"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                  filter="url(#glow-cyan)"
                >
                  <animate attributeName="stroke-dashoffset" from="0" to={`-${total}`} dur="1.2s" repeatCount="indefinite" />
                </path>
                <path
                  d={ptsEV}
                  fill="none"
                  stroke={EV_C}
                  strokeWidth="2.8"
                  strokeLinecap="square"
                  strokeDasharray={`${dash} ${gap}`}
                >
                  <animate attributeName="stroke-dashoffset" from="0" to={`-${total}`} dur="1.2s" repeatCount="indefinite" />
                </path>
              </>
            ) : (
              <path d={ptsEV} fill="none" stroke={EV_C} strokeWidth="2" strokeOpacity="0.3" strokeDasharray={`${dash} ${gap}`} />
            )}

            {/* ============================================================ */}
            {/* 3. DIRECTIONAL ARROW MARKS (User requested arrow marks)     */}
            {/* ============================================================ */}

            {/* Solar Arrows (pointing DOWN -> LEFT -> DOWN into Inverter) */}
            {isSolarActive && (
              <g fill={SOLAR_C} filter="url(#glow-amber)">
                {/* Arrow 1: Down along roof drop at (496, 183) */}
                <polygon points="492,179 500,179 496,187" />
                {/* Arrow 2: Left along eave at (460, 210) */}
                <polygon points="464,206 464,214 456,210" />
                {/* Arrow 3: Down along wall at (424, 265) pointing into Inverter */}
                <polygon points="420,261 428,261 424,269" />
              </g>
            )}

            {/* Grid Arrows */}
            {isGridActive && (
              <g fill={gridColor}>
                {toGridKw > 0 ? (
                  // Exporting: Left from Inverter -> Up to Utility Pole
                  <>
                    <polygon points="328,316 328,324 320,320" />
                    <polygon points="220,299 228,299 224,291" />
                  </>
                ) : (
                  // Importing: Down from Utility Pole -> Right into Inverter
                  <>
                    <polygon points="220,291 228,291 224,299" />
                    <polygon points="320,316 320,324 328,320" />
                  </>
                )}
              </g>
            )}

            {/* House Arrow (pointing RIGHT into House badge) */}
            {isHouseActive && (
              <g fill={HOUSE_C} filter="url(#glow-blue)">
                <polygon points="473,316 473,324 481,320" />
              </g>
            )}

            {/* Battery Arrows */}
            {isBatActive && (
              <g fill={batColor} filter="url(#glow-green)">
                {toBatteryKw > 0 ? (
                  // Charging: Down from Inverter -> Right into Battery
                  <>
                    <polygon points="420,356 428,356 424,364" />
                    <polygon points="473,396 473,404 481,400" />
                  </>
                ) : (
                  // Discharging: Left from Battery -> Up into Inverter
                  <>
                    <polygon points="481,396 481,404 473,400" />
                    <polygon points="420,364 428,364 424,356" />
                  </>
                )}
              </g>
            )}

            {/* EV Arrows (pointing through carport into EV) */}
            {isEvCharging && (
              <g fill={EV_C} filter="url(#glow-cyan)">
                <polygon points="316,334 316,342 308,338" />
                <polygon points="196,346 204,346 200,354" />
              </g>
            )}

            {/* ============================================================ */}
            {/* 4. NODE DOTS AT JUNCTIONS                                   */}
            {/* ============================================================ */}
            {/* Solar Node */}
            <circle cx={SOL.x} cy={SOL.y} r="7" fill={SOLAR_C} fillOpacity={isSolarActive ? 0.2 : 0.06} />
            <circle cx={SOL.x} cy={SOL.y} r="3.8" fill={SOLAR_C} fillOpacity={isSolarActive ? 1 : 0.3} />

            {/* Pole Node */}
            <circle cx={POL.x} cy={POL.y} r="7" fill={gridColor} fillOpacity={isGridActive ? 0.2 : 0.06} />
            <circle cx={POL.x} cy={POL.y} r="3.8" fill={gridColor} fillOpacity={isGridActive ? 1 : 0.3} />

            {/* House Node */}
            <circle cx={HSE.x} cy={HSE.y} r="7" fill={HOUSE_C} fillOpacity={isHouseActive ? 0.2 : 0.06} />
            <circle cx={HSE.x} cy={HSE.y} r="3.8" fill={HOUSE_C} fillOpacity={isHouseActive ? 1 : 0.3} />

            {/* Battery Node */}
            <circle cx={BAT_HW.x} cy={BAT_HW.y} r="7" fill={batColor} fillOpacity={isBatActive ? 0.2 : 0.06} />
            <circle cx={BAT_HW.x} cy={BAT_HW.y} r="3.8" fill={batColor} fillOpacity={isBatActive ? 1 : 0.3} />

            {/* EV Node */}
            <circle cx={EV.x} cy={EV.y} r="7" fill={EV_C} fillOpacity={isEvCharging ? 0.2 : 0.06} />
            <circle cx={EV.x} cy={EV.y} r="3.8" fill={EV_C} fillOpacity={isEvCharging ? 1 : 0.3} />

            {/* ============================================================ */}
            {/* 5. GOODWE INVERTER UNIT ("Gw one" at INV x:424, y:320)       */}
            {/* ============================================================ */}
            <g id="goodwe-inverter-unit">
              {/* Outer Inverter Unit Body on the Wall */}
              <rect
                x="406"
                y="305"
                width="36"
                height="30"
                rx="5"
                fill="#07101f"
                fillOpacity="0.94"
                stroke={isInverterActive ? '#f59e0b' : '#334155'}
                strokeWidth="1.6"
                filter={isInverterActive ? 'url(#glow-amber)' : ''}
              />
              {/* Inner metallic faceplate accent */}
              <rect x="410" y="309" width="28" height="22" rx="3" fill="#0f1d33" fillOpacity="0.8" />

              {/* Brand Monogram on Inverter */}
              <text
                x="424"
                y="323"
                textAnchor="middle"
                fill={isInverterActive ? '#f59e0b' : '#94a3b8'}
                fontSize="9"
                fontFamily="system-ui, -apple-system, sans-serif"
                fontWeight="800"
                letterSpacing="0.05em"
              >
                {monogram}
              </text>

              {/* Pulsing Status LED Indicator */}
              <circle cx="424" cy="320" r="11" fill="none" stroke={isInverterActive ? '#f59e0b' : '#64748b'} strokeWidth="1">
                <animate attributeName="r" values="9;16;9" dur="2.4s" repeatCount="indefinite" />
                <animate attributeName="stroke-opacity" values="0.8;0;0.8" dur="2.4s" repeatCount="indefinite" />
              </circle>

              {/* Inverter Label Pill floating neatly above inverter */}
              <g transform="translate(424, 292)">
                <rect
                  x="-42"
                  y="-8"
                  width="84"
                  height="16"
                  rx="4"
                  fill="#07101f"
                  fillOpacity="0.96"
                  stroke={hasLiveInverter ? '#10b981' : '#f59e0b'}
                  strokeWidth="1"
                  strokeOpacity="0.8"
                />
                <text
                  x="0"
                  y="3.5"
                  textAnchor="middle"
                  fill={hasLiveInverter ? '#10b981' : '#f59e0b'}
                  fontSize="7.5"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  fontWeight="700"
                  letterSpacing="0.06em"
                >
                  {hasLiveInverter ? `${monogram} • LIVE DATA` : `${monogram} INVERTER`}
                </text>
              </g>
            </g>

            {/* ============================================================ */}
            {/* 6. PIXEL-LOCKED DATA BADGES (Matching screenshot layout)     */}
            {/* ============================================================ */}

            {/* 1. SOLAR BADGE: Centered above roof panels (x: 496, y: 99) */}
            <g id="badge-solar" transform={`translate(${SOL.x - 65}, 99)`}>
              <rect
                x="0"
                y="0"
                width="130"
                height="44"
                rx="9"
                fill="#07101f"
                fillOpacity="0.94"
                stroke={SOLAR_C}
                strokeWidth="1.3"
                strokeOpacity="0.65"
              />
              <text x="65" y="14" textAnchor="middle" fill="#94a3b8" fontSize="9" fontWeight="700" letterSpacing="0.1em">
                SOLAR
              </text>
              <text x="65" y="32" textAnchor="middle" fill={SOLAR_C} fontSize="16" fontWeight="700" fontFamily="system-ui, sans-serif">
                {solarNowKw.toFixed(2)} kW
              </text>
            </g>

            {/* 2. GRID BADGE: Mounted on carport structure (x: 95, y: 248) */}
            <g id="badge-grid" transform="translate(95, 248)">
              <title>Utility Grid: {gridSub}</title>
              <rect
                x="0"
                y="0"
                width="130"
                height="56"
                rx="9"
                fill="#07101f"
                fillOpacity="0.94"
                stroke={gridColor}
                strokeWidth="1.3"
                strokeOpacity="0.65"
              />
              <text x="12" y="14" fill="#94a3b8" fontSize="9" fontWeight="700" letterSpacing="0.1em">
                GRID
              </text>
              <text x="12" y="32" fill={gridColor} fontSize="16" fontWeight="700" fontFamily="system-ui, sans-serif">
                {toGridKw > 0 ? `${toGridKw.toFixed(2)} kW` : fromGridKw > 0 ? `${fromGridKw.toFixed(2)} kW` : '0 kW'}
              </text>
              <text x="12" y="47" fill="#64748b" fontSize="10" fontWeight="500">
                {gridSub}
              </text>
            </g>

            {/* 3. EV BADGE: Stacked directly below GRID badge (x: 95, y: 310) */}
            <g id="badge-ev" transform="translate(95, 310)">
              <rect
                x="0"
                y="0"
                width="130"
                height="44"
                rx="9"
                fill="#07101f"
                fillOpacity="0.94"
                stroke={EV_C}
                strokeWidth="1.3"
                strokeOpacity="0.5"
              />
              <text x="12" y="14" fill="#94a3b8" fontSize="9" fontWeight="700" letterSpacing="0.1em">
                EV
              </text>
              <text x="12" y="32" fill={EV_C} fontSize="14" fontWeight="700" fontFamily="system-ui, sans-serif">
                {isEvCharging ? `${evKw.toFixed(1)} kW` : '— Unplugged'}
              </text>
            </g>

            {/* 4. HOUSE BADGE: Directly on living room window (x: 542, y: 298) */}
            <g id="badge-house" transform="translate(542, 298)">
              <rect
                x="0"
                y="0"
                width="130"
                height="44"
                rx="9"
                fill="#07101f"
                fillOpacity="0.94"
                stroke={HOUSE_C}
                strokeWidth="1.3"
                strokeOpacity="0.65"
              />
              <text x="12" y="14" fill="#94a3b8" fontSize="9" fontWeight="700" letterSpacing="0.1em">
                HOUSE
              </text>
              <text x="12" y="32" fill={HOUSE_C} fontSize="16" fontWeight="700" fontFamily="system-ui, sans-serif">
                {toHomeKw.toFixed(2)} kW
              </text>
            </g>

            {/* 5. BATTERY BADGE: Aligned with ground battery pack (x: 542, y: 372) */}
            <g id="badge-battery" transform="translate(542, 372)">
              <rect
                x="0"
                y="0"
                width="130"
                height="56"
                rx="9"
                fill="#07101f"
                fillOpacity="0.94"
                stroke={batColor}
                strokeWidth="1.3"
                strokeOpacity="0.65"
              />
              <text x="12" y="14" fill="#94a3b8" fontSize="9" fontWeight="700" letterSpacing="0.1em">
                BATTERY
              </text>
              <text x="12" y="32" fill={batColor} fontSize="16" fontWeight="700" fontFamily="system-ui, sans-serif">
                {batteryNextSoc}%
              </text>
              <text x="12" y="47" fill="#64748b" fontSize="10" fontWeight="500">
                {batSub}
              </text>
            </g>
          </svg>
        </div>

        {/* Footer: Energy Loss displayed on the bottom right */}
        <div className="px-4 py-2.5 bg-[#0a1526]/90 border-t border-slate-800/80 flex items-center justify-end text-xs">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
            <span className="text-neutral-400 font-medium">Energy Loss:</span>
            <span className="font-mono font-bold text-amber-400">~{energyLostKwh.toFixed(2)} kWh</span>
          </div>
        </div>
      </div>
    </div>
  );
};

