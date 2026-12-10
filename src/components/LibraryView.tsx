import { Trash2 } from 'lucide-react';
import type { AssetBlueprint, SavedAssetEntry } from '../types/polygen';

interface LibraryViewProps {
  presets: AssetBlueprint[];
  savedAssets: SavedAssetEntry[];
  activeTitle: string | null;
  onLoadBlueprint: (blueprint: AssetBlueprint, targetFaces?: number) => void;
  onDeleteSaved: (id: string) => void;
}

export default function LibraryView({
  presets,
  savedAssets,
  activeTitle,
  onLoadBlueprint,
  onDeleteSaved,
}: LibraryViewProps) {
  return (
    <div className="h-full overflow-y-auto px-6 py-8 bg-[#1D1F24]">
      <div className="max-w-5xl mx-auto space-y-10">
        <div className="border-b border-[#323232] pb-6">
          <h1 className="font-display text-2xl font-semibold text-[#E5E5E5] tracking-tight">
            Asset Browser & Reference Presets
          </h1>
          <p className="mt-1.5 text-sm text-[#9B9B9B]">
            Load a curated multi-part 3D benchmark scene or reopen any model synthesized in this workspace.
          </p>
        </div>

        <section>
          <h2 className="font-display text-base font-semibold text-[#E5E5E5] mb-4">
            Generated Workspace Assets
          </h2>
          {savedAssets.length === 0 ? (
            <div className="border border-[#383838] rounded-md bg-[#242424] p-6 text-sm text-[#9B9B9B]">
              No custom assets generated yet. Use the Prompt & AI bar in the Layout workspace to synthesize a new 3D asset.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedAssets.map((entry) => {
                const isActive = activeTitle === entry.blueprint.title;
                return (
                  <div
                    key={entry.id}
                    className={`bg-[#242424] border rounded-md p-5 flex flex-col justify-between gap-4 ${
                      isActive ? 'border-[#E88D2A]' : 'border-[#383838]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-base font-semibold text-[#E5E5E5]">
                          {entry.blueprint.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onDeleteSaved(entry.id)}
                          aria-label={`Delete ${entry.blueprint.title}`}
                          className="p-1 text-[#808080] hover:text-red-400 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="mt-1 text-xs text-[#9B9B9B] font-mono-tabular flex items-center gap-2">
                        <span>{entry.blueprint.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.metrics.optimizedFaces.toLocaleString()} tris</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.metrics.partCount} parts</span>
                      </div>
                      <p className="mt-2.5 text-xs text-[#9B9B9B] line-clamp-2">
                        “{entry.blueprint.prompt}”
                      </p>
                    </div>

                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => onLoadBlueprint(entry.blueprint, entry.targetFaces)}
                        className="px-3.5 py-1.5 text-xs font-medium text-[#E5E5E5] bg-[#323232] hover:bg-[#4772B3] hover:text-white rounded transition-colors cursor-pointer"
                      >
                        Load into Layout
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-[#E5E5E5] mb-4">
            Curated Reference Presets
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {presets.map((preset) => {
              const isActive = activeTitle === preset.title;
              return (
                <div
                  key={preset.title}
                  className={`bg-[#242424] border rounded-md p-5 flex flex-col justify-between gap-4 ${
                    isActive ? 'border-[#E88D2A]' : 'border-[#383838]'
                  }`}
                >
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#E5E5E5]">
                      {preset.title}
                    </h3>
                    <div className="mt-1 text-xs text-[#9B9B9B] font-mono-tabular flex items-center gap-2">
                      <span>{preset.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{preset.parts.length} meshes</span>
                      <span aria-hidden="true">·</span>
                      <span>{preset.recommendedFaces.toLocaleString()} target tris</span>
                    </div>
                    <p className="mt-2.5 text-xs text-[#9B9B9B] leading-relaxed">
                      {preset.designNotes}
                    </p>
                  </div>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onLoadBlueprint(preset, preset.recommendedFaces)}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#E5E5E5] bg-[#323232] hover:bg-[#4772B3] hover:text-white rounded transition-colors cursor-pointer"
                    >
                      {isActive ? 'Active in Viewport' : 'Open in Layout'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
