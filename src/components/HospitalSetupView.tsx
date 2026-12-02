import React, { useRef, useState } from 'react';
import {
  Accessibility,
  AlertCircle,
  Building2,
  Camera,
  CheckCircle2,
  DoorOpen,
  ImagePlus,
  Loader2,
  MapPin,
  Move,
  Sparkles,
  Trash2,
  Upload,
  KeyRound,
  Link2,
} from 'lucide-react';
import { CameraNode, ExitNode, FloorPlan, RoomNode } from '../types/hospital';
import {
  AIProvider,
  analyzeFloorPlanImage,
  describeCorridorPhoto,
  getAISettings,
  getRuntimeApiKey,
  isGeminiConfigured,
  saveAISettings,
  saveRuntimeApiKey,
} from '../services/geminiService';
import {
  compressCorridorPhoto,
  compressFloorPlanImage,
} from '../utils/imageUtils';
import { getAllGraphNodes } from '../utils/pathfinding';

interface HospitalSetupViewProps {
  floorPlans: FloorPlan[];
  activeFloorPlan: FloorPlan;
  onSelectFloorPlan: (id: string) => void;
  onSaveAndActivateFloorPlan: (plan: FloorPlan) => void;
  onUpdateFloorPlan: (plan: FloorPlan) => void;
  onDeleteFloorPlan: (id: string) => void;
  onSwitchToLive: () => void;
}

type InspectorTab = 'cameras' | 'rooms' | 'exits';
type PlaceMode = 'inspect' | 'move-camera' | 'room' | 'exit' | 'camera';

export const HospitalSetupView: React.FC<HospitalSetupViewProps> = ({
  floorPlans,
  activeFloorPlan,
  onSelectFloorPlan,
  onSaveAndActivateFloorPlan,
  onUpdateFloorPlan,
  onDeleteFloorPlan,
  onSwitchToLive,
}) => {
  // Step 1: Upload & AI Analysis state
  const [hospitalName, setHospitalName] = useState('');
  const [floorLabel, setFloorLabel] = useState('');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | undefined>(undefined);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const [isAnalyzingPlan, setIsAnalyzingPlan] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);

  // Draft plan returned by Gemini (or active plan being edited)
  const [draftPlan, setDraftPlan] = useState<FloorPlan | null>(null);
  const editingPlan = draftPlan ?? activeFloorPlan;

  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('cameras');
  const [placeMode, setPlaceMode] = useState<PlaceMode>('inspect');
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(
    editingPlan.cameras[0]?.id ?? null
  );
  const [analyzingCamId, setAnalyzingCamId] = useState<string | null>(null);
  const [runtimeKeyInput, setRuntimeKeyInput] = useState<string>(() => getRuntimeApiKey());
  const [keySavedFlash, setKeySavedFlash] = useState(false);
  const [aiProvider, setAiProvider] = useState<AIProvider>(() => getAISettings().provider);
  const [ollamaUrl, setOllamaUrl] = useState<string>(() => getAISettings().ollamaUrl);
  const [ollamaModel, setOllamaModel] = useState<string>(() => getAISettings().ollamaModel);
  const [groqApiKey, setGroqApiKey] = useState<string>(() => getAISettings().groqApiKey);
  const [openrouterApiKey, setOpenrouterApiKey] = useState<string>(
    () => getAISettings().openrouterApiKey
  );
  const [cloudModel, setCloudModel] = useState<string>(() => getAISettings().cloudModel);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyPlanUpdate = (updated: FloorPlan) => {
    if (draftPlan) {
      setDraftPlan(updated);
    } else {
      onUpdateFloorPlan(updated);
    }
  };

  const handleImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setAiError(null);
    setAiStatusMsg(null);
    try {
      const compressed = await compressFloorPlanImage(file);
      setUploadedImageUrl(compressed);
      setUploadedFileName(file.name);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to compress floor plan image.');
    }
  };

  const handleAnalyzeWithAI = async () => {
    setAiError(null);
    setAiStatusMsg(null);

    if (!uploadedImageUrl) {
      setAiError('Please upload a hospital floor plan image first.');
      return;
    }
    if (!hospitalName.trim() || !floorLabel.trim()) {
      setAiError('Please enter both Hospital Name and Floor Label.');
      return;
    }
    if (!isGeminiConfigured()) {
      setAiError(
        'Missing VITE_GEMINI_API_KEY in .env.local. Add your Gemini API key and restart the dev server.'
      );
      return;
    }

    setIsAnalyzingPlan(true);
    try {
      const analyzed = await analyzeFloorPlanImage(
        uploadedImageUrl,
        hospitalName.trim(),
        floorLabel.trim()
      );
      setDraftPlan(analyzed);
      setSelectedCameraId(analyzed.cameras[0]?.id ?? null);
      setInspectorTab('cameras');
      setAiStatusMsg(
        `Gemini detected ${analyzed.rooms.length} rooms, ${analyzed.exits.length} exits, ${analyzed.edges.length} corridor edges, and ${analyzed.cameras.length} CCTV nodes. Fine-tune pins or click "Save & Activate Floor Plan".`
      );
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Gemini AI failed to analyze the floor plan.'
      );
    } finally {
      setIsAnalyzingPlan(false);
    }
  };

  const handleSaveAndActivate = () => {
    if (!draftPlan) return;
    onSaveAndActivateFloorPlan(draftPlan);
    setDraftPlan(null);
    setHospitalName('');
    setFloorLabel('');
    setUploadedImageUrl(undefined);
    setUploadedFileName('');
    setAiStatusMsg('Floor plan saved to localStorage and activated in Live Command.');
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (placeMode === 'inspect') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(98, Math.max(2, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.min(98, Math.max(2, Math.round(((e.clientY - rect.top) / rect.height) * 100)));

    if (placeMode === 'move-camera' && selectedCameraId) {
      const updatedCameras = editingPlan.cameras.map((cam) =>
        cam.id === selectedCameraId ? { ...cam, x, y } : cam
      );
      applyPlanUpdate({ ...editingPlan, cameras: updatedCameras });
      setPlaceMode('inspect');
      return;
    }

    if (placeMode === 'room') {
      const idx = editingPlan.rooms.length + 1;
      const newRoom: RoomNode = {
        id: `room-${Date.now()}`,
        label: `Sector ${idx}`,
        shortLabel: `Sector ${idx}`,
        category: 'other',
        x,
        y,
        capacityNote: 'Custom Room',
      };
      applyPlanUpdate({
        ...editingPlan,
        rooms: [...editingPlan.rooms, newRoom],
      });
      setInspectorTab('rooms');
    } else if (placeMode === 'exit') {
      const idx = editingPlan.exits.length + 1;
      const newExit: ExitNode = {
        id: `exit-${Date.now()}`,
        label: `EXIT ${idx}`,
        shortLabel: `Exit ${idx}`,
        x,
        y,
        exitType: 'doors',
        stretcherAccessible: true,
        status: 'open',
        note: 'Verified Exit',
      };
      applyPlanUpdate({
        ...editingPlan,
        exits: [...editingPlan.exits, newExit],
      });
      setInspectorTab('exits');
    } else if (placeMode === 'camera') {
      const idx = editingPlan.cameras.length + 1;
      const newCam: CameraNode = {
        id: `cam-${Date.now()}`,
        label: `CAM ${String(idx).padStart(2, '0')}`,
        zoneName: `Zone ${idx}`,
        x,
        y,
        coneAngleDeg: 90,
        linkedEdgeId: editingPlan.edges[0]?.id ?? '',
        status: 'clear',
        referencePhotos: [],
      };
      applyPlanUpdate({
        ...editingPlan,
        cameras: [...editingPlan.cameras, newCam],
      });
      setSelectedCameraId(newCam.id);
      setInspectorTab('cameras');
    }

    setPlaceMode('inspect');
  };

  const handleCameraPhotoUpload = async (camId: string, file: File) => {
    if (!file.type.startsWith('image/')) return;
    setAiError(null);
    setAnalyzingCamId(camId);

    try {
      const compressed = await compressCorridorPhoto(file);
      let caption = file.name.replace(/\.[^/.]+$/, '');
      let stretcherNote = '';

      if (isGeminiConfigured()) {
        const analysis = await describeCorridorPhoto(compressed);
        caption = analysis.description;
        stretcherNote = analysis.stretcherAccessible
          ? 'Stretcher Accessible'
          : 'Narrow / Non-Stretcher';
      } else {
        setAiError(
          'VITE_GEMINI_API_KEY not set — photo saved without AI landmark description.'
        );
      }

      const updatedCameras = editingPlan.cameras.map((cam) =>
        cam.id === camId
          ? {
              ...cam,
              lastAnalysis: stretcherNote || cam.lastAnalysis,
              referencePhotos: [
                ...cam.referencePhotos,
                {
                  url: compressed,
                  caption,
                },
              ],
            }
          : cam
      );
      applyPlanUpdate({ ...editingPlan, cameras: updatedCameras });
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Failed to analyze corridor reference photo.'
      );
    } finally {
      setAnalyzingCamId(null);
    }
  };

  const nodesMap = getAllGraphNodes(editingPlan);
  const selectedCamera =
    editingPlan.cameras.find((c) => c.id === selectedCameraId) ?? editingPlan.cameras[0] ?? null;

  return (
    <div className="grid grid-cols-12 gap-4 w-full max-w-[1440px] mx-auto lg:h-[calc(100vh-88px)] lg:min-h-[680px] lg:max-h-[800px]">
      {/* LEFT COLUMN: Step 1 Upload & AI Analyze + Saved Floor Plans */}
      <section className="col-span-12 lg:col-span-4 flex flex-col gap-4 min-h-0">
        {/* Upload & Analyze Floor Plan Card */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-4 flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between pb-2 border-b border-[#F1F5F9]">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                1. Upload & Analyze Floor Plan
              </h2>
            </div>
            {!isGeminiConfigured() && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                API Key Missing
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                  Hospital Name
                </label>
                <input
                  type="text"
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  placeholder="e.g. Erbil Teaching"
                  className="w-full h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-[12.5px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/15"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                  Floor Label
                </label>
                <input
                  type="text"
                  value={floorLabel}
                  onChange={(e) => setFloorLabel(e.target.value)}
                  placeholder="e.g. Floor 3 (ICU)"
                  className="w-full h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-[12.5px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/15"
                />
              </div>
            </div>

            {/* Drag & Drop Image Uploader */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleImageFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-2.5 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-[#0D9488] bg-[#F0FDFA]'
                  : 'border-[#CBD5E1] hover:border-[#0D9488]/60 bg-[#F8FAFC]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImageFile(file);
                }}
              />
              {uploadedImageUrl ? (
                <div className="flex items-center justify-between gap-2 text-left">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={uploadedImageUrl}
                      alt="Uploaded floor plan"
                      className="w-10 h-10 rounded object-cover border border-[#E2E8F0] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#0F172A] truncate">
                        {uploadedFileName}
                      </div>
                      <div className="text-[10.5px] text-[#10B981] font-medium">
                        Compressed & ready for AI
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadedImageUrl(undefined);
                      setUploadedFileName('');
                    }}
                    className="text-[11px] text-[#EF4444] hover:underline shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 py-1">
                  <Upload className="w-4 h-4 text-[#0D9488]" />
                  <span className="text-[12px] font-medium text-[#475569]">
                    Drop floor plan image (PNG/JPG/WebP)
                  </span>
                </div>
              )}
            </div>
          </div>

          {aiError && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-lg px-2.5 py-2 text-[11.5px] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {aiStatusMsg && !aiError && (
            <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] rounded-lg px-2.5 py-2 text-[11.5px] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
              <span>{aiStatusMsg}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isAnalyzingPlan}
              onClick={() => void handleAnalyzeWithAI()}
              className="flex-1 h-9 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {isAnalyzingPlan ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Floor Plan...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Analyze Floor Plan with AI</span>
                </>
              )}
            </button>

            {draftPlan && (
              <button
                type="button"
                onClick={handleSaveAndActivate}
                className="h-9 px-3 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-[12.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                Save & Activate
              </button>
            )}
          </div>

          {/* AI Provider & Runtime Key / Cloud / Ollama Config */}
          <div className="pt-2 border-t border-[#F1F5F9] flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[10.5px] font-semibold text-[#64748B] shrink-0">
                AI Engine:
              </span>
              <select
                value={aiProvider}
                onChange={(e) => {
                  const next = e.target.value as AIProvider;
                  setAiProvider(next);
                  const nextModel =
                    next === 'openrouter'
                      ? 'google/gemma-4-31b-it:free'
                      : next === 'groq'
                      ? 'qwen/qwen3.8-27b'
                      : cloudModel;
                  setCloudModel(nextModel);
                  saveAISettings({ provider: next, cloudModel: nextModel });
                }}
                className="flex-1 h-7 px-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-medium text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
              >
                <option value="auto">Auto (Gemini → Groq/OpenRouter → Ollama)</option>
                <option value="groq">Groq (Free Open-Source Llama Vision)</option>
                <option value="openrouter">OpenRouter (Free Qwen/Llama Vision)</option>
                <option value="ollama">Ollama (Local Open-Source • Unlimited)</option>
                <option value="gemini">Gemini Cloud Only</option>
              </select>
            </div>

            {aiProvider === 'ollama' && (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={ollamaUrl}
                  onChange={(e) => {
                    setOllamaUrl(e.target.value);
                    saveAISettings({ ollamaUrl: e.target.value });
                  }}
                  placeholder="http://localhost:11434"
                  className="h-7 px-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                />
                <input
                  type="text"
                  value={ollamaModel}
                  onChange={(e) => {
                    setOllamaModel(e.target.value);
                    saveAISettings({ ollamaModel: e.target.value });
                  }}
                  placeholder="llama3.2-vision"
                  className="h-7 px-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            )}

            {(aiProvider === 'groq' || aiProvider === 'openrouter' || aiProvider === 'auto') && (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="password"
                  value={aiProvider === 'groq' ? groqApiKey : openrouterApiKey}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (aiProvider === 'groq') {
                      setGroqApiKey(val);
                      saveAISettings({ groqApiKey: val });
                    } else {
                      setOpenrouterApiKey(val);
                      saveAISettings({ openrouterApiKey: val });
                    }
                  }}
                  placeholder={
                    aiProvider === 'groq'
                      ? 'Groq Key (gsk_...)'
                      : 'OpenRouter Key (sk-or-...)'
                  }
                  className="h-7 px-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D9488]"
                />
                <input
                  type="text"
                  value={cloudModel}
                  onChange={(e) => {
                    setCloudModel(e.target.value);
                    saveAISettings({ cloudModel: e.target.value });
                  }}
                  placeholder="Model ID"
                  className="h-7 px-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            )}

            {(aiProvider === 'gemini' || aiProvider === 'auto') && (
              <div className="flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                <input
                  type="password"
                  value={runtimeKeyInput}
                  onChange={(e) => setRuntimeKeyInput(e.target.value)}
                  placeholder="Optional: Override Gemini API key (AQ...)"
                  className="flex-1 h-7 px-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0D9488]"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveRuntimeApiKey(runtimeKeyInput);
                    setKeySavedFlash(true);
                    window.setTimeout(() => setKeySavedFlash(false), 1800);
                  }}
                  className="h-7 px-2.5 rounded-md bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] text-[11px] font-medium cursor-pointer shrink-0"
                >
                  {keySavedFlash ? 'Saved' : 'Set Key'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Saved Floor Plans List */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-4 flex flex-col min-h-0 flex-1">
          <div className="flex items-center justify-between pb-2 border-b border-[#F1F5F9] shrink-0">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0D9488]" />
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Saved Floor Plans
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-full tabular-nums">
              {floorPlans.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto clinical-scroll pt-2.5 flex flex-col gap-2 min-h-0">
            {floorPlans.map((fp) => {
              const isActive = !draftPlan && fp.id === activeFloorPlan.id;
              return (
                <div
                  key={fp.id}
                  className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                    isActive
                      ? 'border-[#0D9488] bg-[#F0FDFA]/60'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12.5px] font-semibold text-[#0F172A] truncate">
                        {fp.hospitalName}
                      </span>
                      {isActive && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#0D9488] text-white">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {fp.floorLabel} • {fp.rooms.length} rooms • {fp.cameras.length} cams
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftPlan(null);
                        onSelectFloorPlan(fp.id);
                        if (isActive) onSwitchToLive();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] hover:bg-[#0D9488] hover:text-white text-[#0F172A] text-[11px] font-medium transition-colors cursor-pointer"
                    >
                      {isActive ? 'Open Live' : 'Switch'}
                    </button>
                    <button
                      type="button"
                      disabled={floorPlans.length <= 1}
                      onClick={() => onDeleteFloorPlan(fp.id)}
                      title="Delete Floor Plan"
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Step 2 Interactive Preview & Step 3 Camera Reference Photos */}
      <section className="col-span-12 lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-4 flex flex-col gap-3 min-h-0">
        {/* Header & Pin Adjustment Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#0F172A] truncate">
                2. Interactive Blueprint & Pin Calibration — {editingPlan.hospitalName} ({editingPlan.floorLabel})
              </h2>
              {draftPlan && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] shrink-0">
                  Unsaved AI Draft
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-[#64748B]">
              Click any camera pin to upload corridor reference photos, or use tools to adjust pins
            </p>
          </div>

          <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-lg shrink-0">
            {(
              [
                { id: 'inspect', label: 'Inspect' },
                { id: 'move-camera', label: 'Move Cam' },
                { id: 'room', label: '+ Room' },
                { id: 'exit', label: '+ Exit' },
                { id: 'camera', label: '+ Camera' },
              ] as { id: PlaceMode; label: string }[]
            ).map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => setPlaceMode(tool.id)}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                  placeMode === tool.id
                    ? 'bg-[#0D9488] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tool.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Floor Plan Overlay Preview */}
        <div
          onClick={handleCanvasClick}
          className={`relative h-[300px] w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl overflow-hidden shrink-0 ${
            placeMode !== 'inspect' ? 'cursor-crosshair ring-2 ring-[#0D9488]/30' : ''
          }`}
        >
          {editingPlan.imageUrl && (
            <img
              src={editingPlan.imageUrl}
              alt={editingPlan.floorLabel}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
          )}

          {/* Corridor Graph Edges SVG */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {editingPlan.edges.map((edge) => {
              const from = nodesMap.get(edge.fromId);
              const to = nodesMap.get(edge.toId);
              if (!from || !to) return null;
              return (
                <line
                  key={edge.id}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={edge.stretcherAccessible ? '#0D9488' : '#94A3B8'}
                  strokeWidth="0.7"
                  strokeDasharray="1.5 1"
                  strokeOpacity="0.65"
                />
              );
            })}
          </svg>

          {/* Rooms */}
          {editingPlan.rooms.map((room) => (
            <div
              key={room.id}
              style={{
                left: `${Math.min(88, Math.max(12, room.x))}%`,
                top: `${Math.min(90, Math.max(10, room.y))}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 bg-white/95 border border-[#0D9488] text-[#0F172A] text-[10px] font-semibold px-2 py-0.5 rounded-md shadow-sm flex items-center gap-1 pointer-events-none whitespace-nowrap"
            >
              <MapPin className="w-3 h-3 text-[#0D9488]" />
              <span>{room.shortLabel}</span>
            </div>
          ))}

          {/* Exits */}
          {editingPlan.exits.map((exit) => (
            <div
              key={exit.id}
              style={{
                left: `${Math.min(88, Math.max(12, exit.x))}%`,
                top: `${Math.min(90, Math.max(10, exit.y))}%`,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 text-[10px] font-semibold px-2 py-0.5 rounded-md shadow-sm flex items-center gap-1 pointer-events-none whitespace-nowrap ${
                exit.status === 'open'
                  ? 'bg-[#ECFDF5] border border-[#10B981] text-[#065F46]'
                  : 'bg-[#FEF2F2] border border-[#EF4444] text-[#991B1B]'
              }`}
            >
              <DoorOpen className="w-3 h-3" />
              <span>{exit.shortLabel}</span>
            </div>
          ))}

          {/* Interactive Camera Pins */}
          {editingPlan.cameras.map((cam) => {
            const isSelected = selectedCamera?.id === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedCameraId(cam.id);
                  setInspectorTab('cameras');
                }}
                style={{ left: `${cam.x}%`, top: `${cam.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shadow-sm flex items-center gap-1 cursor-pointer transition-transform ${
                  isSelected
                    ? 'bg-[#0D9488] text-white ring-2 ring-[#0D9488]/40 scale-110 z-20'
                    : 'bg-[#0F172A] text-white hover:scale-105 z-10'
                }`}
              >
                <Camera className="w-3 h-3 text-[#10B981]" />
                <span>{cam.label}</span>
              </button>
            );
          })}

          {placeMode !== 'inspect' && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-[#0F172A] text-white text-[11px] font-medium px-3 py-1 rounded-full shadow">
              {placeMode === 'move-camera'
                ? `Click on the map to move ${selectedCamera?.label ?? 'camera'}`
                : `Click anywhere on the floor plan to place new ${placeMode}`}
            </div>
          )}
        </div>

        {/* Bottom Inspector Tabs */}
        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2 shrink-0">
          <div className="flex items-center gap-2">
            {(
              [
                {
                  id: 'cameras',
                  label: `3. Cameras & Corridor Photos (${editingPlan.cameras.length})`,
                },
                { id: 'rooms', label: `Rooms (${editingPlan.rooms.length})` },
                { id: 'exits', label: `Exits (${editingPlan.exits.length})` },
              ] as { id: InspectorTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id)}
                className={`px-3 py-1 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                  inspectorTab === t.id
                    ? 'bg-[#0D9488]/10 text-[#0D9488] font-semibold'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {draftPlan && (
            <button
              type="button"
              onClick={handleSaveAndActivate}
              className="px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-[12px] font-semibold transition-colors cursor-pointer"
            >
              Save & Activate Floor Plan
            </button>
          )}
        </div>

        {/* Inspector Body */}
        <div className="flex-1 overflow-y-auto clinical-scroll min-h-0 pr-1">
          {inspectorTab === 'cameras' && selectedCamera && (
            <div className="grid grid-cols-12 gap-3 h-full">
              {/* Camera Selector List */}
              <div className="col-span-12 md:col-span-4 flex flex-col gap-1.5">
                {editingPlan.cameras.map((cam) => {
                  const isSel = cam.id === selectedCamera.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => setSelectedCameraId(cam.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSel
                          ? 'border-[#0D9488] bg-[#F0FDFA]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono font-bold bg-[#0F172A] text-white px-1.5 py-0.5 rounded">
                          {cam.label}
                        </span>
                        <span className="text-[10.5px] text-[#64748B] tabular-nums">
                          {cam.referencePhotos.length} photo
                          {cam.referencePhotos.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="text-[12.5px] font-semibold text-[#0F172A] mt-1 truncate">
                        {cam.zoneName}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Camera Detail & Reference Photo AI Card */}
              <div className="col-span-12 md:col-span-8 border border-[#E2E8F0] rounded-xl p-3 bg-[#F8FAFC] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-mono font-bold bg-[#0D9488] text-white px-2 py-0.5 rounded">
                      {selectedCamera.label}
                    </span>
                    <input
                      type="text"
                      value={selectedCamera.zoneName}
                      onChange={(e) => {
                        const updated = editingPlan.cameras.map((c) =>
                          c.id === selectedCamera.id
                            ? { ...c, zoneName: e.target.value }
                            : c
                        );
                        applyPlanUpdate({ ...editingPlan, cameras: updated });
                      }}
                      className="text-[13px] font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md px-2 py-0.5 focus:border-[#0D9488] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setPlaceMode('move-camera')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0D9488] text-[11px] font-medium text-[#0F172A] flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Move className="w-3 h-3 text-[#0D9488]" />
                    <span>Reposition ({selectedCamera.x}%, {selectedCamera.y}%)</span>
                  </button>
                </div>

                {/* Smart Hospital Camera Link (IP / Snapshot / Stream URL) */}
                <div className="flex items-center gap-2 bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                  <input
                    type="url"
                    value={selectedCamera.streamUrl ?? ''}
                    onChange={(e) => {
                      const updated = editingPlan.cameras.map((c) =>
                        c.id === selectedCamera.id
                          ? { ...c, streamUrl: e.target.value }
                          : c
                      );
                      applyPlanUpdate({ ...editingPlan, cameras: updated });
                    }}
                    placeholder="Hospital Camera Stream / Snapshot URL (optional HTTP/MJPEG)"
                    className="flex-1 text-[11.5px] text-[#0F172A] placeholder:text-[#94A3B8] bg-transparent focus:outline-none"
                  />
                </div>

                <div className="text-[11.5px] text-[#64748B]">
                  Upload 1+ corridor/door photos for {selectedCamera.label}. Gemini Vision automatically generates an evacuation landmark description:
                </div>

                {/* Reference Photos with Editable AI Descriptions */}
                <div className="flex flex-col gap-2">
                  {selectedCamera.referencePhotos.map((photo, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 bg-white border border-[#E2E8F0] rounded-lg p-2"
                    >
                      <img
                        src={photo.url}
                        alt={photo.caption}
                        className="w-20 h-14 rounded object-cover border border-[#E2E8F0] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-0.5">
                          AI Landmark Description
                        </label>
                        <input
                          type="text"
                          value={photo.caption}
                          onChange={(e) => {
                            const updated = editingPlan.cameras.map((c) => {
                              if (c.id !== selectedCamera.id) return c;
                              const nextPhotos = c.referencePhotos.map((p, pIdx) =>
                                pIdx === idx ? { ...p, caption: e.target.value } : p
                              );
                              return { ...c, referencePhotos: nextPhotos };
                            });
                            applyPlanUpdate({ ...editingPlan, cameras: updated });
                          }}
                          className="w-full text-[12px] text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2 py-1 focus:border-[#0D9488] focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}

                  <label className="border border-dashed border-[#CBD5E1] hover:border-[#0D9488] bg-white rounded-lg p-2.5 flex items-center justify-center gap-2 text-[12px] font-medium text-[#0D9488] cursor-pointer transition-colors">
                    {analyzingCamId === selectedCamera.id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Analyzing corridor photo with Gemini Vision...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-4 h-4" />
                        <span>Upload Corridor / Door Reference Photo</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={analyzingCamId === selectedCamera.id}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleCameraPhotoUpload(selectedCamera.id, file);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {inspectorTab === 'rooms' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {editingPlan.rooms.map((room) => (
                <div
                  key={room.id}
                  className="border border-[#E2E8F0] rounded-xl p-2.5 bg-[#F8FAFC] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={room.shortLabel}
                      onChange={(e) => {
                        const updated = editingPlan.rooms.map((r) =>
                          r.id === room.id
                            ? { ...r, shortLabel: e.target.value, label: e.target.value }
                            : r
                        );
                        applyPlanUpdate({ ...editingPlan, rooms: updated });
                      }}
                      className="text-[13px] font-semibold text-[#0F172A] bg-transparent border-b border-transparent focus:border-[#0D9488] focus:outline-none w-full"
                    />
                    <div className="text-[11px] text-[#64748B] truncate">
                      {room.capacityNote} • ({room.x}%, {room.y}%)
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {inspectorTab === 'exits' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {editingPlan.exits.map((exit) => (
                <div
                  key={exit.id}
                  className="border border-[#E2E8F0] rounded-xl p-2.5 bg-[#F8FAFC] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#0F172A] truncate">
                      {exit.label}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      ({exit.x}%, {exit.y}%) • {exit.note}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const updated = editingPlan.exits.map((ex) =>
                          ex.id === exit.id
                            ? { ...ex, stretcherAccessible: !ex.stretcherAccessible }
                            : ex
                        );
                        applyPlanUpdate({ ...editingPlan, exits: updated });
                      }}
                      title="Toggle Stretcher Accessible"
                      className={`px-2 py-1 rounded-full text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer ${
                        exit.stretcherAccessible
                          ? 'bg-[#0D9488]/10 text-[#0D9488] border border-[#0D9488]/30'
                          : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                      }`}
                    >
                      <Accessibility className="w-3 h-3" />
                      <span>{exit.stretcherAccessible ? 'Stretcher OK' : 'No Stretcher'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const updated = editingPlan.exits.map((ex) =>
                          ex.id === exit.id
                            ? {
                                ...ex,
                                status: (ex.status === 'open' ? 'offline' : 'open') as
                                  | 'open'
                                  | 'offline',
                              }
                            : ex
                        );
                        applyPlanUpdate({ ...editingPlan, exits: updated });
                      }}
                      className={`px-2 py-1 rounded-full text-[10.5px] font-semibold cursor-pointer ${
                        exit.status === 'open'
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                      }`}
                    >
                      {exit.status === 'open' ? 'Open' : 'Offline'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
