# three.js showcase

A realistic **horror environment animation** showcase in Three.js.
Not a game — no objectives, no dialog. A cinematic scene that stays alive
while we push how far realtime rendering goes on a phone, Blender-replacement style.

## The scene

Abandoned house at night in the rain: flickering porch lamp with a volumetric
light cone, TV-static glow in one window, warm light in another, curtains
swaying, a rocking chair rocking by itself, graveyard, iron fence, dead trees,
wet reflective ground and puddles, breathing fog, lightning double-strikes,
firefly motes, moonlight with soft shadows.

## Rendering stack

- PBR materials with procedural canvas textures (wood grain, damp walls, mud, stone)
- PMREM environment lighting (`RoomEnvironment`), ACES tone mapping
- PCF soft shadows (moon + porch lamp)
- Post: Unreal bloom, vignette, film grain, chromatic aberration
- Instanced iron fence, points rain (up to 9,000 drops)

## Push your phone

Quality presets **LOW / MED / HIGH / ULTRA** change pixel ratio, shadow map
size, bloom, and rain count. **AUTO** scales quality to hold frame rate.
The HUD shows FPS, frame-time graph, draw calls, and triangles live.

Camera: auto cinematic **TOUR**, or shot buttons (WIDE / PORCH / GRAVE / LOW).
Drag to orbit, pinch or scroll to zoom — the tour resumes after a few seconds.

## Run it

```bash
npm install
npm run dev        # then open the Network URL on your phone (same Wi-Fi)
npm run build      # production build into dist/
npm run preview    # serve the build, also phone-reachable
```

## vs Blender

Realtime can't path-trace like Cycles — no true global illumination, no
caustics, reflections are environment-map approximations. What it wins:
60 fps interaction, live camera, and it runs in a phone browser. The trick
is faking the expensive parts: emissive + bloom for glow, additive cones for
volumetrics, low-roughness PBR + env map for wet ground.
