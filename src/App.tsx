import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Activity, Box, CheckCircle2, Code2, Download, Layers, Sparkles } from 'lucide-react';
import BenchmarksView from './components/BenchmarksView';
import { exportAssetAsGLB, exportAssetAsOBJ } from './pipeline/assetExporter';
import { buildAssetPipeline, type BuiltAssetBundle } from './pipeline/pipelineRunner';
import { PRESET_BLUEPRINTS } from './pipeline/presets';
import type { AssetBlueprint, PipelineStage } from './types/polygen';

type PreviewTab = 'benchmarks' | 'textures' | 'blueprint';

export default function App() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('benchmarks');
  const [prompt, setPrompt] = useState(PRESET_BLUEPRINTS[0].prompt);
  const [targetFaces, setTargetFaces] = useState(PRESET_BLUEPRINTS[0].recommendedFaces);
  const [blueprint, setBlueprint] = useState<AssetBlueprint>(PRESET_BLUEPRINTS[0]);
  const [bundle, setBundle] = useState<BuiltAssetBundle | null>(null);
  const bundleRef = useRef<BuiltAssetBundle | null>(null);

  const [healthStatus, setHealthStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [stage, setStage] = useState<PipelineStage>('completed');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const rebuildBundle = useCallback((bp: AssetBlueprint, faces: number, blueprintMs = 0) => {
    const next = buildAssetPipeline(bp, faces, {
      maxAnisotropy: 4,
      isSoftwareGl: false,
      blueprintTimeMs: blueprintMs,
    });
    const prev = bundleRef.current;
    bundleRef.current = next;
    setBundle(next);
    if (prev) prev.dispose();
    return next;
  }, []);

  useEffect(() => {
    rebuildBundle(PRESET_BLUEPRINTS[0], PRESET_BLUEPRINTS[0].recommendedFaces, 0);
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Unhealthy'))))
      .then(() => setHealthStatus('online'))
      .catch(() => setHealthStatus('offline'));

    return () => {
      bundleRef.current?.dispose();
    };
  }, [rebuildBundle]);

  const handleSelectPreset = (bp: AssetBlueprint) => {
    setErrorMessage(null);
    setBlueprint(bp);
    setPrompt(bp.prompt);
    setTargetFaces(bp.recommendedFaces);
    setStage('completed');
    rebuildBundle(bp, bp.recommendedFaces, 0);
  };

  const handleTargetFacesChange = (faces: number) => {
    setTargetFaces(faces);
    rebuildBundle(blueprint, faces, 0);
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || stage === 'blueprint') return;
    setErrorMessage(null);
    setStage('blueprint');
    const t0 = performance.now();

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });
      const payload = (await res.json()) as {
        blueprint?: AssetBlueprint;
        error?: string;
      };
      if (!res.ok || !payload.blueprint) {
        throw new Error(payload.error || 'Failed to synthesize 3D blueprint.');
      }
      const bpMs = Math.round(performance.now() - t0);
      const nextBp = payload.blueprint;
      const nextFaces = nextBp.recommendedFaces || targetFaces;
      setBlueprint(nextBp);
      setTargetFaces(nextFaces);
      rebuildBundle(nextBp, nextFaces, bpMs);
      setStage('completed');
    } catch (err) {
      setStage('failed');
      setErrorMessage(err instanceof Error ? err.message : 'Pipeline generation failed.');
    }
  };

  const handleExportGLB = async () => {
    if (!bundle || exporting) return;
    setExporting(true);
    try {
      await exportAssetAsGLB(bundle.optimizedGroup, blueprint.title);
    } finally {
      setExporting(false);
    }
  };

  const handleExportOBJ = () => {
    if (!bundle || exporting) return;
    exportAssetAsOBJ(bundle.optimizedGroup, blueprint.title);
  };

  return (
    <div className="min-h-screen bg-[#181818] text-[#E5E5E5] flex flex-col">
      <header className="h-14 px-5 border-b border-[#2A2A2A] bg-[#1F1F1F] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <Box className="w-5 h-5 text-[#E88D2A]" />
          <span className="font-display text-base font-bold tracking-tight">PolyGen</span>
          <span className="text-[11px] px-2 py-0.5 rounded bg-[#2B2B2B] border border-[#383838] text-[#9B9B9B]">
            Week 1–2 Milestone Preview (API + Pipeline)
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded bg-[#242424] border border-[#323232]">
            <Activity
              className={`w-3.5 h-3.5 ${
                healthStatus === 'online'
                  ? 'text-emerald-400'
                  : healthStatus === 'offline'
                    ? 'text-red-400'
                    : 'text-amber-400'
              }`}
            />
            <span className="text-[#C8C8C8]">
              Backend API:{' '}
              {healthStatus === 'online'
                ? 'Online'
                : healthStatus === 'offline'
                  ? 'Offline'
                  : 'Checking...'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleExportGLB}
            disabled={!bundle || exporting}
            className="h-8 px-3 rounded bg-[#5680C2] hover:bg-[#6790D0] disabled:opacity-50 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export .GLB
          </button>
          <button
            type="button"
            onClick={handleExportOBJ}
            disabled={!bundle || exporting}
            className="h-8 px-3 rounded bg-[#2B2B2B] hover:bg-[#363636] border border-[#3E3E3E] disabled:opacity-50 text-xs font-medium text-[#E5E5E5] flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export .OBJ
          </button>
        </div>
      </header>

      <section className="border-b border-[#2A2A2A] bg-[#202227] px-5 py-4">
        <div className="max-w-6xl mx-auto space-y-4">
          <form onSubmit={handleGenerate} className="flex flex-col md:flex-row gap-3">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe a 3D asset to test Week 1 Gemini Blueprint + Week 2 QEM/PBR Pipeline..."
              className="flex-1 h-10 px-3.5 rounded bg-[#181818] border border-[#383838] text-sm text-[#E5E5E5] focus:outline-none focus:border-[#5680C2]"
            />
            <button
              type="submit"
              disabled={stage === 'blueprint'}
              className="h-10 px-4 rounded bg-[#E88D2A] hover:bg-[#F29B3D] disabled:opacity-60 text-xs font-semibold text-[#141414] flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {stage === 'blueprint' ? 'Generating Blueprint...' : 'Generate via /api/generate'}
            </button>
          </form>

          {errorMessage && (
            <div className="px-3.5 py-2 rounded bg-red-950/50 border border-red-800/60 text-xs text-red-300">
              {errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#9B9B9B] mr-1">Week 2 Presets:</span>
              {PRESET_BLUEPRINTS.map((preset) => {
                const active = blueprint.title === preset.title;
                return (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`px-2.5 py-1 rounded text-xs border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#5680C2]/20 border-[#5680C2] text-[#E5E5E5]'
                        : 'bg-[#262626] border-[#383838] text-[#A8A8A8] hover:text-[#E5E5E5]'
                    }`}
                  >
                    {preset.title}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center gap-3 text-xs text-[#C8C8C8]">
              <span>QEM Target Triangles:</span>
              <input
                type="range"
                min={3000}
                max={24000}
                step={500}
                value={targetFaces}
                onChange={(e) => handleTargetFacesChange(Number(e.target.value))}
                className="studio-slider w-36"
              />
              <span className="font-mono-tabular text-[#89B4FA] w-14 text-right">
                {targetFaces.toLocaleString()}
              </span>
            </label>
          </div>
        </div>
      </section>

      <nav className="px-5 border-b border-[#2A2A2A] bg-[#1B1B1B] flex items-center gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('benchmarks')}
          className={`h-10 text-xs font-medium flex items-center gap-1.5 border-b-2 cursor-pointer ${
            activeTab === 'benchmarks'
              ? 'border-[#E88D2A] text-white'
              : 'border-transparent text-[#9B9B9B] hover:text-[#E5E5E5]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          QEM Benchmarks & Topology
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('textures')}
          className={`h-10 text-xs font-medium flex items-center gap-1.5 border-b-2 cursor-pointer ${
            activeTab === 'textures'
              ? 'border-[#E88D2A] text-white'
              : 'border-transparent text-[#9B9B9B] hover:text-[#E5E5E5]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Synthesized PBR Maps ({bundle?.pbrPreviews.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('blueprint')}
          className={`h-10 text-xs font-medium flex items-center gap-1.5 border-b-2 cursor-pointer ${
            activeTab === 'blueprint'
              ? 'border-[#E88D2A] text-white'
              : 'border-transparent text-[#9B9B9B] hover:text-[#E5E5E5]'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          Blueprint JSON Schema Output
        </button>
      </nav>

      <main className="flex-1 min-h-0 bg-[#1D1F24]">
        {activeTab === 'benchmarks' && (
          <BenchmarksView blueprint={blueprint} metrics={bundle?.metrics ?? null} />
        )}

        {activeTab === 'textures' && (
          <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
            <div>
              <h1 className="font-display text-xl font-semibold text-[#E5E5E5]">
                Procedural PBR Texture Channels — {blueprint.title}
              </h1>
              <p className="text-xs text-[#9B9B9B] mt-1">
                Generated client-side by pbrTextureEngine.ts (Week 2). Full interactive 3D WebGL Viewport arrives in Week 3.
              </p>
            </div>
            <div className="space-y-6">
              {(bundle?.pbrPreviews ?? []).map((item) => (
                <div
                  key={item.partName}
                  className="bg-[#242424] border border-[#383838] rounded-md p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#E5E5E5]">{item.partName}</span>
                    <span className="text-[#9B9B9B] capitalize">
                      {item.pattern.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { label: 'Albedo', url: item.albedoUrl },
                      { label: 'Normal', url: item.normalUrl },
                      { label: 'Roughness', url: item.roughnessUrl },
                      { label: 'Metalness', url: item.metalnessUrl },
                    ].map((ch) => (
                      <div key={ch.label} className="space-y-1.5">
                        <img
                          src={ch.url}
                          alt={`${item.partName} ${ch.label}`}
                          className="w-full aspect-square object-cover rounded border border-[#323232]"
                        />
                        <div className="text-[11px] text-[#A8A8A8]">{ch.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'blueprint' && (
          <div className="max-w-6xl mx-auto px-6 py-8">
            <pre className="bg-[#181818] border border-[#323232] rounded-md p-4 text-xs font-mono-tabular text-[#C8D3E6] overflow-x-auto max-h-[65vh]">
              {JSON.stringify(blueprint, null, 2)}
            </pre>
          </div>
        )}
      </main>
    </div>
  );
}
