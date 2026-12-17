'use client';

import { Environment, Lightformer } from '@react-three/drei';

export type LightingPreset = 'night' | 'sunset' | 'day';
export type RenderQualityMode = 'balanced' | 'ultra';

interface LightingConfig {
  bg: string;
  fogNear: number;
  fogFar: number;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  interiorWarmColor: string;
  interiorWarmIntensity: number;
}

const LIGHTING_PRESETS: Record<LightingPreset, LightingConfig> = {
  night: {
    bg: '#0c1218',
    fogNear: 48,
    fogFar: 110,
    ambientIntensity: 0.72,
    hemiSky: '#fde68a',
    hemiGround: '#1e293b',
    hemiIntensity: 0.58,
    sunPos: [18, 30, 18],
    sunColor: '#fff7ed',
    sunIntensity: 1.15,
    interiorWarmColor: '#fde68a',
    interiorWarmIntensity: 1.55,
  },
  sunset: {
    bg: '#181320',
    fogNear: 46,
    fogFar: 105,
    ambientIntensity: 0.76,
    hemiSky: '#fed7aa',
    hemiGround: '#334155',
    hemiIntensity: 0.68,
    sunPos: [-20, 20, 20],
    sunColor: '#fb923c',
    sunIntensity: 1.32,
    interiorWarmColor: '#fdba74',
    interiorWarmIntensity: 1.65,
  },
  day: {
    bg: '#1a2430',
    fogNear: 52,
    fogFar: 115,
    ambientIntensity: 0.92,
    hemiSky: '#ffffff',
    hemiGround: '#475569',
    hemiIntensity: 0.75,
    sunPos: [18, 34, 16],
    sunColor: '#fffbeb',
    sunIntensity: 1.35,
    interiorWarmColor: '#fef08a',
    interiorWarmIntensity: 1.0,
  },
};

export interface Office3DLightingProps {
  preset: LightingPreset;
  quality: RenderQualityMode;
  isStacked?: boolean;
}

/**
 * Pencahayaan Studio & Campus 1-Lantai dengan refleksi offline Lightformer (0 network fetch),
 * aksen lampu ruangan hangat, dan shadow adaptif hemat GPU (Phase 9A).
 */
export function Office3DLighting({ preset, quality }: Office3DLightingProps) {
  const cfg = LIGHTING_PRESETS[preset];
  const shadowSize = quality === 'ultra' ? 2048 : 1024;

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.bg, cfg.fogNear, cfg.fogFar]} />

      {/* Studio reflection map offline (tanpa fetch HDR eksternal) */}
      <Environment resolution={128}>
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#fff7ed"
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[26, 16, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#fde68a"
          position={[-18, 7, 10]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[14, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.85}
          color="#93c5fd"
          position={[18, 7, -8]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[14, 6, 1]}
        />
      </Environment>

      <ambientLight intensity={cfg.ambientIntensity} />
      <hemisphereLight
        args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]}
      />

      <directionalLight
        position={cfg.sunPos}
        color={cfg.sunColor}
        intensity={cfg.sunIntensity}
        castShadow
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-bias={-0.0004}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />

      {/* Aksen cahaya hangat per zona ruangan Campus (tanpa castShadow demi 60 FPS) */}
      <pointLight
        position={[-12.5, 3.8, 6.5]}
        color={cfg.interiorWarmColor}
        intensity={cfg.interiorWarmIntensity}
        distance={16}
        decay={2}
      />
      <pointLight
        position={[-1.5, 4.2, 3.2]}
        color={cfg.interiorWarmColor}
        intensity={cfg.interiorWarmIntensity * 1.1}
        distance={18}
        decay={2}
      />
      <pointLight
        position={[10, 4.2, 4]}
        color={cfg.interiorWarmColor}
        intensity={cfg.interiorWarmIntensity}
        distance={18}
        decay={2}
      />
      <pointLight
        position={[-7.5, 3.8, -6.8]}
        color={cfg.interiorWarmColor}
        intensity={cfg.interiorWarmIntensity * 0.9}
        distance={16}
        decay={2}
      />
      {/* Aksen biru dingin ruang Security & Server */}
      <pointLight
        position={[9.5, 3.4, -7.2]}
        color="#38bdf8"
        intensity={1.15}
        distance={15}
        decay={2}
      />
    </>
  );
}
