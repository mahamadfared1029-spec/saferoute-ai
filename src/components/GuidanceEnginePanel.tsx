import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  CornerUpRight,
  Megaphone,
  Sparkles,
  ArrowUp,
  ShieldCheck,
  Loader2,
  Volume2,
  VolumeX,
  Square,
} from 'lucide-react';
import { EvacuationRoute, FloorPlan, RouteMode } from '../types/hospital';
import { askGuidanceAgent, isGeminiConfigured } from '../services/geminiService';

interface GuidanceEnginePanelProps {
  floorPlan: FloorPlan;
  isEmergency: boolean;
  route: EvacuationRoute | null;
  routeMode: RouteMode;
}

export const GuidanceEnginePanel: React.FC<GuidanceEnginePanelProps> = ({
  floorPlan,
  isEmergency,
  route,
  routeMode,
}) => {
  const [query, setQuery] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  // PA Voice Dispatch state
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const lastSpokenKeyRef = useRef<string>('');

  const buildAnnouncementText = useCallback(() => {
    if (!route) return '';
    const bypassed = route.bypassedCameras[0];
    const bypassNote = bypassed
      ? `تنبيه: تم رصد عائق في ${bypassed.zoneName}، يرجى تجنب هذا الممر.`
      : '';
    return `تنبيه طوارئ. تم تفعيل خطة الإخلاء الآمن في ${floorPlan.hospitalName}، ${floorPlan.floorLabel}. التوجيه الرئيسي: التوجه من ${route.originRoom.shortLabel} إلى ${route.exit.shortLabel}. ${bypassNote} المسافة المقطوعة ${route.totalMeters} متراً، والوقت المقدر ${route.estimatedSeconds} ثانية. يرجى اتباع المسار الأخضر الآمن فوراً.`;
  }, [floorPlan.hospitalName, floorPlan.floorLabel, route]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakAnnouncement = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const text = buildAnnouncementText();
    if (!text) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);

    // Select a pure Arabic voice first to avoid mixed-language phonetics
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice =
      voices.find((v) => v.lang.toLowerCase() === 'ar-sa') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
      utterance.lang = arabicVoice.lang;
    } else {
      utterance.lang = 'ar-SA';
    }

    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [buildAnnouncementText]);

  // Auto-announce when emergency activates or route changes while active
  useEffect(() => {
    if (!isEmergency || !route) {
      lastSpokenKeyRef.current = '';
      stopSpeech();
      return;
    }

    const routeKey = `${floorPlan.id}:${route.originRoom.id}:${route.exit.id}:${route.edgeIds.join(',')}`;
    if (!isMuted && lastSpokenKeyRef.current !== routeKey) {
      lastSpokenKeyRef.current = routeKey;
      speakAnnouncement();
    }
  }, [isEmergency, route, floorPlan.id, isMuted, speakAnnouncement, stopSpeech]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const toggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) stopSpeech();
      return next;
    });
  };

  const runAgentQuery = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;

    if (!isGeminiConfigured()) {
      setAiReply(
        'Missing VITE_GEMINI_API_KEY in .env.local. Add your Gemini API key to enable live AI guidance Q&A.'
      );
      return;
    }

    setIsAsking(true);
    setAiReply(null);
    try {
      const answer = await askGuidanceAgent(
        trimmed,
        floorPlan,
        route,
        routeMode,
        isEmergency
      );
      setAiReply(answer);
    } catch (err) {
      setAiReply(
        err instanceof Error ? err.message : 'Unable to reach Gemini AI Guidance.'
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleQuickPrompt = (promptText: string) => {
    setQuery('');
    void runAgentQuery(promptText);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isAsking) return;
    const current = query;
    setQuery('');
    void runAgentQuery(current);
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-4 flex flex-col justify-between min-h-0 flex-[1.12]">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[#F1F5F9] shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#0D9488] text-white flex items-center justify-center">
            <Bot className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            SafeRoute AI Guidance Engine
          </h2>
        </div>
        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[#F1F5F9] text-[#64748B]">
          {isEmergency ? 'ACTIVE • GEMINI 3.8' : 'STANDBY'}
        </span>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto clinical-scroll py-2.5 flex flex-col gap-2.5 min-h-0">
        {isEmergency && route ? (
          <>
            {/* Primary Directive Banner */}
            <div className="bg-[#0D9488]/10 border border-[#0D9488]/20 rounded-xl p-3 flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#0D9488] text-white flex items-center justify-center shrink-0 mt-0.5">
                <CornerUpRight className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-bold text-[#0D9488] tracking-tight">
                  PRIMARY DIRECTIVE: {route.originRoom.shortLabel.toUpperCase()} →{' '}
                  {route.exit.shortLabel.toUpperCase()}
                </div>
                <div className="text-[11.5px] text-[#475569] mt-0.5 tabular-nums">
                  Estimated Transit: {route.estimatedSeconds} sec • {route.totalMeters}m •{' '}
                  {routeMode === 'stretcher'
                    ? 'Stretcher clearance confirmed'
                    : 'Standard walking path'}
                </div>
              </div>
            </div>

            {/* Structured Action Sequence */}
            <div className="flex flex-col gap-2">
              {route.steps.map((step, idx) => (
                <div key={step.id} className="flex items-start gap-2.5">
                  <span
                    className={`w-5 h-5 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                      step.type === 'bypass' ? 'bg-[#EF4444]' : 'bg-[#10B981]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <p className="text-[12.5px] leading-snug text-[#0F172A]">
                    {step.type === 'bypass' ? (
                      <span className="font-semibold text-[#DC2626]">{step.text}</span>
                    ) : (
                      step.text
                    )}
                  </p>
                </div>
              ))}
            </div>

            {/* PA Voice Dispatch Bar with Play / Replay / Mute */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone
                  className={`w-4 h-4 shrink-0 ${
                    isSpeaking ? 'text-[#0D9488] animate-pulse' : 'text-[#0D9488]'
                  }`}
                />
                <span className="text-[11.5px] text-[#475569] font-medium truncate">
                  {isMuted
                    ? 'PA Voice Dispatch muted'
                    : isSpeaking
                    ? `Speaking... (${floorPlan.floorLabel})`
                    : `PA Voice Ready • ${floorPlan.floorLabel}`}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isSpeaking && (
                  <div className="flex items-center gap-0.5 mr-1">
                    <span className="w-1 h-2.5 bg-[#0D9488] rounded-full animate-pulse" />
                    <span className="w-1 h-4 bg-[#0D9488] rounded-full animate-pulse" />
                    <span className="w-1 h-2 bg-[#0D9488] rounded-full animate-pulse" />
                  </div>
                )}

                {isSpeaking ? (
                  <button
                    type="button"
                    onClick={stopSpeech}
                    title="Stop PA Announcement"
                    className="px-2.5 py-1 rounded-md bg-[#EF4444] hover:bg-[#DC2626] text-[10.5px] font-semibold text-white flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>Stop PA</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => speakAnnouncement()}
                    disabled={isMuted}
                    title="Play PA Announcement"
                    className="px-2.5 py-1 rounded-md bg-white border border-[#E2E8F0] hover:border-[#0D9488] text-[10.5px] font-semibold text-[#0F172A] flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3 text-[#0D9488]" />
                    <span>Play PA</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleMute}
                  title={isMuted ? 'Unmute PA Voice' : 'Mute PA Voice'}
                  className={`p-1.5 rounded-md border text-[10.5px] cursor-pointer transition-colors ${
                    isMuted
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#EF4444]'
                      : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {isMuted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Normal Standby Banner */}
            <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3 flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#10B981] text-white flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-bold text-[#065F46] tracking-tight">
                  ALL SECTORS NORMAL • STANDBY MONITORING
                </div>
                <div className="text-[11.5px] text-[#047857] mt-0.5">
                  No active fire or smoke hazards detected on {floorPlan.floorLabel}.
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 text-[12.5px] text-[#475569] px-1">
              <div className="flex items-center justify-between py-1 border-b border-[#F1F5F9]">
                <span>Active Vision Nodes</span>
                <span className="font-semibold text-[#0F172A] tabular-nums">
                  {floorPlan.cameras.length} / {floorPlan.cameras.length} Clear
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[#F1F5F9]">
                <span>Open Evacuation Exits</span>
                <span className="font-semibold text-[#0F172A] tabular-nums">
                  {floorPlan.exits.filter((e) => e.status === 'open').length} Verified
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span>Selected Origin Sector</span>
                <span className="font-semibold text-[#0D9488]">
                  {route?.originRoom.shortLabel ?? 'Ready'}
                </span>
              </div>
            </div>
          </>
        )}

        {/* Gemini AI Reply Box */}
        {(isAsking || aiReply) && (
          <div className="text-[12px] text-[#0F172A] bg-[#F0FDFA] border border-[#CCFBF1] rounded-xl px-3 py-2 flex items-start gap-2">
            {isAsking ? (
              <>
                <Loader2 className="w-3.5 h-3.5 text-[#0D9488] animate-spin shrink-0 mt-0.5" />
                <span className="text-[#0D9488] font-medium">
                  SafeRoute AI is evaluating floor telemetry...
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{aiReply}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom Quick Chips & Input */}
      <div className="pt-2 border-t border-[#F1F5F9] flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(() => {
            const sampleRoom = floorPlan.rooms[1] ?? floorPlan.rooms[0];
            if (!sampleRoom) return null;
            const roomPrompt = `Safest route from ${sampleRoom.shortLabel}?`;
            return (
              <button
                type="button"
                disabled={isAsking}
                onClick={() => handleQuickPrompt(roomPrompt)}
                className="px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
              >
                {roomPrompt}
              </button>
            );
          })()}
          <button
            type="button"
            disabled={isAsking}
            onClick={() =>
              handleQuickPrompt('Verify stretcher clearance and exit accessibility.')
            }
            className="px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
          >
            Verify stretcher clearance
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 focus-within:border-[#0D9488] focus-within:ring-2 focus-within:ring-[#0D9488]/15 transition-all"
        >
          <Sparkles className="w-4 h-4 text-[#94A3B8] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Ask SafeRoute AI (e.g. safest route from ${(floorPlan.rooms[1] ?? floorPlan.rooms[0])?.shortLabel ?? 'ICU'}?)...`}
            className="w-full bg-transparent text-[#0F172A] text-[12.5px] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isAsking}
            title="Send Request"
            className="w-7 h-7 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
