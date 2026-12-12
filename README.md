# PolyGen: Generative Text-to-3D PBR Asset Studio

PolyGen turns a text prompt (and optional reference image) into a multi-part, PBR-textured, polygon-optimized 3D asset right in the browser, with instant `.glb` and `.obj` export for Unity, Unreal Engine, or Blender.

> Built as part of the Generative AI internship at Infotact Solutions.

## Status

**Week 4 completed** — Full PolyGen Generative Text-to-3D PBR Asset Studio is live, integrating AI blueprint synthesis, procedural geometry, QEM decimation, PBR texture baking, interactive WebGL inspection, texture atlas viewer, topology benchmarks, and asset library persistence.

## How It Works

```text
Text / Image Prompt -> Gemini Blueprint JSON -> Procedural Mesh Gen -> QEM Decimation & UVs -> PBR Texture Bake -> WebGL Viewport & .GLB/.OBJ Export
```

1. **AI Blueprint Synthesis (`server.ts`)**: Express + `@google/genai` converts prompts and optional reference images into a structured multi-part 3D blueprint (`BLUEPRINT_SCHEMA`).
2. **Procedural Mesh Generation (`src/pipeline/meshGenerator.ts`)**: Constructs high-poly geometry across 8 procedural types (`extrude_profile`, `lathe_profile`, `tube_curve`, `cylinder_taper`, `faceted_gem`, `gear_ring`, `beveled_box`, `torus`).
3. **QEM Mesh Decimation (`src/pipeline/qemDecimator.ts`)**: Runs Garland–Heckbert Quadric Error Metrics edge-collapse decimation (`MinHeap`) with triplanar UV & tangent generation.
4. **Procedural PBR Synthesis (`src/pipeline/pbrTextureEngine.ts`)**: Generates Albedo, Sobel tangent-space Normal, Roughness, and Metalness maps across 8 material patterns.
5. **Interactive 3D Studio (`src/components/*`)**: Three.js WebGL viewport with OrbitControls, HDRI lighting presets, 5 shading modes (`pbr`, `clay`, `wireframe`, `normals`, `uv_checker`), exploded view, scene outliner, and live material overrides.
6. **Export (`src/pipeline/assetExporter.ts`)**: Exports optimized or raw assemblies as binary `.glb` or `.obj`.

## Tech Stack

| Area | Tools |
|---|---|
| Frontend & 3D Engine | React 19, TypeScript, Three.js, Tailwind CSS v4, Lucide React |
| Mesh & PBR Pipeline | Custom TypeScript QEM Decimator, Procedural Noise & Sobel Normal Engine |
| Backend & AI | Node.js, Express, `@google/genai` (Gemini API) |
| Build & Tooling | Vite, `tsx`, `bun` / `npm` |

## Project Structure

```text
.
├── server.ts                          # Express + Vite middleware & /api/generate endpoint
├── src/
│   ├── App.tsx                        # Main Blender-style studio workspace & state orchestration
│   ├── main.tsx                       # React root mount
│   ├── types/polygen.ts               # Blueprint, geometry, PBR & telemetry types
│   ├── pipeline/
│   │   ├── meshGenerator.ts           # 8 procedural 3D geometry builders
│   │   ├── qemDecimator.ts            # Garland-Heckbert QEM & triplanar UV unwrap
│   │   ├── pbrTextureEngine.ts        # Procedural 4-channel PBR map generator
│   │   ├── pipelineRunner.ts          # End-to-end bundle assembly & metrics
│   │   ├── presets.ts                 # Multi-part reference asset blueprints
│   │   └── assetExporter.ts           # .GLB & .OBJ exporters
│   └── components/
│       ├── TopBar.tsx                 # Workspace tabs & quick GLB export
│       ├── Viewport3D.tsx             # Interactive WebGL 3D viewport & shading modes
│       ├── BlenderViewportHeader.tsx  # Tool rail, camera & HDRI presets
│       ├── BottomDock.tsx             # Prompt, reference image & QEM controls
│       ├── OutlinerInspector.tsx      # Scene hierarchy & live PBR material overrides
│       ├── PBRMapsView.tsx            # UV & PBR texture atlas inspector + PNG downloads
│       ├── BenchmarksView.tsx         # Polygon reduction & stage latency metrics
│       └── LibraryView.tsx            # Preset & localStorage saved asset browser
└── package.json
```

## Development Roadmap

| Week | Milestone | Status |
|---|---|---|
| **Week 1** | Project setup, TypeScript domain schemas & Express Gemini `/api/generate` backend | Done |
| **Week 2** | Procedural geometry engine, QEM decimation, PBR texture baking, presets & exporters | Done |
| **Week 3** | Interactive WebGL 3D viewport, Blender-style toolbars, bottom dock & outliner inspector | Done |
| **Week 4** | PBR Texture Atlas view, Asset Library browser & full Studio App integration | Done |

## Studio Workspace & Shortcuts

- **Layout**: Interactive 3D WebGL viewport with 5 shading modes (`pbr`, `clay`, `wireframe`, `normals`, `uv_checker`), 4 HDRI presets (`studio`, `sunset`, `warehouse`, `noir`), camera presets, exploded-view slider, and live per-part PBR material overrides.
- **UV & PBR Maps**: Per-part Albedo, Tangent-Space Normal, Roughness, and Metalness previews with individual PNG downloads.
- **Topology & Stats**: Raw vs. QEM-optimized triangle/vertex counts, polygon reduction %, estimated `.glb` size, and per-stage latency breakdown.
- **Asset Browser**: Instant switching across 4 curated multi-part presets and `localStorage`-persisted generated assets.
- **Keyboard Shortcuts**: Press `H` to toggle the Bottom Dock, and `N` to toggle the Outliner & Material Inspector.

## Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/Shailendra-glitch/-PolyGen-Generative-Text-to-3D-Asset-Pipeline.git
cd -PolyGen-Generative-Text-to-3D-Asset-Pipeline

# 2. Install dependencies
bun install
# Or with npm:
npm install --legacy-peer-deps

# 3. Configure environment variables
cp .env.example .env
# Set GEMINI_API_KEY="YOUR_GEMINI_API_KEY" inside .env

# 4. Run the full-stack dev server (http://localhost:3000)
npm run dev
```

## Author

**Shailendra Prajapati**  
Generative AI Intern, Infotact Solutions
