"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

/*
  3D login scene: a NSE campus on a quiet road.
  - School building with portico, columns, steps, a proper double door and a working clock.
  - Road with lane marks, sidewalk, lamp posts, trees, distant city in the fog.
  - A school bus drives in, stops, children walk up the path into the school, the bus leaves. Loops.
  - Camera dollies in on load and follows the mouse gently.
*/

const C = {
  ground: "#dfe9e6", lawn: "#b8d5c5", road: "#34423f", lane: "#f3e2b3", walk: "#eef3f1", path: "#e6dcc6",
  wall: "#f3eee2", band: "#3b5a53", dark: "#2d4842", gold: "#d4a12a", goldLight: "#f3d27a", glass: "#22343a",
  door: "#23403a", trunk: "#7a6a55", leaf1: "#00826a", leaf2: "#35b596", city: "#c3d2cd", bus: "#e0a82e",
};

function Box({ p, s, c, e, ei = 0.6, r = [0, 0, 0] as [number, number, number] }: { p: [number, number, number]; s: [number, number, number]; c: string; e?: string; ei?: number; r?: [number, number, number] }) {
  return (
    <mesh position={p} rotation={r} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} emissive={e ?? "#000000"} emissiveIntensity={e ? ei : 0} roughness={0.85} />
    </mesh>
  );
}

/* ---------------- School ---------------- */
function Clock() {
  const min = useRef<THREE.Group>(null), hr = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (min.current) min.current.rotation.z = -t * 0.5;
    if (hr.current) hr.current.rotation.z = -t * 0.04 - 1;
  });
  return (
    <group position={[0, 3.55, 1.32]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.24, 0.24, 0.05, 40]} />
        <meshStandardMaterial color="#fbfaf6" />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <torusGeometry args={[0.245, 0.035, 12, 40]} />
        <meshStandardMaterial color={C.gold} metalness={0.4} roughness={0.4} />
      </mesh>
      {/* hands pivot at the centre, so they can never detach */}
      <group ref={min} position={[0, 0, 0.04]}>
        <mesh position={[0, 0.08, 0]}><boxGeometry args={[0.025, 0.17, 0.01]} /><meshStandardMaterial color={C.dark} /></mesh>
      </group>
      <group ref={hr} position={[0, 0, 0.045]}>
        <mesh position={[0, 0.055, 0]}><boxGeometry args={[0.035, 0.11, 0.01]} /><meshStandardMaterial color={C.dark} /></mesh>
      </group>
      <mesh position={[0, 0, 0.05]}><sphereGeometry args={[0.02, 12, 12]} /><meshStandardMaterial color={C.gold} /></mesh>
    </group>
  );
}

function Flag() {
  const geo = useMemo(() => new THREE.PlaneGeometry(0.9, 0.55, 16, 4), []);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] + 0.45; // 0 at the pole
      pos.setZ(i, Math.sin(x * 6 - t * 4) * 0.07 * x);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return (
    <group position={[3.9, 0, 1.9]}>
      <mesh position={[0, 2.3, 0]} castShadow><cylinderGeometry args={[0.035, 0.045, 4.6, 12]} /><meshStandardMaterial color="#9aa8a4" metalness={0.6} roughness={0.3} /></mesh>
      <mesh geometry={geo} position={[0.47, 4.25, 0]} castShadow>
        <meshStandardMaterial color={C.leaf1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Windows({ xs, ys, z }: { xs: number[]; ys: number[]; z: number }) {
  return (
    <>
      {xs.map((x) => ys.map((y) => (
        <group key={`${x}-${y}`} position={[x, y, z]}>
          <Box p={[0, 0, 0]} s={[0.58, 0.74, 0.05]} c={C.dark} />
          <Box p={[0, 0, 0.02]} s={[0.46, 0.62, 0.05]} c={C.glass} e={C.goldLight} ei={0.35} />
          <Box p={[0, 0, 0.05]} s={[0.04, 0.62, 0.02]} c={C.dark} />
          <Box p={[0, -0.4, 0.04]} s={[0.66, 0.06, 0.12]} c={C.wall} />
        </group>
      )))}
    </>
  );
}

function School() {
  const pediment = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.55, 0); s.lineTo(1.55, 0); s.lineTo(0, 0.85); s.lineTo(-1.55, 0);
    return s;
  }, []);
  return (
    <group>
      {/* main block */}
      <Box p={[0, 1.4, -1]} s={[7, 2.8, 2.6]} c={C.wall} />
      <Box p={[0, 0.18, -1]} s={[7.06, 0.36, 2.66]} c={C.band} />
      <Box p={[0, 2.9, -1]} s={[7.3, 0.2, 2.9]} c={C.dark} />
      <Box p={[0, 3.08, -1.1]} s={[6.6, 0.16, 2.4]} c={C.band} />
      <Windows xs={[-3.0, -2.15, 2.15, 3.0]} ys={[1.0, 2.1]} z={0.32} />

      {/* wings */}
      {[-1, 1].map((sgn) => (
        <group key={sgn}>
          <Box p={[sgn * 5.1, 1.1, -1.3]} s={[3.2, 2.2, 2.2]} c={C.wall} />
          <Box p={[sgn * 5.1, 0.16, -1.3]} s={[3.26, 0.32, 2.26]} c={C.band} />
          <Box p={[sgn * 5.1, 2.28, -1.3]} s={[3.45, 0.18, 2.45]} c={C.dark} />
          <Windows xs={[sgn * 4.3, sgn * 5.1, sgn * 5.9]} ys={[1.15]} z={-0.18} />
        </group>
      ))}

      {/* portico */}
      <Box p={[0, 1.6, 0.45]} s={[2.7, 3.2, 0.55]} c={C.wall} />
      <Box p={[0, 3.12, 1.0]} s={[3.1, 0.22, 0.7]} c={C.dark} />
      <mesh position={[0, 3.23, 0.68]} castShadow>
        <extrudeGeometry args={[pediment, { depth: 0.62, bevelEnabled: false }]} />
        <meshStandardMaterial color={C.wall} roughness={0.85} />
      </mesh>
      <Box p={[0, 3.24, 1.0]} s={[3.12, 0.04, 0.66]} c={C.gold} />
      {[-1.15, -0.7, 0.7, 1.15].map((x) => (
        <group key={x} position={[x, 0, 1.15]}>
          <mesh position={[0, 1.65, 0]} castShadow><cylinderGeometry args={[0.09, 0.1, 2.7, 20]} /><meshStandardMaterial color="#fbf8f0" roughness={0.6} /></mesh>
          <Box p={[0, 0.34, 0]} s={[0.26, 0.08, 0.26]} c={C.wall} />
          <Box p={[0, 2.96, 0]} s={[0.26, 0.08, 0.26]} c={C.wall} />
        </group>
      ))}
      <Clock />

      {/* steps */}
      <Box p={[0, 0.05, 1.45]} s={[3.0, 0.1, 1.3]} c="#e9e3d4" />
      <Box p={[0, 0.15, 1.3]} s={[2.8, 0.1, 1.0]} c="#efe9db" />
      <Box p={[0, 0.25, 1.15]} s={[2.6, 0.1, 0.7]} c="#f5f0e4" />

      {/* door: frame, double doors, handles, glowing fanlight */}
      <Box p={[0, 1.15, 0.74]} s={[1.08, 1.75, 0.06]} c={C.gold} />
      <Box p={[-0.235, 1.08, 0.77]} s={[0.44, 1.52, 0.05]} c={C.door} />
      <Box p={[0.235, 1.08, 0.77]} s={[0.44, 1.52, 0.05]} c={C.door} />
      {[-0.235, 0.235].map((x) => [0.75, 1.35].map((y) => (
        <Box key={`${x}${y}`} p={[x, y, 0.8]} s={[0.3, 0.42, 0.01]} c="#2d4842" />
      )))}
      <mesh position={[-0.06, 1.05, 0.81]}><sphereGeometry args={[0.03, 12, 12]} /><meshStandardMaterial color={C.goldLight} metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0.06, 1.05, 0.81]}><sphereGeometry args={[0.03, 12, 12]} /><meshStandardMaterial color={C.goldLight} metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0, 1.95, 0.76]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 0.05, 32, 1, false, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color={C.glass} emissive={C.goldLight} emissiveIntensity={0.8} />
      </mesh>

      {/* name board on the lawn */}
      <group position={[-2.6, 0, 2.7]}>
        <Box p={[-0.7, 0.3, 0]} s={[0.08, 0.6, 0.08]} c={C.dark} />
        <Box p={[0.7, 0.3, 0]} s={[0.08, 0.6, 0.08]} c={C.dark} />
        <Box p={[0, 0.62, 0]} s={[1.8, 0.48, 0.1]} c={C.band} />
        <Box p={[0, 0.62, 0.06]} s={[1.6, 0.06, 0.02]} c={C.gold} e={C.gold} ei={0.3} />
      </group>
      <Flag />
    </group>
  );
}

/* ---------------- Surroundings ---------------- */
function Tree({ p, s = 1, phase = 0 }: { p: [number, number, number]; s?: number; phase?: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.getElapsedTime() * 0.9 + phase) * 0.03; });
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.08, 0.12, 1, 8]} /><meshStandardMaterial color={C.trunk} /></mesh>
      <group ref={g} position={[0, 1, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow><icosahedronGeometry args={[0.6, 0]} /><meshStandardMaterial color={C.leaf1} flatShading /></mesh>
        <mesh position={[0.25, 0.25, 0.15]} castShadow><icosahedronGeometry args={[0.38, 0]} /><meshStandardMaterial color={C.leaf2} flatShading /></mesh>
      </group>
    </group>
  );
}

function Lamp({ x }: { x: number }) {
  return (
    <group position={[x, 0, 3.15]}>
      <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.03, 0.04, 1.8, 8]} /><meshStandardMaterial color={C.dark} /></mesh>
      <mesh position={[0, 1.85, 0]}><sphereGeometry args={[0.11, 16, 16]} /><meshStandardMaterial color="#fff6dc" emissive={C.goldLight} emissiveIntensity={0.9} /></mesh>
    </group>
  );
}

function City() {
  const blocks = useMemo(() => {
    const out: { x: number; z: number; w: number; h: number; d: number }[] = [];
    let seed = 7;
    const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let x = -16; x <= 16; x += 1.8) {
      if (Math.abs(x) < 2) continue;
      out.push({ x: x + r() * 0.6, z: -8 - r() * 4, w: 1 + r() * 0.8, h: 1.6 + r() * 4.5, d: 1 + r() * 0.8 });
    }
    return out;
  }, []);
  return (
    <>
      {blocks.map((b, i) => (
        <group key={i} position={[b.x, b.h / 2, b.z]}>
          <Box p={[0, 0, 0]} s={[b.w, b.h, b.d]} c={C.city} />
          {Array.from({ length: Math.floor(b.h / 0.7) }).map((_, j) => (
            <Box key={j} p={[0, -b.h / 2 + 0.5 + j * 0.7, b.d / 2 + 0.01]} s={[b.w * 0.7, 0.12, 0.02]} c="#dfe7e4" e={C.goldLight} ei={0.15} />
          ))}
        </group>
      ))}
    </>
  );
}

function Clouds() {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    g.current.children.forEach((c, i) => {
      c.position.x += dt * (0.25 + i * 0.08);
      if (c.position.x > 18) c.position.x = -18;
    });
  });
  return (
    <group ref={g}>
      {[[-8, 7, -7], [3, 8, -9], [12, 6.5, -6]].map((p, i) => (
        <group key={i} position={p as [number, number, number]}>
          {[[0, 0, 0, 0.9], [0.9, -0.1, 0, 0.7], [-0.9, -0.15, 0, 0.65], [0.3, 0.4, 0, 0.6]].map(([x, y, z, r], k) => (
            <mesh key={k} position={[x, y, z]}><sphereGeometry args={[r, 16, 16]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.92} /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ---------------- Bus + children (one shared timeline) ---------------- */
const CYCLE = 18;
const STOP_X = -1.6;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t * t;
function busX(t: number) {
  if (t < 4) return -17 + (STOP_X + 17) * easeOut(t / 4);
  if (t < 11) return STOP_X;
  if (t < 15) return STOP_X + (17 - STOP_X) * easeIn((t - 11) / 4);
  return 40; // parked off-screen
}

function Bus() {
  const g = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Mesh[]>([]);
  const last = useRef(0);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() % CYCLE;
    const x = busX(t);
    if (g.current) {
      const dx = x - last.current;
      g.current.position.x = x;
      g.current.visible = x < 30;
      if (Math.abs(dx) < 5) wheels.current.forEach((w) => { if (w) w.rotation.y -= dx / 0.24; });
      g.current.position.y = Math.abs(dx) > 0.001 ? Math.sin(clock.getElapsedTime() * 18) * 0.01 : 0;
      last.current = x;
    }
  });
  return (
    <group ref={g} position={[-17, 0, 4.45]}>
      <RoundedBox args={[2.9, 1.1, 1.1]} radius={0.14} smoothness={4} position={[0, 0.8, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={C.bus} roughness={0.45} metalness={0.15} />
      </RoundedBox>
      <Box p={[0, 0.5, 0]} s={[2.92, 0.12, 1.12]} c={C.dark} />
      <Box p={[-0.15, 1.02, 0]} s={[2.3, 0.4, 1.12]} c={C.glass} />
      {[-1.0, -0.45, 0.1, 0.65].map((x) => <Box key={x} p={[x + 0.12, 1.02, 0]} s={[0.05, 0.42, 1.13]} c={C.bus} />)}
      <Box p={[1.43, 0.98, 0]} s={[0.06, 0.5, 0.9]} c={C.glass} />
      <Box p={[1.46, 0.55, 0.35]} s={[0.03, 0.1, 0.16]} c="#fff6dc" e="#fff6dc" ei={1} />
      <Box p={[1.46, 0.55, -0.35]} s={[0.03, 0.1, 0.16]} c="#fff6dc" e="#fff6dc" ei={1} />
      <Box p={[0.95, 0.72, -0.56]} s={[0.42, 0.78, 0.02]} c="#a8771a" />
      <Box p={[0, 1.42, 0]} s={[1.0, 0.06, 0.5]} c={C.dark} />
      {[[-0.9, 0.5], [0.9, 0.5], [-0.9, -0.5], [0.9, -0.5]].map(([x, z], i) => (
        <group key={i} position={[x, 0.26, z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh ref={(m) => { if (m) wheels.current[i] = m; }} castShadow>
            <cylinderGeometry args={[0.26, 0.26, 0.2, 18]} />
            <meshStandardMaterial color="#1f2826" roughness={0.9} />
          </mesh>
          <mesh position={[0, z > 0 ? 0.11 : -0.11, 0]}><cylinderGeometry args={[0.12, 0.12, 0.02, 12]} /><meshStandardMaterial color="#b9c4c1" metalness={0.6} /></mesh>
        </group>
      ))}
    </group>
  );
}

const KID_COLORS = [
  { body: "#00826a", bag: "#d4a12a", skin: "#e2b48c" },
  { body: "#3b6fd1", bag: "#c9502f", skin: "#c99271" },
  { body: "#b8820a", bag: "#00826a", skin: "#f0c8a4" },
  { body: "#c9502f", bag: "#3b6fd1", skin: "#d6a37d" },
  { body: "#2d4842", bag: "#e0a82e", skin: "#b9805e" },
];
// walking route: bus door → sidewalk → path → steps → door
const ROUTE: [number, number, number][] = [[-0.65, 0, 3.85], [-0.2, 0, 3.2], [0, 0, 2.4], [0, 0.1, 1.75], [0, 0.3, 1.0], [0, 0.3, 0.8]];
function along(route: [number, number, number][], u: number) {
  const seg = route.length - 1;
  const f = Math.min(seg - 1e-6, Math.max(0, u * seg));
  const i = Math.floor(f), k = f - i;
  const a = route[i], b = route[i + 1];
  return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] as const, dir: [b[0] - a[0], b[2] - a[2]] as const };
}

function Kid({ i }: { i: number }) {
  const g = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Mesh>(null), legR = useRef<THREE.Mesh>(null);
  const col = KID_COLORS[i];
  useFrame(({ clock }) => {
    const T = clock.getElapsedTime();
    const t = T % CYCLE;
    const start = 4.6 + i * 0.9, dur = 3.4;
    const u = (t - start) / dur;
    if (!g.current) return;
    if (u < 0 || u > 1) { g.current.visible = false; return; }
    g.current.visible = true;
    const { p, dir } = along(ROUTE, u);
    const side = (i - 2) * 0.13 * (1 - u);
    g.current.position.set(p[0] + side, p[1] + Math.abs(Math.sin(T * 11)) * 0.035, p[2]);
    g.current.rotation.y = Math.atan2(dir[0], dir[1]);
    const sc = u > 0.9 ? (1 - u) / 0.1 : u < 0.06 ? u / 0.06 : 1;
    g.current.scale.setScalar(Math.max(0.001, sc));
    const swing = Math.sin(T * 11) * 0.5;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
  });
  return (
    <group ref={g} visible={false}>
      <mesh ref={legL} position={[-0.05, 0.12, 0]} castShadow><boxGeometry args={[0.06, 0.24, 0.06]} /><meshStandardMaterial color="#2a3532" /></mesh>
      <mesh ref={legR} position={[0.05, 0.12, 0]} castShadow><boxGeometry args={[0.06, 0.24, 0.06]} /><meshStandardMaterial color="#2a3532" /></mesh>
      <mesh position={[0, 0.38, 0]} castShadow><capsuleGeometry args={[0.1, 0.16, 6, 12]} /><meshStandardMaterial color={col.body} /></mesh>
      <mesh position={[0, 0.62, 0]} castShadow><sphereGeometry args={[0.09, 16, 16]} /><meshStandardMaterial color={col.skin} /></mesh>
      <mesh position={[0, 0.67, -0.01]}><sphereGeometry args={[0.092, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#2a211c" /></mesh>
      <mesh position={[0, 0.4, -0.12]} castShadow><boxGeometry args={[0.16, 0.2, 0.08]} /><meshStandardMaterial color={col.bag} /></mesh>
    </group>
  );
}

/* ---------------- Camera ---------------- */
function CameraRig() {
  const { camera, pointer } = useThree();
  const look = useMemo(() => new THREE.Vector3(-0.6, 1.3, 1.2), []);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const intro = Math.min(1, t / 2.5);
    const k = 1 - Math.pow(1 - intro, 3);
    const tx = 4.2 + pointer.x * 1.4;
    const ty = 5.2 + pointer.y * 0.7 + (1 - k) * 2;
    const tz = 15.5 + (1 - k) * 7;
    camera.position.x += (tx - camera.position.x) * 0.05;
    camera.position.y += (ty - camera.position.y) * 0.05;
    camera.position.z += (tz - camera.position.z) * 0.05;
    camera.lookAt(look);
  });
  return null;
}

/* ---------------- Scene ---------------- */
export default function SchoolScene3D() {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [6.5, 7, 18], fov: 38 }} gl={{ antialias: true }} style={{ position: "absolute", inset: 0 }}>
      <color attach="background" args={["#e9f0ee"]} />
      <fog attach="fog" args={["#e9f0ee", 16, 34]} />
      <hemisphereLight args={["#ffffff", "#cfe0db", 0.95]} />
      <directionalLight position={[8, 12, 7]} intensity={1.5} color="#fff4e0" castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0004} />
      <ambientLight intensity={0.15} />

      {/* ground, lawn, road, sidewalk, path */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[80, 80]} /><meshStandardMaterial color={C.ground} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 1.1]} receiveShadow><planeGeometry args={[15, 4.2]} /><meshStandardMaterial color={C.lawn} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 4.8]} receiveShadow><planeGeometry args={[80, 2.7]} /><meshStandardMaterial color={C.road} roughness={0.95} /></mesh>
      {Array.from({ length: 26 }).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-26 + i * 2, 0.015, 4.8]}><planeGeometry args={[0.9, 0.08]} /><meshStandardMaterial color={C.lane} /></mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 3.35]} receiveShadow><planeGeometry args={[80, 0.5]} /><meshStandardMaterial color={C.walk} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 2.4]} receiveShadow><planeGeometry args={[1.1, 1.9]} /><meshStandardMaterial color={C.path} /></mesh>

      <School />
      <City />
      <Clouds />
      {[-6.5, -4, 4, 6.8].map((x, i) => <Tree key={x} p={[x, 0, 2.55]} s={0.9 + (i % 2) * 0.15} phase={i} />)}
      {[-7.6, 7.8, -8.5, 8.6].map((x, i) => <Tree key={`b${x}`} p={[x, 0, -1.6 - (i > 1 ? 1.6 : 0)]} s={1.15} phase={i + 2} />)}
      {[-5.2, -1.6, 1.6, 5.2].map((x) => <Lamp key={x} x={x} />)}

      <Bus />
      {KID_COLORS.map((_, i) => <Kid key={i} i={i} />)}
      <CameraRig />
    </Canvas>
  );
}
