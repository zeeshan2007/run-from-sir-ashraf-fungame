# Run from Sir Ashraf — External Asset Setup Guide

All primitive block/cylinder/plane character bodies have been removed.
Place your real external assets in the folders below (no code rewrite needed):

## 1. 3D Character Models (`assets/models/`)
Preferred format: `.glb` (15,000–30,000 triangles, 1K textures, humanoid rig).
Also supported: `.gltf` and `.fbx`.

Expected filenames (configurable in `characterAssets.js`):
- `assets/models/sir_ashraf.glb` (permanent chasing teacher)
- `assets/models/areena_don.glb`
- `assets/models/urwa_bhati.glb`
- `assets/models/ammar_casper.glb`
- `assets/models/zeeshan.glb`

Animation clip names detected automatically (embedded or external via `externalAnimations` in `characterAssets.js`):
- `idle`, `running`, `jumping`, `sliding`, `collision`, `catching`, `introduction`

## 2. Three.js r128 Loaders (`assets/loaders/`)
Because this project uses bundled local Three.js r128 (`assets/three.min.js`), place matching r128 loader files here for offline GLB/GLTF/FBX support:
- `assets/loaders/GLTFLoader.js` (for `.glb` / `.gltf`)
- `assets/loaders/SkeletonUtils.js` (for independent animation cloning across select/intro/gameplay)
- Optional: `assets/loaders/FBXLoader.js` (only if using `.fbx` models)

## 3. Jungle Adventure Title Font (`assets/fonts/`)
Place your font file at any of these paths:
- `assets/fonts/JungleAdventure.woff2` (recommended)
- `assets/fonts/JungleAdventure.ttf`
- `assets/fonts/JungleAdventure.otf`

If absent, the title automatically loads **Luckiest Guy** from Google Fonts as a clearly logged cartoon adventure fallback.

## 4. Optional Voice Recordings (`assets/audio/`)
Silent fallback is enabled when missing:
- `assets/audio/dialogue_urwa_bhati.mp3`
- `assets/audio/dialogue_ammar_casper.mp3`
- `assets/audio/dialogue_zeeshan.mp3`
- `assets/audio/dialogue_areena_don.mp3`
