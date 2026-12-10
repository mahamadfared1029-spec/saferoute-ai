import React, { useState } from 'react';
import {
  BookOpen,
  ShieldCheck,
  AlertTriangle,
  Camera,
  Upload,
  X,
  ArrowRight,
  Wrench,
} from 'lucide-react';

interface DemoGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartDemoEmergency: () => void;
  onOpenSetup: () => void;
}

type GuideLang = 'en' | 'ar';

const GUIDE_COPY: Record<
  GuideLang,
  {
    badge: string;
    title: string;
    subtitle: string;
    steps: Array<{ title: string; body: string }>;
    tryEmergency: string;
    trySetup: string;
    closeBtn: string;
  }
> = {
  en: {
    badge: 'JUDGES WALKTHROUGH • 60 SEC',
    title: 'Welcome to SafeRoute AI — Quick Demo Guide',
    subtitle:
      'Follow these 4 steps to test real-time hospital emergency evacuation routing, multimodal vision, and PA voice dispatch.',
    steps: [
      {
        title: '1. Normal Standby (ALL CLEAR)',
        body: 'The console opens in safe monitoring mode: all 4 CCTV feeds show green Clear, no hazard blocks exist, and all verified exits are ready.',
      },
      {
        title: '2. Simulate Emergency & Smart Rerouting',
        body: 'Click "Simulate Emergency" in the top bar. Toggle between Standard Route and Stretcher / Wheelchair Safe, click any room on the map to reroute, and listen to the PA Voice Dispatch.',
      },
      {
        title: '3. Multi-Hospital & Smart CCTV Vision',
        body: 'Switch between Al-Amal General Hospital and Baghdad Medical Wing in the top header, run "Smart Scan All", "Live Cam", or "Test" frame upload, and ask the AI Guidance Engine.',
      },
      {
        title: '4. Any Hospital Floor Plan (Hospital Setup)',
        body: 'Open "Hospital Setup", upload any hospital blueprint image, click "Analyze Floor Plan with AI" to auto-extract rooms, exits, and cameras, link camera photos, and activate it live.',
      },
    ],
    tryEmergency: 'Try Simulate Emergency',
    trySetup: 'Try Hospital Setup',
    closeBtn: 'Start Exploring',
  },
  ar: {
    badge: 'دليل لجنة التحكيم • 60 ثانية',
    title: 'مرحباً بكم في SafeRoute AI — دليل التجربة السريع',
    subtitle:
      'اتبع هذه الخطوات الأربع لتجربة توجيه الإخلاء الذكي للمستشفيات، وتحليل الرؤية، والنداء الصوتي الفوري.',
    steps: [
      {
        title: '1. وضع المراقبة الآمنة (ALL CLEAR)',
        body: 'يبدأ النظام في الحالة الطبيعية الآمنة: جميع كاميرات المراقبة الأربع خضراء (Clear)، ولا توجد مناطق خطر أو مسارات إخلاء نشطة.',
      },
      {
        title: '2. محاكاة الطوارئ وإعادة التوجيه الذكي',
        body: 'اضغط على "Simulate Emergency" في الشريط العلوي، بدّل بين المسار العادي ومناسب للسرير/الكرسي (Stretcher Safe)، اضغط على أي غرفة لتغيير نقطة الانطلاق، واستمع للنداء الصوتي (PA).',
      },
      {
        title: '3. تعدد المستشفيات وفحص الكاميرات بالذكاء',
        body: 'بدّل بين مستشفى الأمل وجناح بغداد الطبي من القائمة العلوية، وجرّب "Smart Scan All" أو "Live Cam" أو "Test" على الكاميرات واسأل محرك التوجيه الذكي.',
      },
      {
        title: '4. دعم أي مخطط مستشفى (Hospital Setup)',
        body: 'افتح تبويب "Hospital Setup" وارفع أي صورة مخطط مستشفى، ثم اضغط "Analyze Floor Plan with AI" لاستخراج الغرف والمخارج والكاميرات تلقائياً وتفعيل المخطط.',
      },
    ],
    tryEmergency: 'جرّب محاكاة الطوارئ',
    trySetup: 'جرّب إعداد مخطط جديد',
    closeBtn: 'ابدأ الاستكشاف',
  },
};

export const DemoGuideModal: React.FC<DemoGuideModalProps> = ({
  isOpen,
  onClose,
  onStartDemoEmergency,
  onOpenSetup,
}) => {
  const [lang, setLang] = useState<GuideLang>('ar');

  if (!isOpen) return null;

  const copy = GUIDE_COPY[lang];
  const stepIcons = [ShieldCheck, AlertTriangle, Camera, Upload];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/35 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#F1F5F9] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="inline-block text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-[#F0FDFA] text-[#0D9488] border border-[#CCFBF1] mb-1">
                {copy.badge}
              </span>
              <h2 className="text-[16px] sm:text-[18px] font-bold text-[#0F172A] leading-snug">
                {copy.title}
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-0.5 leading-relaxed">
                {copy.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* EN | العربية Language Toggle */}
            <div className="flex items-center p-0.5 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#0D9488] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('ar')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  lang === 'ar'
                    ? 'bg-[#0D9488] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                العربية
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Concise Walkthrough Cards */}
        <div className="p-5 overflow-y-auto clinical-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
          {copy.steps.map((step, idx) => {
            const Icon = stepIcons[idx];
            const isAlertStep = idx === 1;
            return (
              <div
                key={step.title}
                className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col gap-1.5"
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isAlertStep
                        ? 'bg-[#FEF2F2] text-[#EF4444]'
                        : 'bg-[#0D9488]/10 text-[#0D9488]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-[13px] font-semibold text-[#0F172A]">
                    {step.title}
                  </h3>
                </div>
                <p className="text-[12px] text-[#475569] leading-relaxed">
                  {step.body}
                </p>
              </div>
            );
          })}
        </div>

        {/* Action Footer */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onStartDemoEmergency}
              className="px-3.5 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-white text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{copy.tryEmergency}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSetup}
              className="px-3.5 py-2 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0D9488] text-[#0F172A] text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>{copy.trySetup}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>{copy.closeBtn}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
