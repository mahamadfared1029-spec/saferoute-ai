import {
  CameraNode,
  CorridorEdge,
  EvacuationRoute,
  ExitNode,
  FloorPlan,
  JunctionNode,
  RoomNode,
  RouteMode,
  RouteStep,
} from '../types/hospital';

type GraphNode =
  | (RoomNode & { kind: 'room' })
  | (ExitNode & { kind: 'exit' })
  | (JunctionNode & { kind: 'junction' });

export function getAllGraphNodes(plan: FloorPlan): Map<string, GraphNode> {
  const map = new Map<string, GraphNode>();
  for (const r of plan.rooms) map.set(r.id, { ...r, kind: 'room' });
  for (const e of plan.exits) map.set(e.id, { ...e, kind: 'exit' });
  for (const j of plan.junctions) map.set(j.id, { ...j, kind: 'junction' });
  return map;
}

/**
 * Computes the shortest safe evacuation route from `originRoomId` to any open exit,
 * respecting `routeMode` (stretcher accessibility) and avoiding edges whose linked
 * camera reports a hazard (`status !== 'clear'`).
 */
export function computeEvacuationRoute(
  plan: FloorPlan,
  originRoomId: string,
  routeMode: RouteMode
): EvacuationRoute | null {
  const originRoom = plan.rooms.find((r) => r.id === originRoomId) ?? plan.rooms[0];
  if (!originRoom) return null;

  const nodes = getAllGraphNodes(plan);

  // Determine blocked edges from non-clear cameras
  const blockedEdgeMap = new Map<string, CameraNode>();
  for (const cam of plan.cameras) {
    if (cam.status !== 'clear') {
      blockedEdgeMap.set(cam.linkedEdgeId, cam);
    }
  }

  // Build adjacency list
  const adj = new Map<string, { neighborId: string; edge: CorridorEdge }[]>();
  for (const nodeId of nodes.keys()) {
    adj.set(nodeId, []);
  }

  for (const edge of plan.edges) {
    if (blockedEdgeMap.has(edge.id)) continue;
    if (routeMode === 'stretcher' && !edge.stretcherAccessible) continue;

    adj.get(edge.fromId)?.push({ neighborId: edge.toId, edge });
    adj.get(edge.toId)?.push({ neighborId: edge.fromId, edge });
  }

  // Dijkstra's algorithm
  const dist = new Map<string, number>();
  const prevNode = new Map<string, string | null>();
  const prevEdge = new Map<string, CorridorEdge | null>();
  const visited = new Set<string>();

  for (const id of nodes.keys()) {
    dist.set(id, Infinity);
    prevNode.set(id, null);
    prevEdge.set(id, null);
  }
  dist.set(originRoom.id, 0);

  while (true) {
    let u: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (u === null || best === Infinity) break;
    visited.add(u);

    const neighbors = adj.get(u) ?? [];
    for (const { neighborId, edge } of neighbors) {
      if (visited.has(neighborId)) continue;
      const alt = best + edge.distanceMeters;
      if (alt < (dist.get(neighborId) ?? Infinity)) {
        dist.set(neighborId, alt);
        prevNode.set(neighborId, u);
        prevEdge.set(neighborId, edge);
      }
    }
  }

  // Pick best eligible exit
  const eligibleExits = plan.exits.filter((ex) => {
    if (ex.status !== 'open') return false;
    if (routeMode === 'stretcher' && !ex.stretcherAccessible) return false;
    return (dist.get(ex.id) ?? Infinity) < Infinity;
  });

  if (eligibleExits.length === 0) return null;

  eligibleExits.sort((a, b) => (dist.get(a.id) ?? Infinity) - (dist.get(b.id) ?? Infinity));
  const bestExit = eligibleExits[0];

  // Reconstruct path
  const pathNodeIds: string[] = [];
  const edgeIds: string[] = [];
  const pathEdges: CorridorEdge[] = [];
  let curr: string | null = bestExit.id;
  while (curr !== null) {
    pathNodeIds.unshift(curr);
    const e = prevEdge.get(curr);
    if (e) {
      edgeIds.unshift(e.id);
      pathEdges.unshift(e);
    }
    curr = prevNode.get(curr) ?? null;
  }

  const totalMeters = Math.round(dist.get(bestExit.id) ?? 0);
  // Stretcher speed ~ 1.1 m/s, walking ~ 1.5 m/s
  const speed = routeMode === 'stretcher' ? 1.15 : 1.55;
  const estimatedSeconds = Math.max(12, Math.round(totalMeters / speed));

  // Build concise clinical steps
  const bypassedCameras = Array.from(blockedEdgeMap.values());
  const steps: RouteStep[] = [];

  if (pathEdges.length > 0) {
    steps.push({
      id: 'step-1',
      type: 'proceed',
      text: `Exit ${originRoom.shortLabel} via ${pathEdges[0].landmarkNote}.`,
    });
  }

  if (bypassedCameras.length > 0) {
    const cam = bypassedCameras[0];
    steps.push({
      id: 'step-bypass',
      type: 'bypass',
      text: `BYPASS ${cam.zoneName} — ${
        cam.status === 'fire'
          ? 'Active fire & thermal hazard'
          : cam.status === 'smoke'
          ? 'Dense smoke obstruction'
          : 'Corridor blocked'
      } detected on ${cam.label}.`,
    });
  } else if (pathEdges.length > 2) {
    const mid = pathEdges[Math.floor(pathEdges.length / 2)];
    steps.push({
      id: 'step-mid',
      type: 'proceed',
      text: `Continue along ${mid.landmarkNote} (${totalMeters}m total clear corridor).`,
    });
  }

  steps.push({
    id: 'step-exit',
    type: 'exit',
    text: `Proceed directly into ${bestExit.shortLabel} (${bestExit.note}).`,
  });

  return {
    originRoom,
    exit: bestExit,
    pathNodeIds,
    edgeIds,
    totalMeters,
    estimatedSeconds,
    steps,
    bypassedCameras,
  };
}
