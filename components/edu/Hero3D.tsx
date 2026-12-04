"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox, ContactShadows } from "@react-three/drei";
import * as THREE from "three";

/*
  3D bar stage (product-studio analytics render):
  - Glossy rounded bars on a clean light platform, orthographic isometric view.
  - Renders strictly ONE deterministic percentage badge per visible bar via projected
    screen coordinates (zero @react-three/drei <Html> portals, zero duplicate labels,
    automatic collision offset for adjacent similar-height bars).
*/

export type Bar3D = { label: string; pct: number; color: string };

function resolveCssVarColor(raw: string, fallback = "#0c54cd"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("var(") || typeof window === "undefined") {
    return trimmed;
  }
  const match = trimmed.match(/^var\(\s*(--[a-zA-Z0-9_-]+)/);
  if (!match) return fallback;
  const val = getComputedStyle(document.documentElement)
    .getPropertyValue(match[1])
    .trim();
  return val || fallback;
}

function Bar({
  b,
  i,
  n,
  shown,
  maxPct,
  scalesRef,
}: {
  b: Bar3D;
  i: number;
  n: number;
  shown: boolean;
  maxPct: number;
  scalesRef: React.MutableRefObject<number[]>;
}) {
  const g = useRef<THREE.Group>(null);
  const H = 0.42 + (b.pct / maxPct) * 1.82;
  const step = 0.84;
  const x = (i - (n - 1) / 2) * step;

  useFrame((_, dt) => {
    if (!g.current) return;
    const target = shown ? 1 : 0;
    const cur = g.current.scale.y;
    const speed = shown ? 2.6 : 5.2;
    const next = cur + (target - cur) * Math.min(1, dt * speed);
    const clamped = Math.max(0.0001, next);
    g.current.scale.y = clamped;
    g.current.visible = shown || clamped > 0.02;
    scalesRef.current[i] = clamped;
  });

  return (
    <group position={[x, 0, 0]}>
      <group ref={g} scale={[1, 0.0001, 1]} visible={false}>
        <RoundedBox
          args={[0.58, H, 0.58]}
          radius={0.08}
          smoothness={4}
          position={[0, H / 2, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color={b.color}
            roughness={0.28}
            metalness={0.05}
            clearcoat={0.6}
            clearcoatRoughness={0.25}
          />
        </RoundedBox>
        <mesh position={[0, H + 0.14, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.28, 8]} />
          <meshStandardMaterial color={b.color} />
        </mesh>
      </group>
    </group>
  );
}

function Stage({
  bars,
  shownCount,
  platformColor,
  scalesRef,
}: {
  bars: Bar3D[];
  shownCount: number;
  platformColor: string;
  scalesRef: React.MutableRefObject<number[]>;
}) {
  const maxPct = Math.max(1, ...bars.map((b) => b.pct));
  const width = bars.length * 0.84 + 0.6;
  return (
    <group rotation={[0, 0.0, 0]} position={[0, -1.25, 0]}>
      <RoundedBox
        args={[width, 0.2, 1.45]}
        radius={0.1}
        smoothness={4}
        position={[0, -0.1, 0]}
        receiveShadow
      >
        <meshPhysicalMaterial
          color={platformColor}
          roughness={0.5}
          clearcoat={0.3}
        />
      </RoundedBox>
      {bars.map((b, i) => (
        <Bar
          key={`${i}-${b.label}`}
          b={b}
          i={i}
          n={bars.length}
          shown={i < shownCount}
          maxPct={maxPct}
          scalesRef={scalesRef}
        />
      ))}
    </group>
  );
}

function IsoCamera({ unitsWide }: { unitsWide: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    camera.position.set(-6, 4.6, 10);
    camera.lookAt(-0.05, 0.2, 0);
    (camera as THREE.OrthographicCamera).zoom = Math.max(
      24,
      Math.min(size.width / (unitsWide * 1.08), size.height / 4.45),
    );
    camera.updateProjectionMatrix();
  }, [camera, size, unitsWide]);
  return null;
}

function LabelProjector({
  bars,
  shownCount,
  scalesRef,
  tagRefs,
}: {
  bars: Bar3D[];
  shownCount: number;
  scalesRef: React.MutableRefObject<number[]>;
  tagRefs: React.MutableRefObject<(HTMLSpanElement | null)[]>;
}) {
  const { camera, size } = useThree();
  const vec = useMemo(() => new THREE.Vector3(), []);
  const maxPct = Math.max(1, ...bars.map((b) => b.pct));

  useFrame(() => {
    const n = bars.length;
    const step = 0.84;
    const pts: { x: number; y: number; active: boolean }[] = [];

    for (let i = 0; i < n; i++) {
      const shown = i < shownCount;
      const scaleY = scalesRef.current[i] ?? 0;
      const active = shown && scaleY > 0.88 && size.width > 0 && size.height > 0;
      const H = 0.42 + (bars[i].pct / maxPct) * 1.82;
      const wx = (i - (n - 1) / 2) * step;
      const wy = -1.25 + H * scaleY + 0.42;
      vec.set(wx, wy, 0).project(camera);
      pts.push({
        x: (vec.x * 0.5 + 0.5) * size.width,
        y: (-vec.y * 0.5 + 0.5) * size.height,
        active,
      });
    }

    // Stagger vertically when adjacent bars have very close percentages so pills never overlap
    for (let i = 1; i < n; i++) {
      if (!pts[i].active || !pts[i - 1].active) continue;
      if (
        Math.abs(pts[i].x - pts[i - 1].x) < 44 &&
        Math.abs(pts[i].y - pts[i - 1].y) < 20
      ) {
        pts[i].y = pts[i - 1].y - 20;
      }
    }

    for (let i = 0; i < n; i++) {
      const el = tagRefs.current[i];
      if (!el) continue;
      const p = pts[i];
      if (!p.active) {
        el.style.opacity = "0";
        el.style.visibility = "hidden";
      } else {
        const cx = Math.max(20, Math.min(size.width - 20, p.x));
        const cy = Math.max(13, Math.min(size.height - 13, p.y));
        el.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%)`;
        el.style.visibility = "visible";
        el.style.opacity = "1";
      }
    }
  });

  return null;
}

export default function Hero3D({
  bars,
  shownCount,
}: {
  bars: Bar3D[];
  shownCount: number;
}) {
  const [themeRev, setThemeRev] = useState(0);
  const scalesRef = useRef<number[]>([]);
  const tagRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    const obs = new MutationObserver(() => setThemeRev((v) => v + 1));
    obs.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme", "data-accent"],
    });
    return () => obs.disconnect();
  }, []);

  const { resolvedBars, platformColor } = useMemo(() => {
    void themeRev;
    return {
      resolvedBars: bars.map((b) => ({
        ...b,
        color: resolveCssVarColor(b.color),
      })),
      platformColor:
        typeof document !== "undefined" &&
        document.documentElement.dataset.theme === "dark"
          ? "#24324a"
          : "#eef4ff",
    };
  }, [bars, themeRev]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        orthographic
        camera={{ position: [-6, 4.6, 10], zoom: 76, near: -50, far: 100 }}
        gl={{ alpha: true, antialias: true }}
        style={{ position: "absolute", inset: 0 }}
      >
        <IsoCamera unitsWide={resolvedBars.length * 0.84 + 1.5} />
        <ambientLight intensity={0.78} />
        <hemisphereLight args={["#ffffff", "#dfe8f8", 0.65]} />
        <directionalLight
          position={[4, 8, 5]}
          intensity={1.38}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <Stage
          bars={resolvedBars}
          shownCount={shownCount}
          platformColor={platformColor}
          scalesRef={scalesRef}
        />
        <LabelProjector
          bars={resolvedBars}
          shownCount={shownCount}
          scalesRef={scalesRef}
          tagRefs={tagRefs}
        />
        <ContactShadows
          position={[0, -1.4, 0]}
          opacity={0.2}
          scale={10}
          blur={2.8}
          far={2}
          color="#0a1b3d"
        />
      </Canvas>

      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 4,
        }}
      >
        {resolvedBars.map((b, i) => (
          <span
            key={`${i}-${b.label}`}
            ref={(el) => {
              tagRefs.current[i] = el;
            }}
            className="bar-tag num"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              background: b.color,
              opacity: 0,
              visibility: "hidden",
            }}
          >
            {b.pct.toFixed(b.pct < 10 ? 1 : 0)}%
          </span>
        ))}
      </div>
    </div>
  );
}
