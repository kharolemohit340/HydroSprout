import React from 'react';
import {
  Bell,
  Box,
  FileText,
  LayoutGrid,
  ShieldCheck,
  Sprout,
  X,
} from 'lucide-react';
import type { NavTab } from '../../types/hydro';

interface SidebarProps {
  activeTab: NavTab;
  alertCount: number;
  mobileOpen: boolean;
  onSelectTab: (tab: NavTab) => void;
  onCloseMobile: () => void;
}

const DASHBOARD_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'monitor', label: 'Live Monitor', icon: LayoutGrid },
  { id: 'alerts', label: 'Alerts & Warnings', icon: Bell },
  { id: 'safety', label: 'System Safety', icon: ShieldCheck },
  { id: 'docs', label: 'Reports & Docs', icon: FileText },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  alertCount,
  mobileOpen,
  onSelectTab,
  onCloseMobile,
}) => {
  const handleNav = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0C1F2D] text-[#E6F1F5] w-[240px] shrink-0 select-none">
      {/* Brand Lockup */}
      <div className="px-5 pt-6 pb-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#10B981] flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5 text-white" strokeWidth={2.2} />
          </div>
          <div>
            <div className="text-base font-bold leading-tight text-white">HydroSprout</div>
            <div className="text-[11px] text-[#8AA3B2] mt-0.5">ESP32-C6 · Group 09</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1 text-[#8AA3B2] hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="px-3 flex-1 overflow-y-auto">
        <div className="px-3 text-[10px] font-semibold tracking-wider text-[#668091] uppercase mt-2 mb-2">
          Dashboard
        </div>
        <div className="space-y-1">
          {DASHBOARD_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#108F67] text-white'
                    : 'text-[#B4C8D4] hover:bg-[#132E40] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{label}</span>
                </span>
                {id === 'alerts' && alertCount > 0 && (
                  <span
                    className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-[#1E3B4D] text-[#D7E6EE]'
                    }`}
                  >
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="px-3 text-[10px] font-semibold tracking-wider text-[#668091] uppercase mt-6 mb-2">
          Tools
        </div>
        <button
          type="button"
          onClick={() => handleNav('twin')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
            activeTab === 'twin'
              ? 'bg-[#108F67] text-white'
              : 'text-[#B4C8D4] hover:bg-[#132E40] hover:text-white'
          }`}
        >
          <Box className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">3D Hardware Twin</span>
        </button>
      </div>

      {/* Bottom Institutional Attribution Card */}
      <div className="p-4">
        <div className="rounded-xl bg-[#122A3B] border border-[#1E3A4D] p-3.5">
          <div className="text-xs font-semibold text-white">VIT Pune · DESH</div>
          <p className="text-[11px] text-[#8AA3B2] leading-relaxed mt-1">
            Smart Automatic Plant Watering System · Div AIDS-C · Group 09
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
