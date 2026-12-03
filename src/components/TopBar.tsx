import { Download } from 'lucide-react';
import type { StudioTab } from '../types/polygen';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onExportGLB: () => void;
  exporting: boolean;
  hasAsset: boolean;
}

const NAV_ITEMS: Array<{ id: StudioTab; label: string }> = [
  { id: 'viewport', label: 'Layout' },
  { id: 'pbr_maps', label: 'UV & PBR Maps' },
  { id: 'benchmarks', label: 'Topology & Stats' },
  { id: 'library', label: 'Asset Browser' },
];

export default function TopBar({
  activeTab,
  onSelectTab,
  onExportGLB,
  exporting,
  hasAsset,
}: TopBarProps) {
  return (
    <header className="h-11 px-4 border-b border-[#141414] bg-[#181818] flex items-center justify-between gap-8 shrink-0 z-30 select-none">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('viewport')}
        className="font-display text-base font-bold tracking-tight text-[#E5E5E5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5680C2] rounded-sm"
      >
        PolyGen
      </button>

      {/* Zone 2: Blender Workspace Tabs */}
      <nav className="flex items-center gap-5 overflow-x-auto" aria-label="Workspace Tabs">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative h-11 px-1 flex items-center text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5680C2] ${
                active ? 'text-[#FFFFFF]' : 'text-[#9B9B9B] hover:text-[#E5E5E5]'
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#5680C2]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onExportGLB}
          disabled={!hasAsset || exporting}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#4772B3] hover:bg-[#5680C2] disabled:opacity-45 disabled:cursor-not-allowed rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5680C2]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{exporting ? 'Exporting...' : 'Export .GLB'}</span>
        </button>
      </div>
    </header>
  );
}
