import React from 'react';
import {
  Map as MapIcon,
  CheckCircle2,
  ChevronDown,
  Accessibility,
  ShieldCheck,
} from 'lucide-react';
import { EvacuationRoute, FloorPlan, RouteMode } from '../types/hospital';
import { getAllGraphNodes } from '../utils/pathfinding';

interface FloorPlanCanvasProps {
  floorPlan: FloorPlan;
  selectedRoomId: string;
  onSelectRoom: (roomId: string) => void;
  routeMode: RouteMode;
  onChangeRouteMode: (mode: RouteMode) => void;
  isEmergency: boolean;
  route: EvacuationRoute | null;
}

const SVG_W = 1000;
const SVG_H = 620;

const toPxX = (pct: number) => (pct / 100) * SVG_W;
const toPxY = (pct: number) => (pct / 100) * SVG_H;

export const FloorPlanCanvas: React.FC<FloorPlanCanvasProps> = ({
  floorPlan,
  selectedRoomId,
  onSelectRoom,
  routeMode,
  onChangeRouteMode,
  isEmergency,
  route,
}) => {
  const nodesMap = getAllGraphNodes(floorPlan);

  // Build smooth SVG path string for the computed evacuation route
  const routePoints =
    isEmergency && route
      ? route.pathNodeIds
          .map((id) => nodesMap.get(id))
          .filter((n): n is NonNullable<typeof n> => Boolean(n))
          .map((n) => ({ x: toPxX(n.x), y: toPxY(n.y) }))
      : [];

  const routePathD =
    routePoints.length >= 2
      ? routePoints.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ')
      : '';

  const midPoint =
    routePoints.length >= 2
      ? routePoints[Math.floor(routePoints.length / 2)]
      : null;

  const hazard = isEmergency ? floorPlan.simulatedHazard : null;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-4 flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#F1F5F9] text-[#0D9488] flex items-center justify-center shrink-0">
            <MapIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold text-[#0F172A] truncate">
                Live Floor Evacuation Plan
              </h1>
              {isEmergency ? (
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-[#0D9488] text-white shrink-0">
                  SYNCHRONIZED
                </span>
              ) : (
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#64748B] shrink-0">
                  MONITORING
                </span>
              )}
            </div>
            <p className="text-[12px] text-[#64748B] truncate">{floorPlan.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isEmergency && route ? (
            <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[12px] font-semibold px-3 py-1.5 rounded-full flex items-center gap-1.5 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Optimal Path Computed</span>
            </div>
          ) : (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] text-[12px] font-medium px-3 py-1.5 rounded-full flex items-center gap-1.5 whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              <span>All Sectors Clear</span>
            </div>
          )}

          {/* Origin Room Selector */}
          <div className="relative inline-flex items-center">
            <select
              aria-label="Select Origin Room"
              value={selectedRoomId}
              onChange={(e) => onSelectRoom(e.target.value)}
              className="appearance-none bg-[#F1F5F9] hover:bg-[#E2E8F0]/70 text-[#0F172A] text-[12px] font-medium pl-3 pr-7 py-1.5 rounded-lg cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 transition-colors"
            >
              {floorPlan.rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  Origin: {room.shortLabel}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B] absolute right-2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Interactive Blueprint / Floor Plan Canvas */}
      <div className="relative flex-1 w-full mt-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl overflow-hidden select-none min-h-[320px] sm:min-h-[420px] lg:min-h-0">
        {/* Subtle Architectural Grid */}
        <svg
          className="absolute inset-0 w-full h-full opacity-50 pointer-events-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="clinicalGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="0.6"
                strokeDasharray="2 2"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#clinicalGrid)" />
        </svg>

        {/* Optional Uploaded Floor Plan Image */}
        {floorPlan.imageUrl && (
          <img
            src={floorPlan.imageUrl}
            alt={`${floorPlan.hospitalName} ${floorPlan.floorLabel}`}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-90"
          />
        )}

        {/* Normalized SVG Coordinate Overlay (0..100% -> 1000x620) */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern
              id="hazardHatch"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45 0 0)"
            >
              <line x1="0" y1="0" x2="0" y2="12" stroke="#EF4444" strokeOpacity="0.32" strokeWidth="3" />
            </pattern>
            <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer Perimeter Frame (when using built-in schematic without custom image) */}
          {!floorPlan.imageUrl && (
            <rect
              x="16"
              y="16"
              width={SVG_W - 32}
              height={SVG_H - 32}
              rx="14"
              fill="#F1F5F9"
              fillOpacity="0.45"
              stroke="#94A3B8"
              strokeWidth="1.5"
            />
          )}

          {/* Corridor Network Lines (Subtle Architectural Guide) */}
          {!floorPlan.imageUrl &&
            floorPlan.edges.map((edge) => {
              const from = nodesMap.get(edge.fromId);
              const to = nodesMap.get(edge.toId);
              if (!from || !to) return null;
              return (
                <line
                  key={edge.id}
                  x1={toPxX(from.x)}
                  y1={toPxY(from.y)}
                  x2={toPxX(to.x)}
                  y2={toPxY(to.y)}
                  stroke={edge.stretcherAccessible ? '#CBD5E1' : '#E2E8F0'}
                  strokeWidth={edge.stretcherAccessible ? 10 : 6}
                  strokeLinecap="round"
                  strokeOpacity={0.55}
                />
              );
            })}

          {/* Rooms */}
          {floorPlan.rooms.map((room) => {
            const isSelected = room.id === selectedRoomId;
            const box = room.box ?? {
              x: Math.max(2, room.x - 10),
              y: Math.max(2, room.y - 9),
              width: 20,
              height: 18,
            };
            const bx = toPxX(box.x);
            const by = toPxY(box.y);
            const bw = toPxX(box.width);
            const bh = toPxY(box.height);

            return (
              <g
                key={room.id}
                onClick={() => onSelectRoom(room.id)}
                className="cursor-pointer"
              >
                <rect
                  x={bx}
                  y={by}
                  width={bw}
                  height={bh}
                  rx="8"
                  fill={floorPlan.imageUrl ? 'rgba(255,255,255,0.88)' : '#FFFFFF'}
                  stroke={isSelected ? '#0D9488' : '#CBD5E1'}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                />
                {isSelected && (
                  <rect
                    x={bx + 1}
                    y={by + 1}
                    width={bw - 2}
                    height={bh - 2}
                    rx="7"
                    fill="#0D9488"
                    fillOpacity="0.06"
                  />
                )}

                {/* Room Header Pill */}
                <rect
                  x={bx + 10}
                  y={by + 10}
                  width={Math.min(bw - 20, Math.max(96, room.shortLabel.length * 8 + 22))}
                  height="22"
                  rx="5"
                  fill={isSelected ? '#0D9488' : '#E2E8F0'}
                />
                <text
                  x={bx + 18}
                  y={by + 25}
                  fontSize="11"
                  fontWeight="700"
                  fill={isSelected ? '#FFFFFF' : '#334155'}
                >
                  {room.shortLabel.toUpperCase()}
                </text>

                {/* Capacity Note */}
                <text x={bx + 12} y={by + 48} fontSize="11" fill="#64748B">
                  {room.capacityNote}
                </text>

                {/* Schematic Bed Indicators */}
                {!floorPlan.imageUrl && room.bedCount && room.bedCount > 0 && (
                  <g>
                    {Array.from({ length: Math.min(6, room.bedCount) }).map((_, idx) => {
                      const col = idx % 3;
                      const row = Math.floor(idx / 3);
                      return (
                        <rect
                          key={idx}
                          x={bx + 12 + col * 36}
                          y={by + 60 + row * 34}
                          width="28"
                          height="26"
                          rx="3"
                          fill="#F1F5F9"
                          stroke={isSelected ? '#0D9488' : '#CBD5E1'}
                          strokeWidth="1"
                        />
                      );
                    })}
                  </g>
                )}

                {/* Origin Badge when Emergency Active */}
                {isSelected && isEmergency && (
                  <g transform={`translate(${bx + 10}, ${by + bh - 30})`}>
                    <rect width={Math.min(bw - 20, 188)} height="22" rx="4" fill="#EF4444" />
                    <circle cx="11" cy="11" r="3.5" fill="#FFFFFF" />
                    <text x="20" y="15" fontSize="10" fontWeight="700" fill="#FFFFFF">
                      EVACUATION ORIGIN
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Hazard Zone (ONLY in Emergency Mode) */}
          {hazard && (
            <g>
              <rect
                x={toPxX(hazard.zoneBox.x)}
                y={toPxY(hazard.zoneBox.y)}
                width={toPxX(hazard.zoneBox.width)}
                height={toPxY(hazard.zoneBox.height)}
                rx="10"
                fill="url(#hazardHatch)"
                stroke="#EF4444"
                strokeWidth="2"
              />
              <rect
                x={toPxX(hazard.zoneBox.x)}
                y={toPxY(hazard.zoneBox.y)}
                width={toPxX(hazard.zoneBox.width)}
                height={toPxY(hazard.zoneBox.height)}
                rx="10"
                fill="#FEE2E2"
                fillOpacity="0.4"
              />
              {/* Pulsing Beacon */}
              <circle
                cx={toPxX(hazard.zoneBox.x + hazard.zoneBox.width / 2)}
                cy={toPxY(hazard.zoneBox.y + hazard.zoneBox.height / 2) - 14}
                r="22"
                fill="#EF4444"
                fillOpacity="0.2"
                className="animate-ping"
              />
              <circle
                cx={toPxX(hazard.zoneBox.x + hazard.zoneBox.width / 2)}
                cy={toPxY(hazard.zoneBox.y + hazard.zoneBox.height / 2) - 14}
                r="13"
                fill="#EF4444"
              />
              <text
                x={toPxX(hazard.zoneBox.x + hazard.zoneBox.width / 2)}
                y={toPxY(hazard.zoneBox.y + hazard.zoneBox.height / 2) - 9}
                textAnchor="middle"
                fontSize="15"
                fontWeight="700"
                fill="#FFFFFF"
              >
                !
              </text>
              {/* Hazard Tag */}
              <g
                transform={`translate(${toPxX(hazard.zoneBox.x) + 8}, ${
                  toPxY(hazard.zoneBox.y + hazard.zoneBox.height) - 42
                })`}
              >
                <rect width={Math.max(150, toPxX(hazard.zoneBox.width) - 16)} height="36" rx="6" fill="#EF4444" />
                <text x="8" y="14" fontSize="10" fontWeight="700" fill="#FFFFFF">
                  {hazard.hazardTitle}
                </text>
                <text x="8" y="28" fontSize="9.5" fill="#FEE2E2">
                  {hazard.hazardDetail}
                </text>
              </g>
            </g>
          )}

          {/* Evacuation Route Path (ONLY in Emergency Mode) */}
          {isEmergency && routePathD && (
            <g>
              <path
                d={routePathD}
                fill="none"
                stroke="#10B981"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#routeGlow)"
              />
              <path
                d={routePathD}
                fill="none"
                stroke="#A7F3D0"
                strokeWidth="3.5"
                strokeDasharray="12 12"
                strokeLinecap="round"
              />
              {midPoint && route && (
                <g transform={`translate(${Math.min(SVG_W - 210, Math.max(20, midPoint.x - 95))}, ${Math.max(24, midPoint.y - 34)})`}>
                  <rect width="195" height="26" rx="13" fill="#0F172A" />
                  <circle cx="14" cy="13" r="4" fill="#10B981" />
                  <text x="24" y="17" fontSize="10.5" fontWeight="600" fill="#FFFFFF">
                    {route.estimatedSeconds} sec • {route.totalMeters}m •{' '}
                    {routeMode === 'stretcher' ? 'Barrier-Free' : 'Standard'}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Exits */}
          {floorPlan.exits.map((exit) => {
            const ex = toPxX(exit.x);
            const ey = toPxY(exit.y);
            const isRecommended = isEmergency && route?.exit.id === exit.id;
            const isOffline = exit.status === 'offline';
            const isRightSide = exit.x > 70;

            return (
              <g key={exit.id} transform={`translate(${ex}, ${ey})`}>
                {isRecommended && (
                  <>
                    <circle
                      cx="0"
                      cy="0"
                      r="32"
                      fill="#10B981"
                      fillOpacity="0.22"
                      className="animate-pulse"
                    />
                    <circle cx="0" cy="0" r="18" fill="#10B981" fillOpacity="0.35" />
                  </>
                )}

                <rect
                  x="-11"
                  y="-22"
                  width="22"
                  height="44"
                  rx="5"
                  fill={isOffline ? '#CBD5E1' : isRecommended ? '#10B981' : '#0D9488'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />

                {/* Label Callout (clamped inside SVG viewBox) */}
                {isRecommended ? (
                  <g
                    transform={`translate(${isRightSide ? -216 : 18}, ${
                      exit.y < 14 ? 8 : exit.y > 84 ? -52 : -26
                    })`}
                  >
                    <rect
                      width="198"
                      height="52"
                      rx="8"
                      fill="#ECFDF5"
                      stroke="#10B981"
                      strokeWidth="1.5"
                    />
                    <rect x="8" y="7" width="84" height="17" rx="4" fill="#10B981" />
                    <text x="14" y="19" fontSize="9.5" fontWeight="700" fill="#FFFFFF">
                      SAFEST EXIT
                    </text>
                    <text x="98" y="19" fontSize="10.5" fontWeight="700" fill="#065F46">
                      {exit.shortLabel.split(' ')[0]} {exit.shortLabel.split(' ')[1] ?? ''}
                    </text>
                    <text x="8" y="39" fontSize="10" fontWeight="500" fill="#065F46">
                      {exit.note.slice(0, 32)}
                    </text>
                  </g>
                ) : (
                  <g
                    transform={`translate(${isRightSide ? -174 : 16}, ${
                      exit.y < 12 ? 6 : exit.y > 88 ? -34 : -16
                    })`}
                  >
                    <rect
                      width="160"
                      height="32"
                      rx="6"
                      fill={isOffline ? '#FEF2F2' : '#FFFFFF'}
                      stroke={isOffline ? '#FECACA' : '#E2E8F0'}
                      strokeWidth="1"
                    />
                    <text
                      x="8"
                      y="13"
                      fontSize="10"
                      fontWeight="700"
                      fill={isOffline ? '#991B1B' : '#0F172A'}
                    >
                      {exit.label}
                    </text>
                    <text x="8" y="25" fontSize="9" fill={isOffline ? '#B91C1C' : '#64748B'}>
                      {exit.note.slice(0, 28)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* CCTV Camera Nodes */}
          {floorPlan.cameras.map((cam) => {
            const cx = toPxX(cam.x);
            const cy = toPxY(cam.y);
            const isAlert = cam.status !== 'clear';
            const angle = cam.coneAngleDeg ?? 90;

            return (
              <g key={cam.id} transform={`translate(${cx}, ${cy})`}>
                {/* Vision Cone */}
                <g transform={`rotate(${angle - 90})`}>
                  <path
                    d="M 0 0 L -24 52 L 24 52 Z"
                    fill={isAlert ? '#EF4444' : '#10B981'}
                    fillOpacity={isAlert ? 0.28 : 0.18}
                  />
                </g>

                {isAlert && (
                  <circle
                    cx="0"
                    cy="0"
                    r="15"
                    fill="#EF4444"
                    fillOpacity="0.3"
                    className="animate-ping"
                  />
                )}

                <circle
                  cx="0"
                  cy="0"
                  r="7.5"
                  fill={isAlert ? '#EF4444' : '#10B981'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />

                <rect
                  x="-26"
                  y="-24"
                  width="52"
                  height="16"
                  rx="4"
                  fill={isAlert ? '#EF4444' : '#0F172A'}
                />
                <text
                  x="0"
                  y="-13"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  {cam.label}
                  {isAlert ? ' !' : ''}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Bottom Floating Toolbar: Route Mode Toggle & Legend (desktop overlay) */}
        <div className="hidden sm:flex absolute bottom-2.5 left-2.5 right-2.5 flex-wrap items-center justify-between gap-2 pointer-events-none">
          {/* Segmented Route Mode Switch */}
          <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-sm p-1 rounded-full flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeRouteMode('standard')}
              className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                routeMode === 'standard'
                  ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Standard Route
            </button>
            <button
              type="button"
              onClick={() => onChangeRouteMode('stretcher')}
              className={`px-3 py-1 rounded-full text-[11.5px] font-medium flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                routeMode === 'stretcher'
                  ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Accessibility className="w-3.5 h-3.5" />
              <span>Stretcher / Wheelchair Safe</span>
            </button>
          </div>

          {/* Minimal Legend */}
          <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-sm px-3 py-1.5 rounded-full flex flex-wrap items-center gap-2.5 text-[10.5px] font-medium text-[#0F172A] whitespace-nowrap">
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span>Safe Evac Path</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
              <span>Hazard Block</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
              <span>Vision CCTV Node</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-1 rounded bg-[#94A3B8]" />
              <span>Offline Path</span>
            </div>
          </div>
        </div>
        {/* Mobile-only Route Mode Toggle & Legend below canvas so it never covers the map */}
      </div>
      <div className="flex sm:hidden flex-col gap-2 pt-3 shrink-0">
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-1 rounded-xl flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeRouteMode('standard')}
            className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium transition-all ${
              routeMode === 'standard'
                ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
                : 'text-[#64748B]'
            }`}
          >
            Standard Route
          </button>
          <button
            type="button"
            onClick={() => onChangeRouteMode('stretcher')}
            className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium flex items-center justify-center gap-1 transition-all ${
              routeMode === 'stretcher'
                ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
                : 'text-[#64748B]'
            }`}
          >
            <Accessibility className="w-3.5 h-3.5" />
            <span>Stretcher Safe</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 text-[10.5px] font-medium text-[#475569]">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" /> Safe Path
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#EF4444]" /> Hazard
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#0D9488]" /> CCTV
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-1 rounded bg-[#94A3B8]" /> Offline
          </span>
        </div>
      </div>
    </div>
  );
};
