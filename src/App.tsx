import { useEffect, useMemo, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { PRESET_FLOOR_PLANS } from './data/presets';
import { CameraStatus, FloorPlan, RouteMode } from './types/hospital';
import { computeEvacuationRoute } from './utils/pathfinding';
import { ActiveTab, TopBar } from './components/TopBar';
import { FloorPlanCanvas } from './components/FloorPlanCanvas';
import { CctvMonitorPanel } from './components/CctvMonitorPanel';
import { GuidanceEnginePanel } from './components/GuidanceEnginePanel';
import { HospitalSetupView } from './components/HospitalSetupView';
import { DemoGuideModal } from './components/DemoGuideModal';

const STORAGE_KEY = 'saferoute_custom_floor_plans_v1';
const JUDGE_BANNER_DISMISSED_KEY = 'saferoute_judge_banner_dismissed';

interface LiveCameraOverride {
  status: CameraStatus;
  snapshotUrl: string;
  summary: string;
}

function loadInitialFloorPlans(): FloorPlan[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return PRESET_FLOOR_PLANS;
    const customPlans = JSON.parse(raw) as FloorPlan[];
    if (!Array.isArray(customPlans)) return PRESET_FLOOR_PLANS;
    const presetIds = new Set(PRESET_FLOOR_PLANS.map((p) => p.id));
    const filteredCustom = customPlans.filter((p) => p && p.id && !presetIds.has(p.id));
    return [...PRESET_FLOOR_PLANS, ...filteredCustom];
  } catch {
    return PRESET_FLOOR_PLANS;
  }
}

export function App() {
  const [floorPlans, setFloorPlans] = useState<FloorPlan[]>(loadInitialFloorPlans);
  const [activeFloorPlanId, setActiveFloorPlanId] = useState<string>(
    PRESET_FLOOR_PLANS[0].id
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('live');
  const [isSimulatedEmergency, setIsSimulatedEmergency] = useState<boolean>(false);
  const [routeMode, setRouteMode] = useState<RouteMode>('stretcher');
  const [selectedRoomByPlan, setSelectedRoomByPlan] = useState<Record<string, string>>({});
  const [liveCameraOverrides, setLiveCameraOverrides] = useState<
    Record<string, LiveCameraOverride>
  >({});
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [showJudgeBanner, setShowJudgeBanner] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(JUDGE_BANNER_DISMISSED_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const handleDismissBanner = () => {
    setShowJudgeBanner(false);
    try {
      sessionStorage.setItem(JUDGE_BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  // Persist user-created floor plans to localStorage (keep built-in presets clean)
  useEffect(() => {
    try {
      const presetIds = new Set(PRESET_FLOOR_PLANS.map((p) => p.id));
      const customPlans = floorPlans.filter((p) => !presetIds.has(p.id));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customPlans));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [floorPlans]);

  const baseFloorPlan = useMemo(
    () => floorPlans.find((fp) => fp.id === activeFloorPlanId) ?? floorPlans[0],
    [floorPlans, activeFloorPlanId]
  );

  // Merge simulated emergency OR live Gemini-detected CCTV hazard overrides
  const activeFloorPlan: FloorPlan = useMemo(() => {
    const cameras = baseFloorPlan.cameras.map((cam) => {
      const override = liveCameraOverrides[cam.id];
      if (override) {
        return {
          ...cam,
          status: override.status,
          lastAnalysis: override.summary,
          referencePhotos: [
            { url: override.snapshotUrl, caption: override.summary },
            ...cam.referencePhotos,
          ],
        };
      }
      if (isSimulatedEmergency && cam.id === baseFloorPlan.simulatedHazard.cameraId) {
        return { ...cam, status: baseFloorPlan.simulatedHazard.status };
      }
      return { ...cam, status: 'clear' as CameraStatus };
    });

    const hazardCam = cameras.find((c) => c.status !== 'clear');
    const simulatedHazard =
      hazardCam && liveCameraOverrides[hazardCam.id]
        ? {
            cameraId: hazardCam.id,
            status: hazardCam.status as Exclude<CameraStatus, 'clear'>,
            hazardTitle: `HAZARD: ${hazardCam.status.toUpperCase()} DETECTED`,
            hazardDetail: `${hazardCam.zoneName} • ${hazardCam.label} Vision Alert`,
            zoneBox: {
              x: Math.max(2, Math.min(80, hazardCam.x - 9)),
              y: Math.max(2, Math.min(78, hazardCam.y - 9)),
              width: 18,
              height: 18,
            },
          }
        : baseFloorPlan.simulatedHazard;

    return {
      ...baseFloorPlan,
      cameras,
      simulatedHazard,
    };
  }, [baseFloorPlan, isSimulatedEmergency, liveCameraOverrides]);

  const isEmergency =
    isSimulatedEmergency || activeFloorPlan.cameras.some((c) => c.status !== 'clear');

  const selectedRoomId =
    selectedRoomByPlan[activeFloorPlan.id] ??
    activeFloorPlan.defaultOriginRoomId ??
    activeFloorPlan.rooms[0]?.id ??
    '';

  const handleSelectRoom = (roomId: string) => {
    setSelectedRoomByPlan((prev) => ({ ...prev, [activeFloorPlan.id]: roomId }));
  };

  const handleToggleEmergency = () => {
    if (isEmergency) {
      setIsSimulatedEmergency(false);
      setLiveCameraOverrides({});
    } else {
      setIsSimulatedEmergency(true);
    }
  };

  const handleCameraAnalyzed = (
    cameraId: string,
    status: CameraStatus,
    snapshotUrl: string,
    summary: string
  ) => {
    setLiveCameraOverrides((prev) => ({
      ...prev,
      [cameraId]: { status, snapshotUrl, summary },
    }));
  };

  const handleSaveAndActivateFloorPlan = (plan: FloorPlan) => {
    setFloorPlans((prev) => {
      const exists = prev.some((fp) => fp.id === plan.id);
      if (exists) {
        return prev.map((fp) => (fp.id === plan.id ? plan : fp));
      }
      return [...prev, plan];
    });
    setActiveFloorPlanId(plan.id);
    setIsSimulatedEmergency(false);
    setLiveCameraOverrides({});
  };

  const handleUpdateFloorPlan = (updated: FloorPlan) => {
    setFloorPlans((prev) => prev.map((fp) => (fp.id === updated.id ? updated : fp)));
  };

  const handleDeleteFloorPlan = (id: string) => {
    if (floorPlans.length <= 1) return;
    const remaining = floorPlans.filter((fp) => fp.id !== id);
    setFloorPlans(remaining);
    if (activeFloorPlanId === id) {
      setActiveFloorPlanId(remaining[0].id);
      setIsSimulatedEmergency(false);
      setLiveCameraOverrides({});
    }
  };

  const computedRoute = useMemo(
    () => computeEvacuationRoute(activeFloorPlan, selectedRoomId, routeMode),
    [activeFloorPlan, selectedRoomId, routeMode]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <TopBar
        floorPlans={floorPlans}
        activeFloorPlanId={activeFloorPlan.id}
        onSelectFloorPlan={(id) => {
          setActiveFloorPlanId(id);
        }}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isEmergency={isEmergency}
        onToggleEmergency={handleToggleEmergency}
        onOpenGuide={() => setIsGuideOpen(true)}
      />

      <main className="flex-1 w-full p-3 sm:p-4">
        {showJudgeBanner && (
          <div className="max-w-[1440px] mx-auto mb-3 bg-white border border-[#CCFBF1] rounded-xl px-3.5 py-2 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-lg bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0">
                <BookOpen className="w-3.5 h-3.5" />
              </div>
              <p className="text-[12px] sm:text-[12.5px] text-[#0F172A] truncate">
                <span className="font-semibold text-[#0D9488]">Competition Judges Guide:</span>{' '}
                New to SafeRoute AI? Open the 60-second walkthrough (EN / العربية).
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsGuideOpen(true)}
                className="px-3 py-1 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-[11.5px] font-semibold transition-colors cursor-pointer"
              >
                Open Guide
              </button>
              <button
                type="button"
                onClick={handleDismissBanner}
                aria-label="Dismiss guide banner"
                className="p-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'live' ? (
          <div
            className={`grid grid-cols-12 gap-4 w-full max-w-[1440px] mx-auto ${
              showJudgeBanner
                ? 'lg:h-[calc(100vh-132px)] lg:min-h-[640px] lg:max-h-[756px]'
                : 'lg:h-[calc(100vh-88px)] lg:min-h-[680px] lg:max-h-[800px]'
            }`}
          >
            {/* Left ~65% (8/12 cols): Interactive Floor Plan Canvas */}
            <section className="col-span-12 lg:col-span-8 min-h-0 lg:h-full">
              <FloorPlanCanvas
                floorPlan={activeFloorPlan}
                selectedRoomId={selectedRoomId}
                onSelectRoom={handleSelectRoom}
                routeMode={routeMode}
                onChangeRouteMode={setRouteMode}
                isEmergency={isEmergency}
                route={computedRoute}
              />
            </section>

            {/* Right ~35% (4/12 cols): Stacked CCTV Monitor + Guidance Engine */}
            <section className="col-span-12 lg:col-span-4 flex flex-col gap-4 min-h-0 lg:h-full">
              <CctvMonitorPanel
                cameras={activeFloorPlan.cameras}
                isEmergency={isEmergency}
                onCameraAnalyzed={handleCameraAnalyzed}
              />
              <GuidanceEnginePanel
                floorPlan={activeFloorPlan}
                isEmergency={isEmergency}
                route={computedRoute}
                routeMode={routeMode}
              />
            </section>
          </div>
        ) : (
          <HospitalSetupView
            floorPlans={floorPlans}
            activeFloorPlan={baseFloorPlan}
            onSelectFloorPlan={setActiveFloorPlanId}
            onSaveAndActivateFloorPlan={handleSaveAndActivateFloorPlan}
            onUpdateFloorPlan={handleUpdateFloorPlan}
            onDeleteFloorPlan={handleDeleteFloorPlan}
            onSwitchToLive={() => setActiveTab('live')}
          />
        )}
      </main>

      <DemoGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        onStartDemoEmergency={() => {
          setIsGuideOpen(false);
          setActiveTab('live');
          setIsSimulatedEmergency(true);
        }}
        onOpenSetup={() => {
          setIsGuideOpen(false);
          setActiveTab('setup');
        }}
      />
    </div>
  );
}

export default App;
