export type CameraStatus = 'clear' | 'smoke' | 'fire' | 'blocked';

export type RouteMode = 'standard' | 'stretcher';

export interface ReferencePhoto {
  url: string;
  caption: string;
}

export interface RoomNode {
  id: string;
  label: string;
  shortLabel: string;
  category: 'icu' | 'er' | 'ward' | 'surgery' | 'pharmacy' | 'outpatient' | 'other';
  /** Normalized percentage coordinate 0..100 */
  x: number;
  /** Normalized percentage coordinate 0..100 */
  y: number;
  /** Optional normalized box dimensions for schematic rendering (0..100) */
  box?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  capacityNote: string;
  bedCount?: number;
}

export interface ExitNode {
  id: string;
  label: string;
  shortLabel: string;
  /** Normalized percentage coordinate 0..100 */
  x: number;
  /** Normalized percentage coordinate 0..100 */
  y: number;
  exitType: 'ramp' | 'stairs' | 'elevator' | 'doors';
  stretcherAccessible: boolean;
  status: 'open' | 'offline';
  note: string;
}

export interface JunctionNode {
  id: string;
  label: string;
  /** Normalized percentage coordinate 0..100 */
  x: number;
  /** Normalized percentage coordinate 0..100 */
  y: number;
}

export interface CorridorEdge {
  id: string;
  fromId: string;
  toId: string;
  distanceMeters: number;
  stretcherAccessible: boolean;
  landmarkNote: string;
}

export interface CameraNode {
  id: string;
  label: string;
  zoneName: string;
  /** Normalized percentage coordinate 0..100 */
  x: number;
  /** Normalized percentage coordinate 0..100 */
  y: number;
  /** Cone direction in degrees (0 = right, 90 = down, 180 = left, 270 = up) */
  coneAngleDeg?: number;
  linkedEdgeId: string;
  /** Optional Hospital IP / MJPEG / Snapshot URL for smart camera linking */
  streamUrl?: string;
  referencePhotos: ReferencePhoto[];
  status: CameraStatus;
  lastAnalysis?: string;
}

export interface SimulatedHazardConfig {
  cameraId: string;
  status: Exclude<CameraStatus, 'clear'>;
  hazardTitle: string;
  hazardDetail: string;
  /** Normalized percentage box (0..100) for map hazard highlight */
  zoneBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface FloorPlan {
  id: string;
  hospitalName: string;
  floorLabel: string;
  subtitle: string;
  /** Optional uploaded floor plan image (data URL or remote URL) */
  imageUrl?: string;
  rooms: RoomNode[];
  exits: ExitNode[];
  junctions: JunctionNode[];
  edges: CorridorEdge[];
  cameras: CameraNode[];
  defaultOriginRoomId: string;
  simulatedHazard: SimulatedHazardConfig;
}

export interface RouteStep {
  id: string;
  type: 'proceed' | 'bypass' | 'exit';
  text: string;
}

export interface EvacuationRoute {
  originRoom: RoomNode;
  exit: ExitNode;
  pathNodeIds: string[];
  edgeIds: string[];
  totalMeters: number;
  estimatedSeconds: number;
  steps: RouteStep[];
  bypassedCameras: CameraNode[];
}
