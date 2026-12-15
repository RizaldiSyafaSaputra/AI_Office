'use client';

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
  rooftopAccentColor: string;
  rooftopAccentIntensity: number;
}

const LIGHTING_PRESETS: Record<LightingPreset, LightingConfig> = {
  night: {
    bg: '#11141b',
    fogNear: 40,
    fogFar: 92,
    ambientIntensity: 0.82,
    hemiSky: '#fef3c7',
    hemiGround: '#1e293b',
    hemiIntensity: 0.66,
    sunPos: [14, 28, 16],
    sunColor: '#fff7ed',
    sunIntensity: 1.25,
    rooftopAccentColor: '#fde68a',
    rooftopAccentIntensity: 1.35,
  },
  sunset: {
    bg: '#1c1524',
    fogNear: 38,
    fogFar: 88,
    ambientIntensity: 0.8,
    hemiSky: '#fed7aa',
    hemiGround: '#334155',
    hemiIntensity: 0.72,
    sunPos: [-18, 16, 18],
    sunColor: '#fb923c',
    sunIntensity: 1.4,
    rooftopAccentColor: '#fdba74',
    rooftopAccentIntensity: 1.55,
  },
  day: {
    bg: '#1e2430',
    fogNear: 44,
    fogFar: 98,
    ambientIntensity: 0.96,
    hemiSky: '#ffffff',
    hemiGround: '#475569',
    hemiIntensity: 0.78,
    sunPos: [16, 30, 14],
    sunColor: '#fffbeb',
    sunIntensity: 1.38,
    rooftopAccentColor: '#fef08a',
    rooftopAccentIntensity: 0.95,
  },
};

export interface Office3DLightingProps {
  preset: LightingPreset;
  quality: RenderQualityMode;
  isStacked: boolean;
}

/**
 * Sistem pencahayaan 3D ringan (3 preset: Malam, Senja, Siang) + shadow adaptif hemat GPU laptop (Phase 6B-5).
 */
export function Office3DLighting({
  preset,
  quality,
  isStacked,
}: Office3DLightingProps) {
  const cfg = LIGHTING_PRESETS[preset];
  const shadowSize = quality === 'ultra' ? 2048 : 1024;

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.bg, cfg.fogNear, cfg.fogFar]} />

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
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />

      {/* Aksen cahaya lembut di Rooftop / Lantai aktif (hemat GPU, tanpa castShadow) */}
      <pointLight
        position={[0, isStacked ? 9.2 : 4.2, 0]}
        color={cfg.rooftopAccentColor}
        intensity={cfg.rooftopAccentIntensity}
        distance={26}
        decay={2}
      />
    </>
  );
}
