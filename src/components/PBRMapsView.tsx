import { Download } from 'lucide-react';
import { downloadDataUrl, sanitizeSlug } from '../pipeline/assetExporter';
import type { PBRMapPreview } from '../types/polygen';

interface PBRMapsViewProps {
  title: string;
  previews: PBRMapPreview[];
}

const PATTERN_LABELS: Record<string, string> = {
  forged_metal: 'Forged Metal',
  rusted_iron: 'Rusted Iron',
  carved_stone: 'Carved Stone',
  brushed_brass: 'Brushed Brass',
  polished_wood: 'Polished Wood',
  obsidian_crystal: 'Faceted Crystal',
  carbon_weave: 'Carbon Weave',
  ceramic_glaze: 'Ceramic Glaze',
};

export default function PBRMapsView({ title, previews }: PBRMapsViewProps) {
  if (previews.length === 0) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-sm text-[#9B9B9B]">
        Generate or load a 3D asset to inspect its synthesized PBR texture channels.
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-6 py-8 bg-[#1D1F24]">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8 border-b border-[#323232] pb-6">
          <h1 className="font-display text-2xl font-semibold text-[#E5E5E5] tracking-tight">
            UV & PBR Texture Atlas Inspector
          </h1>
          <p className="mt-1.5 text-sm text-[#9B9B9B] max-w-2xl">
            Procedural shader channels for <span className="text-[#E5E5E5]">{title}</span> — sRGB Albedo, Sobel Tangent-Space Normal, Roughness, and Metalness maps.
          </p>
        </div>

        <div className="space-y-10">
          {previews.map((item) => (
            <section key={item.partName} className="border-b border-[#2E2E2E] pb-8 last:border-b-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h2 className="font-display text-base font-semibold text-[#E5E5E5]">
                  {item.partName}
                </h2>
                <div className="flex items-center gap-2 text-xs text-[#9B9B9B]">
                  <span>{PATTERN_LABELS[item.pattern] ?? item.pattern}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">256×256 UV Atlas</span>
                  <span aria-hidden="true">·</span>
                  <span>Tangent Normal + Roughness + Metalness</span>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(
                  [
                    ['Albedo (sRGB)', item.albedoUrl, 'albedo'],
                    ['Normal (Tangent)', item.normalUrl, 'normal'],
                    ['Roughness (Linear)', item.roughnessUrl, 'roughness'],
                    ['Metalness (Linear)', item.metalnessUrl, 'metalness'],
                  ] as const
                ).map(([label, url, suffix]) => (
                  <div
                    key={suffix}
                    className="bg-[#242424] border border-[#383838] rounded-md p-3"
                  >
                    <div className="aspect-square w-full overflow-hidden rounded bg-[#181818] mb-2.5">
                      <img
                        src={url}
                        alt={`${item.partName} ${label}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#D4D4D4] truncate">
                        {label}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadDataUrl(
                            url,
                            `${sanitizeSlug(item.partName)}-${suffix}.png`
                          )
                        }
                        title={`Download ${label} PNG`}
                        aria-label={`Download ${item.partName} ${label}`}
                        className="p-1 text-[#9B9B9B] hover:text-[#89B4FA] transition-colors cursor-pointer shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
