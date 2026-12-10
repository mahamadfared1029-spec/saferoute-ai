import React from 'react';
import { ShieldCheck, ChevronDown, User, AlertTriangle, RotateCcw, BookOpen } from 'lucide-react';
import { FloorPlan } from '../types/hospital';

export type ActiveTab = 'live' | 'setup';

interface TopBarProps {
  floorPlans: FloorPlan[];
  activeFloorPlanId: string;
  onSelectFloorPlan: (id: string) => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isEmergency: boolean;
  onToggleEmergency: () => void;
  onOpenGuide: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  floorPlans,
  activeFloorPlanId,
  onSelectFloorPlan,
  activeTab,
  onSelectTab,
  isEmergency,
  onToggleEmergency,
  onOpenGuide,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-[#E2E8F0] px-3 sm:px-6 py-2 lg:py-0 lg:h-14 flex flex-wrap items-center justify-between gap-2">
      {/* Left: Brand + Floor Plan Switcher */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 max-w-full">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#0D9488] flex items-center justify-center text-white shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="text-[15px] sm:text-[16px] font-bold tracking-tight text-[#0F172A]">
            SafeRoute AI
          </span>
        </div>

        <span className="text-[#CBD5E1] select-none hidden sm:inline">/</span>

        <div className="relative inline-flex items-center min-w-0 flex-1 sm:flex-initial">
          <select
            aria-label="Select Hospital Floor Plan"
            value={activeFloorPlanId}
            onChange={(e) => onSelectFloorPlan(e.target.value)}
            className="appearance-none bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-[12px] sm:text-[13px] font-medium pl-2.5 pr-7 py-1.5 rounded-full cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-colors truncate max-w-[180px] sm:max-w-[280px] lg:max-w-[320px]"
          >
            {floorPlans.map((fp) => (
              <option key={fp.id} value={fp.id}>
                {fp.hospitalName} — {fp.floorLabel}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#64748B] absolute right-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Center: Two Clean Tabs */}
      <nav
        aria-label="Primary Navigation"
        className="flex items-center p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl"
      >
        <button
          type="button"
          onClick={() => onSelectTab('live')}
          className={`px-4 py-1.5 rounded-lg text-[13px] transition-all whitespace-nowrap ${
            activeTab === 'live'
              ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A] font-medium'
          }`}
        >
          Live Command
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('setup')}
          className={`px-4 py-1.5 rounded-lg text-[13px] transition-all whitespace-nowrap ${
            activeTab === 'setup'
              ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A] font-medium'
          }`}
        >
          Hospital Setup
        </button>
      </nav>

      {/* Right: Status Pill + Simulate/Reset Button + Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        {isEmergency ? (
          <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[11px] font-semibold tracking-wider px-3 py-1.5 rounded-full flex items-center gap-2 uppercase">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#EF4444]" />
            </span>
            <span>EVACUATION ACTIVE</span>
          </div>
        ) : (
          <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[11px] font-semibold tracking-wider px-3 py-1.5 rounded-full flex items-center gap-2 uppercase">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            <span>ALL CLEAR</span>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleEmergency}
          className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
            isEmergency
              ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white shadow-sm'
              : 'bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A]'
          }`}
        >
          {isEmergency ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Normal</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Simulate Emergency</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          title="Open Judge Demo Guide"
          className="px-3 py-1.5 rounded-lg bg-[#F0FDFA] border border-[#CCFBF1] text-[#0D9488] hover:bg-[#CCFBF1]/60 text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Guide</span>
        </button>

        <div
          className="w-8 h-8 rounded-full bg-[#0D9488] text-white flex items-center justify-center ml-0.5 shrink-0"
          title="Incident Commander"
        >
          <User className="w-4 h-4" />
        </div>
      </div>
    </header>
  );
};
