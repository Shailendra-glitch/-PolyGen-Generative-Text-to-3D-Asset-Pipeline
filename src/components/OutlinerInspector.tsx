import { Box, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { MaterialOverride } from './Viewport3D';
import type { AssetBlueprint, PipelineMetrics } from '../types/polygen';

interface OutlinerInspectorProps {
  blueprint: AssetBlueprint;
  metrics: PipelineMetrics | null;
  selectedPartId: string | null;
  hiddenPartIds: string[];
  materialOverrides: Record<string, MaterialOverride>;
  onSelectPart: (id: string | null) => void;
  onToggleVisibility: (id: string) => void;
  onUpdateMaterial: (id: string, next: MaterialOverride) => void;
  onResetMaterial: (id: string) => void;
}

export default function OutlinerInspector({
  blueprint,
  metrics,
  selectedPartId,
  hiddenPartIds,
  materialOverrides,
  onSelectPart,
  onToggleVisibility,
  onUpdateMaterial,
  onResetMaterial,
}: OutlinerInspectorProps) {
  const selectedPart =
    blueprint.parts.find((p) => p.id === selectedPartId) ?? blueprint.parts[0] ?? null;

  const selectedOverride = selectedPart ? materialOverrides[selectedPart.id] : undefined;
  const activeRoughness =
    selectedOverride?.roughness ?? selectedPart?.material.roughness ?? 0.5;
  const activeMetalness =
    selectedOverride?.metalness ?? selectedPart?.material.metalness ?? 0.5;
  const activeClearcoat =
    selectedOverride?.clearcoat ?? selectedPart?.material.clearcoat ?? 0;
  const activeTint =
    selectedOverride?.tintColor ?? '#ffffff';

  return (
    <aside
      aria-label="Outliner and Material Properties"
      className="hidden lg:flex w-[300px] bg-[#242424] border-l border-[#161616] flex-col shrink-0 select-none overflow-hidden"
    >
      {/* Top Half: Scene Collection Outliner */}
      <div className="flex-1 min-h-0 flex flex-col border-b border-[#161616]">
        <div className="h-8 px-3 bg-[#2B2B2B] border-b border-[#1A1A1A] flex items-center justify-between text-[11px] font-semibold text-[#D4D4D4]">
          <span>Scene Collection</span>
          <span className="font-mono-tabular text-[#8E8E8E]">
            {blueprint.parts.length} meshes
          </span>
        </div>

        <div className="flex-1 overflow-y-auto py-1.5 px-1.5 space-y-0.5">
          {blueprint.parts.map((part) => {
            const isSelected = selectedPart?.id === part.id;
            const isHidden = hiddenPartIds.includes(part.id);
            const partMetric = metrics?.partBreakdown.find((m) => m.id === part.id);

            return (
              <div
                key={part.id}
                className={`group flex items-center justify-between gap-2 px-2 py-1.5 rounded text-xs transition-colors ${
                  isSelected
                    ? 'bg-[#364A6B] text-white'
                    : 'text-[#C8C8C8] hover:bg-[#2F2F2F]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPart(part.id)}
                  className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                >
                  <Box
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-[#E88D2A]' : 'text-[#7AA2E3]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{part.name}</span>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {partMetric && (
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        isSelected ? 'text-slate-200' : 'text-[#808080]'
                      }`}
                    >
                      {partMetric.optimizedFaces.toLocaleString()}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleVisibility(part.id)}
                    aria-label={
                      isHidden ? `Show ${part.name}` : `Hide ${part.name}`
                    }
                    title={isHidden ? 'Show in Viewport' : 'Hide in Viewport'}
                    className={`p-0.5 rounded transition-colors cursor-pointer ${
                      isHidden
                        ? 'text-[#666666] hover:text-[#CCCCCC]'
                        : 'text-[#B0B0B0] hover:text-white'
                    }`}
                  >
                    {isHidden ? (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Half: Principled BSDF Material Properties */}
      <div className="shrink-0 bg-[#242424] flex flex-col">
        <div className="h-8 px-3 bg-[#2B2B2B] border-b border-[#1A1A1A] flex items-center justify-between text-[11px] font-semibold text-[#D4D4D4]">
          <span>Principled BSDF Material</span>
          {selectedPart && selectedOverride && (
            <button
              type="button"
              onClick={() => onResetMaterial(selectedPart.id)}
              title="Reset Material Overrides"
              className="inline-flex items-center gap-1 text-[11px] font-normal text-[#89B4FA] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {selectedPart ? (
          <div className="p-3.5 space-y-3.5 text-xs">
            <div>
              <div className="text-[11px] text-[#9B9B9B] mb-0.5">Active Mesh</div>
              <div className="font-medium text-[#E5E5E5] truncate">
                {selectedPart.name}
              </div>
              <div className="text-[11px] text-[#808080] mt-0.5">
                {selectedPart.geometryType.replace('_', ' ')} ·{' '}
                {selectedPart.material.pattern.replace('_', ' ')}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="bsdf-tint" className="text-[#B8B8B8]">
                Surface Tint
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="bsdf-tint"
                  type="color"
                  value={activeTint}
                  onChange={(e) =>
                    onUpdateMaterial(selectedPart.id, {
                      ...selectedOverride,
                      tintColor: e.target.value,
                    })
                  }
                  className="w-7 h-6 bg-[#1A1A1A] border border-[#383838] rounded cursor-pointer"
                />
                <span className="font-mono-tabular text-[11px] text-[#9B9B9B] w-14">
                  {activeTint}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="bsdf-rough" className="text-[#B8B8B8]">
                  Roughness
                </label>
                <span className="font-mono-tabular text-[#E5E5E5]">
                  {activeRoughness.toFixed(2)}
                </span>
              </div>
              <input
                id="bsdf-rough"
                type="range"
                min={0.05}
                max={1.0}
                step={0.01}
                value={activeRoughness}
                onChange={(e) =>
                  onUpdateMaterial(selectedPart.id, {
                    ...selectedOverride,
                    roughness: Number(e.target.value),
                  })
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="bsdf-metal" className="text-[#B8B8B8]">
                  Metallic
                </label>
                <span className="font-mono-tabular text-[#E5E5E5]">
                  {activeMetalness.toFixed(2)}
                </span>
              </div>
              <input
                id="bsdf-metal"
                type="range"
                min={0.0}
                max={1.0}
                step={0.01}
                value={activeMetalness}
                onChange={(e) =>
                  onUpdateMaterial(selectedPart.id, {
                    ...selectedOverride,
                    metalness: Number(e.target.value),
                  })
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="bsdf-coat" className="text-[#B8B8B8]">
                  Clearcoat
                </label>
                <span className="font-mono-tabular text-[#E5E5E5]">
                  {activeClearcoat.toFixed(2)}
                </span>
              </div>
              <input
                id="bsdf-coat"
                type="range"
                min={0.0}
                max={1.0}
                step={0.01}
                value={activeClearcoat}
                onChange={(e) =>
                  onUpdateMaterial(selectedPart.id, {
                    ...selectedOverride,
                    clearcoat: Number(e.target.value),
                  })
                }
                className="w-full studio-slider"
              />
            </div>
          </div>
        ) : (
          <div className="p-4 text-xs text-[#808080]">
            Select any mesh in the viewport or Scene Collection to inspect its Principled BSDF properties.
          </div>
        )}
      </div>
    </aside>
  );
}
