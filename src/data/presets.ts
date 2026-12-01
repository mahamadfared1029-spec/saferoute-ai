import { FloorPlan } from '../types/hospital';

/**
 * Generates a crisp clinical SVG data URI for CCTV reference thumbnails
 * so feeds work offline with zero broken external image requests.
 */
function makeClinicalFeedSvg(
  title: string,
  subtitle: string,
  accent: string,
  variant: 'hallway' | 'corridor' | 'pharmacy' | 'ramp' | 'surgery' | 'lobby'
): string {
  const shapes: Record<typeof variant, string> = {
    hallway: `
      <rect x="0" y="0" width="320" height="180" fill="#1e293b"/>
      <polygon points="0,0 110,45 110,135 0,180" fill="#334155"/>
      <polygon points="320,0 210,45 210,135 320,180" fill="#334155"/>
      <rect x="110" y="45" width="100" height="90" fill="#0f172a"/>
      <polygon points="0,180 110,135 210,135 320,180" fill="#475569"/>
      <rect x="128" y="16" width="64" height="6" rx="3" fill="${accent}" opacity="0.85"/>
      <rect x="138" y="56" width="44" height="72" rx="2" fill="#1e293b" stroke="${accent}" stroke-width="1.5"/>
    `,
    corridor: `
      <rect x="0" y="0" width="320" height="180" fill="#1e293b"/>
      <polygon points="0,0 95,40 95,140 0,180" fill="#273449"/>
      <polygon points="320,0 225,40 225,140 320,180" fill="#273449"/>
      <rect x="95" y="40" width="130" height="100" fill="#0f172a"/>
      <polygon points="0,180 95,140 225,140 320,180" fill="#334155"/>
      <line x1="25" y1="110" x2="95" y2="108" stroke="#94a3b8" stroke-width="2"/>
      <line x1="295" y1="110" x2="225" y2="108" stroke="#94a3b8" stroke-width="2"/>
      <rect x="125" y="14" width="70" height="5" rx="2" fill="${accent}" opacity="0.9"/>
    `,
    pharmacy: `
      <rect x="0" y="0" width="320" height="180" fill="#1e293b"/>
      <rect x="36" y="34" width="248" height="112" rx="4" fill="#0f172a" stroke="#475569" stroke-width="2"/>
      <rect x="52" y="52" width="90" height="54" rx="2" fill="#334155"/>
      <rect x="158" y="52" width="110" height="76" rx="2" fill="#1e293b" stroke="${accent}" stroke-width="1"/>
      <rect x="198" y="76" width="30" height="8" rx="1" fill="${accent}" opacity="0.8"/>
      <rect x="209" y="65" width="8" height="30" rx="1" fill="${accent}" opacity="0.8"/>
    `,
    ramp: `
      <rect x="0" y="0" width="320" height="180" fill="#1e293b"/>
      <rect x="80" y="32" width="160" height="106" rx="3" fill="#0f172a" stroke="${accent}" stroke-width="1.5"/>
      <line x1="160" y1="32" x2="160" y2="138" stroke="#475569" stroke-width="2"/>
      <polygon points="30,180 80,138 240,138 290,180" fill="#334155"/>
      <rect x="132" y="14" width="56" height="12" rx="2" fill="${accent}"/>
      <text x="160" y="23" font-family="Inter, sans-serif" font-size="8" font-weight="700" fill="#0f172a" text-anchor="middle">EXIT</text>
    `,
    surgery: `
      <rect x="0" y="0" width="320" height="180" fill="#1e293b"/>
      <rect x="24" y="28" width="272" height="124" rx="4" fill="#0f172a"/>
      <circle cx="160" cy="68" r="26" fill="#334155" stroke="${accent}" stroke-width="1.5"/>
      <rect x="115" y="106" width="90" height="24" rx="4" fill="#334155"/>
      <rect x="44" y="44" width="44" height="84" rx="2" fill="#1e293b" stroke="#475569"/>
      <rect x="232" y="44" width="44" height="84" rx="2" fill="#1e293b" stroke="#475569"/>
    `,
    lobby: `
      <rect x="0" y="0" width="320" height="180" fill="#1e293b"/>
      <polygon points="0,180 70,120 250,120 320,180" fill="#334155"/>
      <rect x="70" y="32" width="180" height="88" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
      <rect x="120" y="54" width="80" height="66" fill="#1e293b" stroke="${accent}" stroke-width="1.5"/>
      <rect x="136" y="18" width="48" height="8" rx="2" fill="${accent}"/>
    `,
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
    ${shapes[variant]}
    <line x1="0" y1="90" x2="320" y2="90" stroke="${accent}" stroke-opacity="0.08" stroke-width="1"/>
    <text x="12" y="168" font-family="monospace" font-size="9" fill="#94a3b8">${title} • ${subtitle}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PRESET_FLOOR_PLANS: FloorPlan[] = [
  {
    id: 'al-amal-f2',
    hospitalName: 'Al-Amal General Hospital',
    floorLabel: 'Floor 2 (ICU & ER)',
    subtitle: 'Floor 2 • Real-time obstacle re-routing & telemetry guidance',
    defaultOriginRoomId: 'room-icu',
    rooms: [
      {
        id: 'room-er',
        label: 'Emergency Room (ER)',
        shortLabel: 'Emergency Room',
        category: 'er',
        x: 16,
        y: 19,
        box: { x: 4, y: 6, width: 24, height: 24 },
        capacityNote: 'Triage Bay • 8 Units',
        bedCount: 8,
      },
      {
        id: 'room-ward-a',
        label: 'Ward A (Cardiology)',
        shortLabel: 'Ward A',
        category: 'ward',
        x: 66,
        y: 19,
        box: { x: 52, y: 6, width: 28, height: 25 },
        capacityNote: '14 Active Inpatients • Level 1 Mobility',
        bedCount: 14,
      },
      {
        id: 'room-icu',
        label: 'ICU — Critical Care',
        shortLabel: 'ICU',
        category: 'icu',
        x: 16,
        y: 52,
        box: { x: 4, y: 36, width: 24, height: 30 },
        capacityNote: '6 High-Acuity Patient Beds',
        bedCount: 6,
      },
      {
        id: 'room-ward-b',
        label: 'Ward B (Observation)',
        shortLabel: 'Ward B',
        category: 'ward',
        x: 16,
        y: 83,
        box: { x: 4, y: 71, width: 24, height: 23 },
        capacityNote: 'Subacute Observation • 10 Beds',
        bedCount: 10,
      },
      {
        id: 'room-pharmacy',
        label: 'Central Pharmacy',
        shortLabel: 'Central Pharmacy',
        category: 'pharmacy',
        x: 60,
        y: 52,
        box: { x: 52, y: 38, width: 20, height: 29 },
        capacityNote: 'Secure Storage • Fire Suppressed',
      },
    ],
    exits: [
      {
        id: 'exit-a',
        label: 'EXIT A (ER Stairwell)',
        shortLabel: 'Exit A (ER Stairwell)',
        x: 3,
        y: 18,
        exitType: 'stairs',
        stretcherAccessible: false,
        status: 'open',
        note: 'Stairs only • North-West',
      },
      {
        id: 'exit-b',
        label: 'EXIT B (West Elevators)',
        shortLabel: 'Exit B (West Elevators)',
        x: 3,
        y: 84,
        exitType: 'elevator',
        stretcherAccessible: false,
        status: 'offline',
        note: 'OFFLINE: Power Grid Isolated',
      },
      {
        id: 'exit-c',
        label: 'EXIT C (East Ramp)',
        shortLabel: 'Exit C (East Ramp)',
        x: 95,
        y: 49,
        exitType: 'ramp',
        stretcherAccessible: true,
        status: 'open',
        note: 'Zero Threshold • Wide Double Doors • Gurney Ready',
      },
    ],
    junctions: [
      { id: 'j-north-west', label: 'Corridor A North', x: 31, y: 19 },
      { id: 'j-north-central', label: 'Central Hallway North', x: 45, y: 19 },
      { id: 'j-mid-west', label: 'ICU East Doors', x: 31, y: 52 },
      { id: 'j-corridor-b', label: 'Corridor B Central', x: 42, y: 52 },
      { id: 'j-south-west', label: 'South Spine West', x: 31, y: 85 },
      { id: 'j-south-east', label: 'South Spine East', x: 78, y: 85 },
      { id: 'j-east-concourse', label: 'East Concourse', x: 78, y: 49 },
    ],
    edges: [
      {
        id: 'e-er-exit-a',
        fromId: 'room-er',
        toId: 'exit-a',
        distanceMeters: 14,
        stretcherAccessible: false,
        landmarkNote: 'ER West Stairwell Doors',
      },
      {
        id: 'e-er-nw',
        fromId: 'room-er',
        toId: 'j-north-west',
        distanceMeters: 16,
        stretcherAccessible: true,
        landmarkNote: 'Corridor A North',
      },
      {
        id: 'e-nw-nc',
        fromId: 'j-north-west',
        toId: 'j-north-central',
        distanceMeters: 18,
        stretcherAccessible: true,
        landmarkNote: 'Central Hallway (North)',
      },
      {
        id: 'e-nc-ward-a',
        fromId: 'j-north-central',
        toId: 'room-ward-a',
        distanceMeters: 20,
        stretcherAccessible: true,
        landmarkNote: 'Cardiology North Corridor',
      },
      {
        id: 'e-ward-a-east',
        fromId: 'room-ward-a',
        toId: 'j-east-concourse',
        distanceMeters: 28,
        stretcherAccessible: true,
        landmarkNote: 'East Concourse North',
      },
      {
        id: 'e-icu-mw',
        fromId: 'room-icu',
        toId: 'j-mid-west',
        distanceMeters: 12,
        stretcherAccessible: true,
        landmarkNote: 'ICU Double Doors',
      },
      {
        id: 'e-mw-nw',
        fromId: 'j-mid-west',
        toId: 'j-north-west',
        distanceMeters: 22,
        stretcherAccessible: true,
        landmarkNote: 'North Connector',
      },
      {
        id: 'e-mw-corridor-b',
        fromId: 'j-mid-west',
        toId: 'j-corridor-b',
        distanceMeters: 14,
        stretcherAccessible: true,
        landmarkNote: 'Corridor B',
      },
      {
        id: 'e-corridor-b-pharm',
        fromId: 'j-corridor-b',
        toId: 'room-pharmacy',
        distanceMeters: 16,
        stretcherAccessible: true,
        landmarkNote: 'Central Pharmacy Corridor',
      },
      {
        id: 'e-pharm-east',
        fromId: 'room-pharmacy',
        toId: 'j-east-concourse',
        distanceMeters: 18,
        stretcherAccessible: true,
        landmarkNote: 'Pharmacy East Wing',
      },
      {
        id: 'e-mw-sw',
        fromId: 'j-mid-west',
        toId: 'j-south-west',
        distanceMeters: 20,
        stretcherAccessible: true,
        landmarkNote: 'West Spine around Ward B',
      },
      {
        id: 'e-ward-b-sw',
        fromId: 'room-ward-b',
        toId: 'j-south-west',
        distanceMeters: 14,
        stretcherAccessible: true,
        landmarkNote: 'Ward B East Exit',
      },
      {
        id: 'e-sw-se',
        fromId: 'j-south-west',
        toId: 'j-south-east',
        distanceMeters: 34,
        stretcherAccessible: true,
        landmarkNote: 'South Circulation Spine past Pharmacy',
      },
      {
        id: 'e-se-east',
        fromId: 'j-south-east',
        toId: 'j-east-concourse',
        distanceMeters: 22,
        stretcherAccessible: true,
        landmarkNote: 'East Concourse',
      },
      {
        id: 'e-east-exit-c',
        fromId: 'j-east-concourse',
        toId: 'exit-c',
        distanceMeters: 14,
        stretcherAccessible: true,
        landmarkNote: 'East Ramp Access Doors',
      },
    ],
    cameras: [
      {
        id: 'cam-01',
        label: 'CAM 01',
        zoneName: 'Main Hallway',
        x: 41,
        y: 13,
        coneAngleDeg: 90,
        linkedEdgeId: 'e-nw-nc',
        status: 'clear',
        lastAnalysis: '98% Clear — Unobstructed corridor',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 01', 'MAIN HALLWAY', '#10B981', 'hallway'),
            caption: 'Baseline Main Hallway North view',
          },
        ],
      },
      {
        id: 'cam-02',
        label: 'CAM 02',
        zoneName: 'Corridor B',
        x: 34,
        y: 39,
        coneAngleDeg: 75,
        linkedEdgeId: 'e-mw-corridor-b',
        status: 'clear',
        lastAnalysis: '99% Clear — Normal thermal reading',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 02', 'CORRIDOR B', '#10B981', 'corridor'),
            caption: 'Baseline Corridor B outside ICU',
          },
        ],
      },
      {
        id: 'cam-03',
        label: 'CAM 03',
        zoneName: 'Pharmacy Wing',
        x: 51,
        y: 41,
        coneAngleDeg: 15,
        linkedEdgeId: 'e-corridor-b-pharm',
        status: 'clear',
        lastAnalysis: 'Open — Fire doors unlatched & clear',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 03', 'PHARMACY WING', '#10B981', 'pharmacy'),
            caption: 'Baseline Central Pharmacy corridor',
          },
        ],
      },
      {
        id: 'cam-04',
        label: 'CAM 04',
        zoneName: 'Exit C Ramp',
        x: 84,
        y: 44,
        coneAngleDeg: 0,
        linkedEdgeId: 'e-east-exit-c',
        status: 'clear',
        lastAnalysis: '0 Obstacles — Wide double doors open',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 04', 'EXIT C RAMP', '#10B981', 'ramp'),
            caption: 'Baseline Exit C East Ramp',
          },
        ],
      },
    ],
    simulatedHazard: {
      cameraId: 'cam-02',
      status: 'fire',
      hazardTitle: 'HAZARD: ACTIVE FIRE',
      hazardDetail: 'Corridor B Blocked • CAM 02 Flashover Alert',
      zoneBox: { x: 31, y: 40, width: 18, height: 23 },
    },
  },
  {
    id: 'baghdad-med-f1',
    hospitalName: 'Baghdad Medical Wing',
    floorLabel: 'Floor 1 (Outpatient & Surgery)',
    subtitle: 'Floor 1 • Surgical Wing & Outpatient Ground Evacuation Grid',
    defaultOriginRoomId: 'room-or-suite',
    rooms: [
      {
        id: 'room-or-suite',
        label: 'Surgical Suite (OR 1-4)',
        shortLabel: 'Surgical Suite',
        category: 'surgery',
        x: 18,
        y: 24,
        box: { x: 5, y: 8, width: 26, height: 30 },
        capacityNote: '4 Operating Theatres • Sterile Zone',
        bedCount: 4,
      },
      {
        id: 'room-pacu',
        label: 'Post-Op Recovery (PACU)',
        shortLabel: 'PACU Recovery',
        category: 'icu',
        x: 18,
        y: 72,
        box: { x: 5, y: 58, width: 26, height: 28 },
        capacityNote: '8 Recovery Bays • Stretcher Priority',
        bedCount: 8,
      },
      {
        id: 'room-outpatient',
        label: 'Outpatient Clinic Wing',
        shortLabel: 'Outpatient Wing',
        category: 'outpatient',
        x: 68,
        y: 24,
        box: { x: 54, y: 8, width: 28, height: 26 },
        capacityNote: '12 Exam Rooms • Ambulatory',
        bedCount: 12,
      },
      {
        id: 'room-imaging',
        label: 'Radiology & MRI Center',
        shortLabel: 'Radiology & MRI',
        category: 'other',
        x: 68,
        y: 72,
        box: { x: 54, y: 58, width: 28, height: 28 },
        capacityNote: 'Shielded Suite • 2 MRI Bays',
      },
    ],
    exits: [
      {
        id: 'exit-north-ambulance',
        label: 'EXIT 1 (Ambulance Bay)',
        shortLabel: 'Exit 1 (Ambulance Bay)',
        x: 42,
        y: 6,
        exitType: 'ramp',
        stretcherAccessible: true,
        status: 'open',
        note: 'Level Ambulance Apron • Gurney Ready',
      },
      {
        id: 'exit-east-plaza',
        label: 'EXIT 2 (East Plaza Doors)',
        shortLabel: 'Exit 2 (East Plaza)',
        x: 95,
        y: 48,
        exitType: 'doors',
        stretcherAccessible: true,
        status: 'open',
        note: 'Ground Level • Automatic Double Doors',
      },
      {
        id: 'exit-west-stairs',
        label: 'EXIT 3 (West Service Stairs)',
        shortLabel: 'Exit 3 (West Stairs)',
        x: 3,
        y: 48,
        exitType: 'stairs',
        stretcherAccessible: false,
        status: 'open',
        note: 'Stairs Only • Staff Access',
      },
    ],
    junctions: [
      { id: 'j-or-junction', label: 'Surgical South Corridor', x: 36, y: 46 },
      { id: 'j-central-atrium', label: 'Central Atrium Hub', x: 48, y: 48 },
      { id: 'j-south-gallery', label: 'South Imaging Corridor', x: 48, y: 72 },
      { id: 'j-east-vestibule', label: 'East Plaza Vestibule', x: 88, y: 48 },
    ],
    edges: [
      {
        id: 'e-or-north-j',
        fromId: 'room-or-suite',
        toId: 'j-or-junction',
        distanceMeters: 18,
        stretcherAccessible: true,
        landmarkNote: 'Surgical Scrub Airlock',
      },
      {
        id: 'e-or-j-amb',
        fromId: 'j-or-junction',
        toId: 'exit-north-ambulance',
        distanceMeters: 16,
        stretcherAccessible: true,
        landmarkNote: 'North Ambulance Corridor',
      },
      {
        id: 'e-or-j-outpatient',
        fromId: 'j-central-atrium',
        toId: 'room-outpatient',
        distanceMeters: 22,
        stretcherAccessible: true,
        landmarkNote: 'Outpatient Connector',
      },
      {
        id: 'e-or-j-atrium',
        fromId: 'j-or-junction',
        toId: 'j-central-atrium',
        distanceMeters: 16,
        stretcherAccessible: true,
        landmarkNote: 'Central Atrium Spine',
      },
      {
        id: 'e-atrium-west-stairs',
        fromId: 'j-central-atrium',
        toId: 'exit-west-stairs',
        distanceMeters: 28,
        stretcherAccessible: false,
        landmarkNote: 'West Service Hall',
      },
      {
        id: 'e-atrium-south',
        fromId: 'j-central-atrium',
        toId: 'j-south-gallery',
        distanceMeters: 20,
        stretcherAccessible: true,
        landmarkNote: 'Central Atrium South Spine',
      },
      {
        id: 'e-pacu-south',
        fromId: 'room-pacu',
        toId: 'j-south-gallery',
        distanceMeters: 18,
        stretcherAccessible: true,
        landmarkNote: 'PACU Wide Double Doors',
      },
      {
        id: 'e-south-imaging',
        fromId: 'j-south-gallery',
        toId: 'room-imaging',
        distanceMeters: 22,
        stretcherAccessible: true,
        landmarkNote: 'Radiology Corridor',
      },
      {
        id: 'e-atrium-east',
        fromId: 'j-central-atrium',
        toId: 'j-east-vestibule',
        distanceMeters: 26,
        stretcherAccessible: true,
        landmarkNote: 'Main East Concourse Hallway',
      },
      {
        id: 'e-imaging-east',
        fromId: 'room-imaging',
        toId: 'j-east-vestibule',
        distanceMeters: 24,
        stretcherAccessible: true,
        landmarkNote: 'East Gallery past MRI',
      },
      {
        id: 'e-outpatient-east',
        fromId: 'room-outpatient',
        toId: 'j-east-vestibule',
        distanceMeters: 26,
        stretcherAccessible: true,
        landmarkNote: 'Outpatient East Walkway',
      },
      {
        id: 'e-east-plaza-exit',
        fromId: 'j-east-vestibule',
        toId: 'exit-east-plaza',
        distanceMeters: 12,
        stretcherAccessible: true,
        landmarkNote: 'East Plaza Main Doors',
      },
    ],
    cameras: [
      {
        id: 'cam-b1',
        label: 'CAM 01',
        zoneName: 'Surgical North',
        x: 37,
        y: 15,
        coneAngleDeg: 45,
        linkedEdgeId: 'e-or-j-amb',
        status: 'clear',
        lastAnalysis: '99% Clear — Ambulance bay clear',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 01', 'SURGICAL NORTH', '#10B981', 'surgery'),
            caption: 'Baseline Surgical North corridor',
          },
        ],
      },
      {
        id: 'cam-b2',
        label: 'CAM 02',
        zoneName: 'Central Atrium',
        x: 42,
        y: 44,
        coneAngleDeg: 180,
        linkedEdgeId: 'e-atrium-south',
        status: 'clear',
        lastAnalysis: '98% Clear — Atrium traffic normal',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 02', 'CENTRAL ATRIUM', '#10B981', 'lobby'),
            caption: 'Baseline Central Atrium',
          },
        ],
      },
      {
        id: 'cam-b3',
        label: 'CAM 03',
        zoneName: 'Outpatient Walk',
        x: 66,
        y: 42,
        coneAngleDeg: 20,
        linkedEdgeId: 'e-outpatient-east',
        status: 'clear',
        lastAnalysis: 'Open — No obstructions',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 03', 'OUTPATIENT WALK', '#10B981', 'hallway'),
            caption: 'Baseline Outpatient Walkway',
          },
        ],
      },
      {
        id: 'cam-b4',
        label: 'CAM 04',
        zoneName: 'East Plaza Exit',
        x: 86,
        y: 43,
        coneAngleDeg: 0,
        linkedEdgeId: 'e-east-plaza-exit',
        status: 'clear',
        lastAnalysis: '0 Obstacles — Automatic doors active',
        referencePhotos: [
          {
            url: makeClinicalFeedSvg('CAM 04', 'EAST PLAZA', '#10B981', 'ramp'),
            caption: 'Baseline East Plaza Exit',
          },
        ],
      },
    ],
    simulatedHazard: {
      cameraId: 'cam-b1',
      status: 'smoke',
      hazardTitle: 'HAZARD: SMOKE DETECTED',
      hazardDetail: 'North Ambulance Bay Blocked • CAM 01 Smoke Alert',
      zoneBox: { x: 34, y: 9, width: 16, height: 15 },
    },
  },
];
