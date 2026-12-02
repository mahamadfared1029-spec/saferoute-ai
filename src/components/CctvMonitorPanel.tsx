import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Radio,
  LayoutGrid,
  Upload,
  Loader2,
  Video,
  VideoOff,
  ScanEye,
  Sparkles,
} from 'lucide-react';
import { CameraNode, CameraStatus } from '../types/hospital';
import { compressCorridorPhoto } from '../utils/imageUtils';
import { analyzeCameraFrame, isGeminiConfigured } from '../services/geminiService';

interface CctvMonitorPanelProps {
  cameras: CameraNode[];
  isEmergency: boolean;
  onCameraAnalyzed: (
    cameraId: string,
    status: CameraStatus,
    snapshotUrl: string,
    summary: string
  ) => void;
}

export const CctvMonitorPanel: React.FC<CctvMonitorPanelProps> = ({
  cameras,
  isEmergency,
  onCameraAnalyzed,
}) => {
  const visibleCameras = cameras.slice(0, 4);
  const [analyzingCamId, setAnalyzingCamId] = useState<string | null>(null);
  const [isScanningAll, setIsScanningAll] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  // Live Webcam CCTV state (one active live webcam feed at a time)
  const [liveCamId, setLiveCamId] = useState<string | null>(null);
  const [autoScan, setAutoScan] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setAutoScan(false);
    setLiveCamId(null);
  }, []);

  useEffect(() => {
    return () => stopWebcam();
  }, [stopWebcam]);

  // Attach stream whenever videoRef mounts for liveCamId
  useEffect(() => {
    if (liveCamId && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [liveCamId]);

  const toggleLiveCam = async (camId: string) => {
    setFeedError(null);
    if (liveCamId === camId) {
      stopWebcam();
      return;
    }

    stopWebcam();

    if (!navigator.mediaDevices?.getUserMedia) {
      setFeedError('Webcam access requires HTTPS or localhost.');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setLiveCamId(camId);
    } catch (err) {
      setFeedError(
        err instanceof Error ? err.message : 'Camera permission denied or unavailable.'
      );
    }
  };

  const scanLiveFrame = useCallback(
    async (cam: CameraNode) => {
      if (!videoRef.current || analyzingCamId === cam.id) return;
      if (!isGeminiConfigured()) {
        setFeedError('Missing Gemini API key configuration for live scanning.');
        setAutoScan(false);
        return;
      }

      const video = videoRef.current;
      if (video.videoWidth === 0 || video.videoHeight === 0) return;

      const maxWidth = 480;
      const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);

      setAnalyzingCamId(cam.id);
      setFeedError(null);
      try {
        const result = await analyzeCameraFrame(dataUrl, cam.label, cam.zoneName);
        onCameraAnalyzed(cam.id, result.status, dataUrl, result.summary);
      } catch (err) {
        setFeedError(err instanceof Error ? err.message : 'Live frame scan failed.');
      } finally {
        setAnalyzingCamId(null);
      }
    },
    [analyzingCamId, onCameraAnalyzed]
  );

  // Auto-Scan interval (every 4.5s when enabled on active Live Cam)
  useEffect(() => {
    if (!autoScan || !liveCamId) return;
    const cam = visibleCameras.find((c) => c.id === liveCamId);
    if (!cam) return;

    const timer = window.setInterval(() => {
      void scanLiveFrame(cam);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [autoScan, liveCamId, visibleCameras, scanLiveFrame]);

  const handleTestFrameUpload = async (cam: CameraNode, file: File) => {
    if (!file.type.startsWith('image/')) return;
    setFeedError(null);
    if (!isGeminiConfigured()) {
      setFeedError('Missing Gemini API key configuration for CCTV AI inspection.');
      return;
    }

    setAnalyzingCamId(cam.id);
    try {
      const compressed = await compressCorridorPhoto(file);
      const result = await analyzeCameraFrame(compressed, cam.label, cam.zoneName);
      onCameraAnalyzed(cam.id, result.status, compressed, result.summary);
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'CCTV frame analysis failed.');
    } finally {
      setAnalyzingCamId(null);
    }
  };

  const toDataUrlFromImageUrl = async (url: string): Promise<string> => {
    if (url.startsWith('data:image/jpeg') || url.startsWith('data:image/png') || url.startsWith('data:image/webp')) {
      return url;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not load camera frame for AI scan.'));
      img.src = url;
    });
    const maxW = 480;
    const scale = img.width > maxW ? maxW / img.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.75);
  };

  const handleSmartScanAll = async () => {
    if (isScanningAll) return;
    setFeedError(null);
    if (!isGeminiConfigured()) {
      setFeedError('Configure an AI key in Hospital Setup to run Smart AI Scan.');
      return;
    }

    setIsScanningAll(true);
    try {
      for (const cam of visibleCameras) {
        if (liveCamId === cam.id && videoRef.current) {
          await scanLiveFrame(cam);
          continue;
        }
        const sourceUrl = cam.streamUrl?.trim() || cam.referencePhotos[0]?.url;
        if (!sourceUrl) continue;

        setAnalyzingCamId(cam.id);
        try {
          const dataUrl = await toDataUrlFromImageUrl(sourceUrl);
          const result = await analyzeCameraFrame(dataUrl, cam.label, cam.zoneName);
          onCameraAnalyzed(cam.id, result.status, dataUrl, result.summary);
        } catch (camErr) {
          // If remote streamUrl blocks CORS canvas read, fall back to reference photo if present
          if (cam.streamUrl && cam.referencePhotos[0]?.url) {
            const fallbackUrl = await toDataUrlFromImageUrl(cam.referencePhotos[0].url);
            const result = await analyzeCameraFrame(fallbackUrl, cam.label, cam.zoneName);
            onCameraAnalyzed(cam.id, result.status, fallbackUrl, result.summary);
          } else {
            throw camErr;
          }
        }
      }
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Smart AI Scan encountered an error.');
    } finally {
      setAnalyzingCamId(null);
      setIsScanningAll(false);
    }
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-4 flex flex-col justify-between min-h-0 flex-1">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 shrink-0">
        <div className="flex items-center gap-2">
          {isEmergency ? (
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#EF4444]" />
            </span>
          ) : (
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
          )}
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            CCTV AI Vision Analysis
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isScanningAll}
            onClick={() => void handleSmartScanAll()}
            title="Intelligently scan all hospital cameras with AI"
            className="bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white text-[10.5px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
          >
            {isScanningAll ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>{isScanningAll ? 'Scanning...' : 'Smart Scan All'}</span>
          </button>
          <span className="hidden sm:inline bg-[#F1F5F9] text-[#64748B] text-[10px] font-mono font-semibold px-2 py-0.5 rounded">
            {visibleCameras.length} FEEDS
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#64748B]">
            <LayoutGrid className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>

      {feedError && (
        <div className="text-[10.5px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-2 py-1 mb-1 shrink-0 truncate">
          {feedError}
        </div>
      )}

      {/* 2x2 CCTV Grid */}
      <div className="grid grid-cols-2 gap-2.5 flex-1 min-h-0 my-1">
        {visibleCameras.map((cam) => {
          const isAlert = cam.status !== 'clear';
          const photoUrl = cam.streamUrl?.trim() || cam.referencePhotos[0]?.url;
          const isScanning = analyzingCamId === cam.id;
          const isLive = liveCamId === cam.id;

          return (
            <div
              key={cam.id}
              className={`group relative bg-[#1E293B] rounded-xl overflow-hidden flex flex-col justify-between p-2 border ${
                isAlert
                  ? 'border-[#EF4444] ring-1 ring-[#EF4444]/40'
                  : isLive
                  ? 'border-[#0D9488] ring-1 ring-[#0D9488]/50'
                  : 'border-[#E2E8F0]/20'
              }`}
            >
              {isLive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                photoUrl && (
                  <img
                    src={photoUrl}
                    alt={cam.zoneName}
                    className="absolute inset-0 w-full h-full object-cover opacity-75"
                  />
                )
              )}
              {isAlert && (
                <div className="absolute inset-0 bg-[#EF4444]/30 mix-blend-multiply pointer-events-none" />
              )}

              {/* Top Overlay */}
              <div className="relative z-10 flex items-center justify-between gap-1">
                <span
                  className={`text-[10px] font-mono font-bold text-white px-1.5 py-0.5 rounded ${
                    isAlert ? 'bg-[#EF4444]' : 'bg-[#0F172A]/75'
                  }`}
                >
                  {cam.label}
                </span>

                {isScanning ? (
                  <span className="text-[10px] font-medium text-white bg-[#0D9488] px-1.5 py-0.5 rounded flex items-center gap-1">
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                    <span>Scanning</span>
                  </span>
                ) : isAlert ? (
                  <span className="text-[10px] font-semibold text-white bg-[#EF4444] px-1.5 py-0.5 rounded animate-pulse uppercase">
                    {cam.status === 'fire'
                      ? 'FIRE DETECTED'
                      : cam.status === 'smoke'
                      ? 'SMOKE ALERT'
                      : 'BLOCKED'}
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-[#ECFDF5] bg-[#065F46]/85 px-1.5 py-0.5 rounded flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                    <span>Clear</span>
                  </span>
                )}
              </div>

              {/* Action Controls: Live Cam + Scan Now + Auto-Scan / Test Frame */}
              <div
                className={`relative z-10 flex items-center justify-end gap-1 transition-opacity ${
                  isLive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                {isLive && (
                  <>
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={() => void scanLiveFrame(cam)}
                      className="bg-[#0D9488] hover:bg-[#0F766E] text-white text-[9.5px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <ScanEye className="w-2.5 h-2.5" />
                      <span>Scan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoScan((prev) => !prev)}
                      className={`text-[9.5px] font-semibold px-2 py-0.5 rounded-full cursor-pointer ${
                        autoScan
                          ? 'bg-[#10B981] text-white'
                          : 'bg-[#0F172A]/85 text-white hover:bg-[#0F172A]'
                      }`}
                    >
                      {autoScan ? 'Auto: ON' : 'Auto'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void toggleLiveCam(cam.id)}
                  className={`text-[9.5px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer ${
                    isLive
                      ? 'bg-[#EF4444] text-white hover:bg-[#DC2626]'
                      : 'bg-[#0F172A]/85 hover:bg-[#0D9488] text-white'
                  }`}
                >
                  {isLive ? (
                    <>
                      <VideoOff className="w-2.5 h-2.5" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Video className="w-2.5 h-2.5" />
                      <span>Live Cam</span>
                    </>
                  )}
                </button>

                {!isLive && (
                  <label
                    title="Test snapshot with Gemini Vision"
                    className="bg-[#0F172A]/85 hover:bg-[#0D9488] text-white text-[9.5px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-2.5 h-2.5" />
                    <span>Test</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={isScanning}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleTestFrameUpload(cam, file);
                      }}
                    />
                  </label>
                )}
              </div>

              {/* Bottom Overlay */}
              <div
                className={`relative z-10 flex items-baseline justify-between font-mono text-[10px] px-1.5 py-0.5 rounded ${
                  isAlert
                    ? 'bg-[#0F172A]/80 text-[#FEE2E2] font-semibold'
                    : 'bg-[#0F172A]/60 text-white/90'
                }`}
              >
                <span className="truncate">
                  {cam.zoneName}
                  {isAlert ? ' (Blocked)' : ''}
                </span>
                <span className="shrink-0 ml-1 opacity-80">
                  {isLive ? 'WEBCAM' : 'LIVE'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B] shrink-0">
        <div className="flex items-center gap-1.5 truncate">
          <Radio className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
          <span className="truncate">
            {liveCamId
              ? autoScan
                ? 'Live webcam auto-scanning every 4.5s via Gemini Vision'
                : 'Live webcam active — click Scan or Auto'
              : isEmergency
              ? 'Vision model re-scans every 2.5s via Edge NPU'
              : 'Hover any feed for Live Cam or Test snapshot'}
          </span>
        </div>
        <span className="font-mono text-[10px] text-[#94A3B8] shrink-0 ml-2">
          v4.2-clinical
        </span>
      </div>
    </div>
  );
};
