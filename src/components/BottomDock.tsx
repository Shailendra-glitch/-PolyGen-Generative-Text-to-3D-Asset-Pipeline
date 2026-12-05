import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ChevronDown, ChevronUp, Download, ImagePlus, X } from 'lucide-react';
import type { PipelineMetrics, PipelineStage } from '../types/polygen';

type DockTab = 'generate' | 'mesh' | 'export';

interface BottomDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  prompt: string;
  onPromptChange: (val: string) => void;
  referenceImage: { mimeType: string; data: string; name: string } | null;
  onReferenceImageChange: (
    img: { mimeType: string; data: string; name: string } | null
  ) => void;
  onGenerate: () => void;
  stage: PipelineStage;
  stageMessage: string;
  errorMessage: string | null;
  targetFaces: number;
  onTargetFacesChange: (faces: number) => void;
  explodeAmount: number;
  onExplodeChange: (val: number) => void;
  metrics: PipelineMetrics | null;
  onExportGLB: () => void;
  onExportOBJ: () => void;
  exporting: boolean;
}

const STAGE_PROGRESS: Record<PipelineStage, number> = {
  idle: 0,
  blueprint: 28,
  mesh_gen: 55,
  qem_opt: 78,
  pbr_synth: 92,
  completed: 100,
  failed: 0,
};

export default function BottomDock({
  collapsed,
  onToggleCollapse,
  prompt,
  onPromptChange,
  referenceImage,
  onReferenceImageChange,
  onGenerate,
  stage,
  stageMessage,
  errorMessage,
  targetFaces,
  onTargetFacesChange,
  explodeAmount,
  onExplodeChange,
  metrics,
  onExportGLB,
  onExportOBJ,
  exporting,
}: BottomDockProps) {
  const [dockTab, setDockTab] = useState<DockTab>('generate');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isRunning =
    stage === 'blueprint' ||
    stage === 'mesh_gen' ||
    stage === 'qem_opt' ||
    stage === 'pbr_synth';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isRunning && prompt.trim().length >= 3) {
      onGenerate();
    }
  };

  const handleImagePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      if (commaIdx !== -1) {
        const base64 = result.slice(commaIdx + 1);
        onReferenceImageChange({
          mimeType: file.type || 'image/png',
          data: base64,
          name: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-[780px] pointer-events-none flex flex-col items-center">
      {/* Collapse / Expand Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="pointer-events-auto mb-1 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-[#C8C8C8] bg-[#242424] border border-[#383838] rounded-t hover:text-white hover:border-[#4A4A4A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Blender Dock Panel */}
      {!collapsed && (
        <div className="pointer-events-auto w-full bg-[#242424] border border-[#383838] rounded-lg shadow-2xl p-3.5">
          {/* Sub-tabs + Metrics */}
          <div className="flex items-center justify-between gap-4 border-b border-[#323232] pb-2.5 mb-2.5">
            <div className="flex items-center gap-1 bg-[#1A1A1A] border border-[#303030] p-0.5 rounded">
              {(
                [
                  ['generate', 'Prompt & AI'],
                  ['mesh', 'QEM & Explode'],
                  ['export', 'Export'],
                ] as Array<[DockTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDockTab(id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dockTab === id
                      ? 'bg-[#4772B3] text-white'
                      : 'text-[#9B9B9B] hover:text-[#E5E5E5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {metrics && !isRunning && !errorMessage && (
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#9B9B9B] font-mono-tabular whitespace-nowrap">
                <span>{metrics.optimizedFaces.toLocaleString()} tris</span>
                <span aria-hidden="true">·</span>
                <span>{metrics.polygonReductionPct}% QEM reduced</span>
                <span aria-hidden="true">·</span>
                <span>~{metrics.estimatedGlbKb} KB</span>
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="mb-2.5 px-3 py-2 rounded bg-[#3A1D1D] border border-[#7A3535] text-xs text-red-200">
              Error: {errorMessage}
            </div>
          )}

          {isRunning && (
            <div className="mb-2.5">
              <div className="flex items-center justify-between text-xs text-[#E5E5E5] mb-1">
                <span>{stageMessage}</span>
                <span className="font-mono-tabular text-[#89B4FA]">
                  {STAGE_PROGRESS[stage]}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#1A1A1A] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#5680C2] transition-all duration-300"
                  style={{ width: `${STAGE_PROGRESS[stage]}%` }}
                />
              </div>
            </div>
          )}

          {dockTab === 'generate' && (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="flex-1 flex items-center gap-2 bg-[#1A1A1A] border border-[#383838] focus-within:border-[#5680C2] rounded px-3 py-1.5">
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => onPromptChange(e.target.value)}
                  placeholder="Describe a 3D mesh prompt..."
                  disabled={isRunning}
                  aria-label="3D Asset Prompt"
                  className="w-full bg-transparent text-xs text-[#E5E5E5] placeholder:text-[#707070] focus:outline-none"
                />

                {referenceImage && (
                  <div className="flex items-center gap-1.5 px-2 py-0.5 bg-[#2D2D2D] border border-[#424242] rounded text-[11px] text-[#D8D8D8] shrink-0 max-w-[130px]">
                    <span className="truncate">{referenceImage.name}</span>
                    <button
                      type="button"
                      onClick={() => onReferenceImageChange(null)}
                      aria-label="Remove reference image"
                      className="text-[#9B9B9B] hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isRunning}
                  title="Attach reference image"
                  aria-label="Attach reference image"
                  className="p-1 text-[#9B9B9B] hover:text-white rounded transition-colors cursor-pointer shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="submit"
                disabled={isRunning || prompt.trim().length < 3}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#4772B3] hover:bg-[#5680C2] disabled:opacity-45 disabled:cursor-not-allowed rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isRunning ? 'Generating...' : 'Generate 3D'}
              </button>
            </form>
          )}

          {dockTab === 'mesh' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center py-0.5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#B8B8B8]">QEM Decimate Budget</span>
                  <span className="font-mono-tabular text-[#E5E5E5] font-medium">
                    {targetFaces.toLocaleString()} tris
                  </span>
                </div>
                <input
                  type="range"
                  min={1500}
                  max={25000}
                  step={500}
                  value={targetFaces}
                  onChange={(e) => onTargetFacesChange(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#B8B8B8]">Explode Sub-Parts</span>
                  <span className="font-mono-tabular text-[#E5E5E5] font-medium">
                    {Math.round(explodeAmount * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={explodeAmount}
                  onChange={(e) => onExplodeChange(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}

          {dockTab === 'export' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#9B9B9B] font-mono-tabular">
                {metrics
                  ? `glTF 2.0 / Wavefront · ${metrics.optimizedFaces.toLocaleString()} triangles · ~${metrics.estimatedGlbKb} KB`
                  : 'Generate or select an asset to export'}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onExportOBJ}
                  disabled={!metrics || exporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#E5E5E5] bg-[#323232] hover:bg-[#3F3F3F] border border-[#454545] disabled:opacity-45 rounded transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download .OBJ</span>
                </button>
                <button
                  type="button"
                  onClick={onExportGLB}
                  disabled={!metrics || exporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#4772B3] hover:bg-[#5680C2] disabled:opacity-45 rounded transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{exporting ? 'Packing GLB...' : 'Download .GLB'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
