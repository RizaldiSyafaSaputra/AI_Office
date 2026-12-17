'use client';

import type { AgentVisualState } from '@office/contracts';
import type * as THREE from 'three';

export interface SimsRigRefs {
  bodyGroupRef: React.RefObject<THREE.Group | null>;
  headGroupRef: React.RefObject<THREE.Group | null>;
  leftShoulderRef: React.RefObject<THREE.Group | null>;
  rightShoulderRef: React.RefObject<THREE.Group | null>;
  leftElbowRef: React.RefObject<THREE.Group | null>;
  rightElbowRef: React.RefObject<THREE.Group | null>;
  leftHipRef: React.RefObject<THREE.Group | null>;
  rightHipRef: React.RefObject<THREE.Group | null>;
  leftKneeRef: React.RefObject<THREE.Group | null>;
  rightKneeRef: React.RefObject<THREE.Group | null>;
  plumbobRef: React.RefObject<THREE.Mesh | null>;
}

export type SimsHairStyle =
  | 'sleek_bob'
  | 'ponytail'
  | 'wavy_long'
  | 'side_part'
  | 'short_fade'
  | 'spiky_casual';

export type SimsOutfitStyle = 'blazer' | 'hoodie' | 'sweater' | 'vest';

export type SimsAccessory =
  | 'glasses_tie'
  | 'headphones'
  | 'cap'
  | 'glasses'
  | 'beanie'
  | 'none';

export interface SimsAppearanceProfile {
  skinColor: string;
  hairColor: string;
  hairStyle: SimsHairStyle;
  outfitStyle: SimsOutfitStyle;
  pantsColor: string;
  shoeColor: string;
  accessory: SimsAccessory;
}

const SIMS_APPEARANCE_PRESETS: Record<string, SimsAppearanceProfile> = {
  manager: {
    skinColor: '#f3cfb3',
    hairColor: '#1f1612',
    hairStyle: 'sleek_bob',
    outfitStyle: 'blazer',
    pantsColor: '#1e293b',
    shoeColor: '#0f172a',
    accessory: 'glasses_tie',
  },
  researcher: {
    skinColor: '#ecc19c',
    hairColor: '#2c1e16',
    hairStyle: 'side_part',
    outfitStyle: 'sweater',
    pantsColor: '#334155',
    shoeColor: '#451a03',
    accessory: 'glasses',
  },
  frontend: {
    skinColor: '#f6d5b8',
    hairColor: '#4a2511',
    hairStyle: 'ponytail',
    outfitStyle: 'hoodie',
    pantsColor: '#1e293b',
    shoeColor: '#e2e8f0',
    accessory: 'headphones',
  },
  backend: {
    skinColor: '#d9a47e',
    hairColor: '#171717',
    hairStyle: 'short_fade',
    outfitStyle: 'hoodie',
    pantsColor: '#1f2937',
    shoeColor: '#09090b',
    accessory: 'cap',
  },
  npc_nadia: {
    skinColor: '#f5d2b6',
    hairColor: '#291c18',
    hairStyle: 'wavy_long',
    outfitStyle: 'sweater',
    pantsColor: '#1e293b',
    shoeColor: '#334155',
    accessory: 'glasses',
  },
  npc_dika: {
    skinColor: '#d7a17b',
    hairColor: '#18181b',
    hairStyle: 'spiky_casual',
    outfitStyle: 'hoodie',
    pantsColor: '#334155',
    shoeColor: '#18181b',
    accessory: 'cap',
  },
  npc_sari: {
    skinColor: '#e7b995',
    hairColor: '#3b2114',
    hairStyle: 'ponytail',
    outfitStyle: 'sweater',
    pantsColor: '#1f2937',
    shoeColor: '#f8fafc',
    accessory: 'beanie',
  },
  npc_reza: {
    skinColor: '#c98e67',
    hairColor: '#111827',
    hairStyle: 'short_fade',
    outfitStyle: 'vest',
    pantsColor: '#0f172a',
    shoeColor: '#09090b',
    accessory: 'cap',
  },
  npc_lina: {
    skinColor: '#f2ccb0',
    hairColor: '#432818',
    hairStyle: 'sleek_bob',
    outfitStyle: 'blazer',
    pantsColor: '#334155',
    shoeColor: '#1e293b',
    accessory: 'glasses',
  },
  npc_tomi: {
    skinColor: '#e3b28c',
    hairColor: '#1f2937',
    hairStyle: 'spiky_casual',
    outfitStyle: 'hoodie',
    pantsColor: '#1e293b',
    shoeColor: '#0f172a',
    accessory: 'none',
  },
  npc_kiki: {
    skinColor: '#f7d8be',
    hairColor: '#6b2c3e',
    hairStyle: 'wavy_long',
    outfitStyle: 'sweater',
    pantsColor: '#334155',
    shoeColor: '#f1f5f9',
    accessory: 'headphones',
  },
  npc_maya: {
    skinColor: '#ecc09e',
    hairColor: '#241712',
    hairStyle: 'sleek_bob',
    outfitStyle: 'blazer',
    pantsColor: '#1f2937',
    shoeColor: '#0f172a',
    accessory: 'glasses_tie',
  },
  npc_fajar: {
    skinColor: '#d49b72',
    hairColor: '#18181b',
    hairStyle: 'side_part',
    outfitStyle: 'sweater',
    pantsColor: '#44403c',
    shoeColor: '#292524',
    accessory: 'glasses',
  },
  npc_nisa: {
    skinColor: '#f4cfb3',
    hairColor: '#3e2314',
    hairStyle: 'ponytail',
    outfitStyle: 'hoodie',
    pantsColor: '#334155',
    shoeColor: '#e2e8f0',
    accessory: 'beanie',
  },
};

export function resolveSimsAppearance(agentId: string): SimsAppearanceProfile {
  return (
    SIMS_APPEARANCE_PRESETS[agentId] ?? {
      skinColor: '#ecc19c',
      hairColor: '#1f2937',
      hairStyle: 'side_part',
      outfitStyle: 'sweater',
      pantsColor: '#1e293b',
      shoeColor: '#0f172a',
      accessory: 'none',
    }
  );
}

export function resolvePlumbobColor(
  state: AgentVisualState,
  reactionMood: 'none' | 'happy' | 'nervous',
  isSelected: boolean,
  isCoreAgent: boolean,
): string {
  if (reactionMood === 'nervous' || state === 'ERROR_FIXING') return '#f43f5e';
  if (state === 'CELEBRATING' || reactionMood === 'happy') return '#facc15';
  if (state === 'WORKING') return '#22c55e';
  if (state === 'BRIEFING' || state === 'WALKING') return '#38bdf8';
  if (isSelected) return '#2dd4bf';
  return isCoreAgent ? '#4ade80' : '#94a3b8';
}

function HairStyleMesh({
  style,
  color,
}: {
  style: SimsHairStyle;
  color: string;
}) {
  switch (style) {
    case 'sleek_bob':
      return (
        <group>
          {/* Mahkota rambut halus */}
          <mesh position={[0, 0.255, -0.015]} scale={[1.04, 0.96, 1.06]} castShadow>
            <sphereGeometry args={[0.168, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color={color} roughness={0.68} />
          </mesh>
          {/* Sisi rambut bob melengkung ke pipi */}
          <mesh position={[-0.125, 0.175, -0.025]} scale={[0.42, 0.95, 0.72]} castShadow>
            <sphereGeometry args={[0.13, 14, 12]} />
            <meshStandardMaterial color={color} roughness={0.68} />
          </mesh>
          <mesh position={[0.125, 0.175, -0.025]} scale={[0.42, 0.95, 0.72]} castShadow>
            <sphereGeometry args={[0.13, 14, 12]} />
            <meshStandardMaterial color={color} roughness={0.68} />
          </mesh>
          {/* Bagian belakang bob */}
          <mesh position={[0, 0.18, -0.105]} scale={[0.98, 0.92, 0.58]} castShadow>
            <sphereGeometry args={[0.15, 16, 12]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        </group>
      );

    case 'ponytail':
      return (
        <group>
          <mesh position={[0, 0.25, -0.01]} scale={[1.02, 0.98, 1.04]} castShadow>
            <sphereGeometry args={[0.168, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={color} roughness={0.66} />
          </mesh>
          {/* Ikat rambut */}
          <mesh position={[0, 0.24, -0.165]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.04, 0.012, 8, 14]} />
            <meshStandardMaterial color="#f43f5e" roughness={0.45} />
          </mesh>
          {/* Ekor kuda bervolume */}
          <mesh
            position={[0, 0.15, -0.205]}
            rotation={[0.35, 0, 0]}
            scale={[0.62, 1.35, 0.62]}
            castShadow
          >
            <sphereGeometry args={[0.095, 14, 12]} />
            <meshStandardMaterial color={color} roughness={0.68} />
          </mesh>
        </group>
      );

    case 'wavy_long':
      return (
        <group>
          <mesh position={[0, 0.255, -0.01]} scale={[1.05, 0.98, 1.06]} castShadow>
            <sphereGeometry args={[0.168, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
          {/* Rambut panjang menjuntai di belakang bahu */}
          <mesh position={[0, 0.11, -0.11]} scale={[1.02, 1.35, 0.58]} castShadow>
            <sphereGeometry args={[0.155, 16, 14]} />
            <meshStandardMaterial color={color} roughness={0.72} />
          </mesh>
          <mesh position={[-0.12, 0.13, -0.01]} scale={[0.4, 1.15, 0.56]} castShadow>
            <sphereGeometry args={[0.12, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.72} />
          </mesh>
          <mesh position={[0.12, 0.13, -0.01]} scale={[0.4, 1.15, 0.56]} castShadow>
            <sphereGeometry args={[0.12, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.72} />
          </mesh>
        </group>
      );

    case 'side_part':
      return (
        <group>
          <mesh position={[0, 0.25, -0.015]} scale={[1.02, 0.95, 1.04]} castShadow>
            <sphereGeometry args={[0.166, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
            <meshStandardMaterial color={color} roughness={0.72} />
          </mesh>
          {/* Jambul belah samping halus */}
          <mesh
            position={[0.04, 0.34, 0.06]}
            rotation={[0.2, 0, -0.25]}
            scale={[1.05, 0.48, 0.92]}
            castShadow
          >
            <sphereGeometry args={[0.105, 14, 10]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        </group>
      );

    case 'spiky_casual':
      return (
        <group>
          <mesh position={[0, 0.25, -0.02]} scale={[1.01, 0.94, 1.02]} castShadow>
            <sphereGeometry args={[0.165, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color={color} roughness={0.74} />
          </mesh>
          {/* Poni bertekstur lembut */}
          <mesh position={[-0.04, 0.35, 0.05]} rotation={[-0.25, 0, 0.2]} scale={[0.6, 0.7, 0.7]} castShadow>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.74} />
          </mesh>
          <mesh position={[0.05, 0.36, 0.03]} rotation={[-0.1, 0, -0.22]} scale={[0.65, 0.75, 0.75]} castShadow>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.74} />
          </mesh>
        </group>
      );

    case 'short_fade':
    default:
      return (
        <group>
          <mesh position={[0, 0.245, -0.015]} scale={[1.01, 0.93, 1.02]} castShadow>
            <sphereGeometry args={[0.165, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color={color} roughness={0.78} />
          </mesh>
        </group>
      );
  }
}

function SimsAccessoryMesh({
  accessory,
  accentColor,
}: {
  accessory: SimsAccessory;
  accentColor: string;
}) {
  switch (accessory) {
    case 'glasses_tie':
      return (
        <group>
          <mesh position={[-0.058, 0.23, 0.162]}>
            <torusGeometry args={[0.036, 0.006, 8, 18]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.5} />
          </mesh>
          <mesh position={[0.058, 0.23, 0.162]}>
            <torusGeometry args={[0.036, 0.006, 8, 18]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.235, 0.164]}>
            <boxGeometry args={[0.044, 0.01, 0.01]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
      );

    case 'glasses':
      return (
        <group>
          <mesh position={[-0.058, 0.23, 0.162]}>
            <torusGeometry args={[0.036, 0.005, 8, 18]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.4} roughness={0.2} />
          </mesh>
          <mesh position={[0.058, 0.23, 0.162]}>
            <torusGeometry args={[0.036, 0.005, 8, 18]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.4} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.235, 0.164]}>
            <boxGeometry args={[0.044, 0.009, 0.01]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        </group>
      );

    case 'headphones':
      return (
        <group>
          {/* Band headphone melengkung di atas kepala */}
          <mesh position={[0, 0.23, 0]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.18, 0.016, 10, 24, Math.PI]} />
            <meshStandardMaterial color="#18181b" roughness={0.38} metalness={0.35} />
          </mesh>
          {/* Earcup bulat kiri & kanan */}
          <mesh position={[-0.172, 0.215, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 0.038, 14]} />
            <meshStandardMaterial color={accentColor} roughness={0.35} />
          </mesh>
          <mesh position={[0.172, 0.215, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 0.038, 14]} />
            <meshStandardMaterial color={accentColor} roughness={0.35} />
          </mesh>
        </group>
      );

    case 'cap':
      return (
        <group>
          {/* Topi melengkung */}
          <mesh position={[0, 0.268, 0]} scale={[1.05, 0.72, 1.08]} castShadow>
            <sphereGeometry args={[0.17, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color={accentColor} roughness={0.62} />
          </mesh>
          {/* Lidah topi melengkung di depan */}
          <mesh
            position={[0, 0.285, 0.145]}
            rotation={[0.18, 0, 0]}
            scale={[1.05, 0.16, 1.05]}
            castShadow
          >
            <cylinderGeometry args={[0.14, 0.15, 0.08, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
        </group>
      );

    case 'beanie':
      return (
        <group>
          <mesh position={[0, 0.268, -0.01]} scale={[1.05, 0.88, 1.05]} castShadow>
            <sphereGeometry args={[0.17, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={accentColor} roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.42, -0.01]}>
            <sphereGeometry args={[0.044, 10, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.88} />
          </mesh>
        </group>
      );

    case 'none':
    default:
      return null;
  }
}

export interface SimsCharacterMeshProps {
  agentId: string;
  accentColor: string;
  isCoreAgent: boolean;
  isSelected: boolean;
  state: AgentVisualState;
  reactionMood: 'none' | 'happy' | 'nervous';
  rigRefs: SimsRigRefs;
}

/**
 * Model karakter 3D Humanoid bergaya The Sims (Phase 9B):
 * Kepala oval ekspresif, rambut variatif, sendi bahu/siku/pinggul/lutut halus,
 * pakaian berlapis, serta kristal Plumbob status di atas kepala.
 */
export function SimsCharacterMesh({
  agentId,
  accentColor,
  isCoreAgent,
  isSelected,
  state,
  reactionMood,
  rigRefs,
}: SimsCharacterMeshProps) {
  const appearance = resolveSimsAppearance(agentId);
  const plumbobColor = resolvePlumbobColor(
    state,
    reactionMood,
    isSelected,
    isCoreAgent,
  );
  const sleeveLowerColor =
    appearance.outfitStyle === 'sweater' || appearance.outfitStyle === 'vest'
      ? appearance.skinColor
      : accentColor;

  return (
    <group>
      {/* Kristal Plumbob khas The Sims di atas kepala */}
      <mesh
        ref={rigRefs.plumbobRef}
        position={[0, 1.74, 0]}
        scale={[0.78, 1.55, 0.78]}
      >
        <octahedronGeometry args={[0.088, 0]} />
        <meshPhysicalMaterial
          color={plumbobColor}
          emissive={plumbobColor}
          emissiveIntensity={0.62}
          roughness={0.12}
          metalness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.08}
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Seluruh badan di dalam bodyGroupRef untuk animasi berdiri, duduk, & melompat */}
      <group ref={rigRefs.bodyGroupRef}>
        {/* Pinggul / Pelvis & Ikat Pinggang */}
        <mesh position={[0, 0.63, 0]} scale={[1.08, 0.72, 0.76]} castShadow>
          <sphereGeometry args={[0.148, 16, 12]} />
          <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.685, 0]} scale={[1.04, 1, 0.74]}>
          <cylinderGeometry args={[0.142, 0.146, 0.042, 16]} />
          <meshStandardMaterial color="#18181b" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.685, 0.108]}>
          <boxGeometry args={[0.048, 0.036, 0.014]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
        </mesh>

        {/* Batang Tubuh Halus (Torso & Bahu) */}
        <mesh position={[0, 0.875, 0]} scale={[1.08, 1, 0.74]} castShadow>
          <cylinderGeometry args={[0.16, 0.132, 0.35, 18]} />
          <meshStandardMaterial
            color={accentColor}
            roughness={0.55}
            metalness={0.06}
          />
        </mesh>
        <mesh position={[0, 1.015, 0]} scale={[1.15, 0.56, 0.74]} castShadow>
          <sphereGeometry args={[0.162, 18, 12]} />
          <meshStandardMaterial
            color={accentColor}
            roughness={0.55}
            metalness={0.06}
          />
        </mesh>

        {/* Detail Pakaian */}
        {appearance.outfitStyle === 'blazer' ? (
          <group>
            {/* Kemeja putih di dada */}
            <mesh position={[0, 0.94, 0.105]} rotation={[0.08, 0, 0]}>
              <cylinderGeometry args={[0.055, 0.025, 0.22, 10]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.55} />
            </mesh>
            {appearance.accessory === 'glasses_tie' ? (
              <mesh position={[0, 0.91, 0.118]}>
                <coneGeometry args={[0.026, 0.18, 4]} />
                <meshStandardMaterial color="#dc2626" roughness={0.45} />
              </mesh>
            ) : null}
          </group>
        ) : null}

        {appearance.outfitStyle === 'hoodie' ? (
          <group>
            {/* Tudung hoodie di belakang leher */}
            <mesh position={[0, 1.045, -0.105]} scale={[1.1, 0.65, 0.85]}>
              <sphereGeometry args={[0.105, 14, 10]} />
              <meshStandardMaterial color={accentColor} roughness={0.72} />
            </mesh>
            {/* Tali hoodie */}
            <mesh position={[-0.036, 0.95, 0.115]}>
              <cylinderGeometry args={[0.008, 0.008, 0.14, 6]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
            </mesh>
            <mesh position={[0.036, 0.95, 0.115]}>
              <cylinderGeometry args={[0.008, 0.008, 0.14, 6]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
            </mesh>
          </group>
        ) : null}

        {appearance.outfitStyle === 'sweater' ? (
          <mesh position={[0, 1.07, 0]} scale={[1, 0.5, 0.88]}>
            <torusGeometry args={[0.072, 0.022, 8, 16]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.55} />
          </mesh>
        ) : null}

        {appearance.outfitStyle === 'vest' ? (
          <mesh position={[0, 0.875, 0.006]} scale={[1.12, 1.01, 0.78]} castShadow>
            <cylinderGeometry args={[0.162, 0.138, 0.31, 16]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} />
          </mesh>
        ) : null}

        {/* Kepala & Leher Halus (Berputar melihat sekitar / layar) */}
        <group ref={rigRefs.headGroupRef} position={[0, 1.09, 0]}>
          {/* Leher */}
          <mesh position={[0, 0.045, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.058, 0.11, 12]} />
            <meshStandardMaterial color={appearance.skinColor} roughness={0.6} />
          </mesh>

          {/* Kepala Oval Sims */}
          <mesh position={[0, 0.22, 0]} scale={[0.95, 1.12, 0.98]} castShadow>
            <sphereGeometry args={[0.162, 22, 18]} />
            <meshStandardMaterial color={appearance.skinColor} roughness={0.58} />
          </mesh>

          {/* Telinga Kiri & Kanan */}
          <mesh position={[-0.152, 0.21, 0]} scale={[0.6, 1, 0.75]}>
            <sphereGeometry args={[0.036, 10, 10]} />
            <meshStandardMaterial color={appearance.skinColor} roughness={0.62} />
          </mesh>
          <mesh position={[0.152, 0.21, 0]} scale={[0.6, 1, 0.75]}>
            <sphereGeometry args={[0.036, 10, 10]} />
            <meshStandardMaterial color={appearance.skinColor} roughness={0.62} />
          </mesh>

          {/* Hidung Kecil */}
          <mesh position={[0, 0.2, 0.156]} scale={[0.9, 0.95, 1.1]}>
            <sphereGeometry args={[0.022, 10, 10]} />
            <meshStandardMaterial color={appearance.skinColor} roughness={0.56} />
          </mesh>

          {/* Mata Ekspresif + Kilau Cahaya */}
          <mesh
            position={[-0.058, 0.232, 0.146]}
            scale={[1, reactionMood === 'happy' ? 0.55 : 1.05, 0.7]}
          >
            <sphereGeometry args={[0.024, 12, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.18} />
          </mesh>
          <mesh
            position={[0.058, 0.232, 0.146]}
            scale={[1, reactionMood === 'happy' ? 0.55 : 1.05, 0.7]}
          >
            <sphereGeometry args={[0.024, 12, 10]} />
            <meshStandardMaterial color="#0f172a" roughness={0.18} />
          </mesh>
          <mesh position={[-0.052, 0.24, 0.162]}>
            <sphereGeometry args={[0.007, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.064, 0.24, 0.162]}>
            <sphereGeometry args={[0.007, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>

          {/* Alis Ekspresif */}
          <mesh
            position={[-0.058, 0.27, 0.145]}
            rotation={[0, 0, reactionMood === 'nervous' ? -0.28 : 0.1]}
          >
            <boxGeometry args={[0.044, 0.011, 0.012]} />
            <meshStandardMaterial color={appearance.hairColor} roughness={0.8} />
          </mesh>
          <mesh
            position={[0.058, 0.27, 0.145]}
            rotation={[0, 0, reactionMood === 'nervous' ? 0.28 : -0.1]}
          >
            <boxGeometry args={[0.044, 0.011, 0.012]} />
            <meshStandardMaterial color={appearance.hairColor} roughness={0.8} />
          </mesh>

          {/* Rona Pipi Lembut & Senyum */}
          <mesh position={[-0.092, 0.184, 0.13]} scale={[1.2, 0.75, 0.5]}>
            <sphereGeometry args={[0.022, 10, 8]} />
            <meshStandardMaterial color="#fb7185" transparent opacity={0.45} roughness={0.9} />
          </mesh>
          <mesh position={[0.092, 0.184, 0.13]} scale={[1.2, 0.75, 0.5]}>
            <sphereGeometry args={[0.022, 10, 8]} />
            <meshStandardMaterial color="#fb7185" transparent opacity={0.45} roughness={0.9} />
          </mesh>
          <mesh
            position={[0, 0.155, 0.145]}
            rotation={[0, 0, reactionMood === 'nervous' ? 0 : Math.PI]}
          >
            <torusGeometry args={[0.024, 0.005, 6, 12, Math.PI * 0.75]} />
            <meshStandardMaterial color="#9f1239" roughness={0.5} />
          </mesh>

          {/* Gaya Rambut 3D Halus & Aksesori */}
          <HairStyleMesh
            style={appearance.hairStyle}
            color={appearance.hairColor}
          />
          <SimsAccessoryMesh
            accessory={appearance.accessory}
            accentColor={accentColor}
          />
        </group>

        {/* Lengan Kiri (Bahu -> Siku -> Tangan) */}
        <group ref={rigRefs.leftShoulderRef} position={[-0.215, 1.01, 0]}>
          <mesh>
            <sphereGeometry args={[0.056, 12, 10]} />
            <meshStandardMaterial color={accentColor} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.11, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.044, 0.21, 12]} />
            <meshStandardMaterial color={accentColor} roughness={0.58} />
          </mesh>
          <group ref={rigRefs.leftElbowRef} position={[0, -0.22, 0]}>
            <mesh>
              <sphereGeometry args={[0.042, 10, 10]} />
              <meshStandardMaterial color={sleeveLowerColor} roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.095, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.034, 0.19, 12]} />
              <meshStandardMaterial color={sleeveLowerColor} roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.205, 0]} castShadow>
              <sphereGeometry args={[0.044, 12, 10]} />
              <meshStandardMaterial color={appearance.skinColor} roughness={0.6} />
            </mesh>
          </group>
        </group>

        {/* Lengan Kanan (Bahu -> Siku -> Tangan) */}
        <group ref={rigRefs.rightShoulderRef} position={[0.215, 1.01, 0]}>
          <mesh>
            <sphereGeometry args={[0.056, 12, 10]} />
            <meshStandardMaterial color={accentColor} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.11, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.044, 0.21, 12]} />
            <meshStandardMaterial color={accentColor} roughness={0.58} />
          </mesh>
          <group ref={rigRefs.rightElbowRef} position={[0, -0.22, 0]}>
            <mesh>
              <sphereGeometry args={[0.042, 10, 10]} />
              <meshStandardMaterial color={sleeveLowerColor} roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.095, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.034, 0.19, 12]} />
              <meshStandardMaterial color={sleeveLowerColor} roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.205, 0]} castShadow>
              <sphereGeometry args={[0.044, 12, 10]} />
              <meshStandardMaterial color={appearance.skinColor} roughness={0.6} />
            </mesh>
          </group>
        </group>

        {/* Kaki Kiri (Pinggul -> Lutut -> Sepatu) */}
        <group ref={rigRefs.leftHipRef} position={[-0.088, 0.62, 0]}>
          <mesh>
            <sphereGeometry args={[0.068, 12, 10]} />
            <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.056, 0.28, 12]} />
            <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
          </mesh>
          <group ref={rigRefs.leftKneeRef} position={[0, -0.28, 0]}>
            <mesh>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
            </mesh>
            <mesh position={[0, -0.135, 0]} castShadow>
              <cylinderGeometry args={[0.054, 0.044, 0.27, 12]} />
              <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
            </mesh>
            <mesh
              position={[0, -0.295, 0.028]}
              scale={[1, 0.7, 1.72]}
              castShadow
            >
              <sphereGeometry args={[0.065, 12, 10]} />
              <meshStandardMaterial color={appearance.shoeColor} roughness={0.42} />
            </mesh>
          </group>
        </group>

        {/* Kaki Kanan (Pinggul -> Lutut -> Sepatu) */}
        <group ref={rigRefs.rightHipRef} position={[0.088, 0.62, 0]}>
          <mesh>
            <sphereGeometry args={[0.068, 12, 10]} />
            <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.056, 0.28, 12]} />
            <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
          </mesh>
          <group ref={rigRefs.rightKneeRef} position={[0, -0.28, 0]}>
            <mesh>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
            </mesh>
            <mesh position={[0, -0.135, 0]} castShadow>
              <cylinderGeometry args={[0.054, 0.044, 0.27, 12]} />
              <meshStandardMaterial color={appearance.pantsColor} roughness={0.75} />
            </mesh>
            <mesh
              position={[0, -0.295, 0.028]}
              scale={[1, 0.7, 1.72]}
              castShadow
            >
              <sphereGeometry args={[0.065, 12, 10]} />
              <meshStandardMaterial color={appearance.shoeColor} roughness={0.42} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
