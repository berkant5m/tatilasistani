"use client";

import { useEffect, useRef, useState } from "react";
import type { Color, PlaneGeometry, BoxGeometry, Side } from "three";

/**
 * Glass Coins: real-time 3D glass discs (three.js, physically based
 * transmission with dispersion and iridescence) drifting on a soft violet/lime
 * field. three.js is loaded only when the card nears the viewport, renders only
 * while visible, renders a single still frame under prefers-reduced-motion, and
 * leaves the CSS gradient in place if WebGL is unavailable.
 */

type Layout = Array<[u: number, v: number, size: number]>;
// u, v are normalized card coordinates (0..1 from the top-left).
const DESKTOP: Layout = [
  [0.5, 0.12, 0.9],
  [0.6, 0.29, 1.15],
  [0.69, 0.45, 0.8],
  [0.78, 0.6, 1.0],
  [0.87, 0.76, 1.1],
  [0.96, 0.92, 0.85],
];
const MOBILE: Layout = [
  [0.12, 0.7, 0.9],
  [0.34, 0.83, 1.1],
  [0.55, 0.71, 0.8],
  [0.76, 0.85, 1.0],
  [0.93, 0.72, 0.85],
  [0.5, 1.4, 0],
];
const TINTS = ["violet", "violet", "lime", "violet", "violet", "violet"] as const;

const BG_FRAGMENT = /* glsl */ `
  uniform vec2 uAspect;
  varying vec2 vUv;
  float glow(vec2 uv, vec2 c, float r) {
    vec2 d = (uv - c) * uAspect;
    return smoothstep(r, 0.0, length(d));
  }
  void main() {
    vec3 col = vec3(0.969, 0.961, 1.0);
    col = mix(col, vec3(0.80, 0.73, 1.0), glow(vUv, vec2(0.80, 0.62), 0.75) * 0.85);
    col = mix(col, vec3(0.66, 0.56, 0.98), glow(vUv, vec2(0.92, 0.95), 0.45) * 0.55);
    col = mix(col, vec3(0.90, 0.98, 0.72), glow(vUv, vec2(0.42, -0.05), 0.55) * 0.6);
    col = mix(col, vec3(1.0), glow(vUv, vec2(0.08, 0.92), 0.5) * 0.6);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function GlassCoinsCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    const start = async () => {
      const THREE = await import("three");
      if (disposed) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      } catch {
        return; // No WebGL: keep the CSS background.
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.25 : 1.75));
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      camera.position.set(0, 0, 10);

      const pmrem = new THREE.PMREMGenerator(renderer);
      // Bright procedural studio (soft lavender room + white softboxes) so the glass reflects light, not grey walls.
      const envScene = new THREE.Scene();
      const envDisposables: Array<{ dispose(): void }> = [];
      const addEnv = (geometry: BoxGeometry | PlaneGeometry, color: Color, side: Side) => {
        const material = new THREE.MeshBasicMaterial({ color, side });
        envDisposables.push(geometry, material);
        const mesh = new THREE.Mesh(geometry, material);
        envScene.add(mesh);
        return mesh;
      };
      addEnv(new THREE.BoxGeometry(24, 24, 24), new THREE.Color(0.94, 0.92, 1), THREE.BackSide);
      const softboxes: Array<[x: number, y: number, z: number, w: number, h: number, intensity: number]> = [
        [-7, 7, 5, 8, 3, 5],
        [8, 2, -3, 3, 9, 4],
        [0, 3, 10, 10, 2, 2.5],
        [0, -9, 0, 14, 14, 1.4],
      ];
      for (const [x, y, z, w, hgt, k] of softboxes) {
        const panel = addEnv(new THREE.PlaneGeometry(w, hgt), new THREE.Color(k, k, k), THREE.DoubleSide);
        panel.position.set(x, y, z);
        panel.lookAt(0, 0, 0);
      }
      const envTexture = pmrem.fromScene(envScene, 0.02).texture;
      scene.environment = envTexture;
      const key = new THREE.DirectionalLight(0xffffff, 1.4);
      key.position.set(-4, 6, 8);
      const rim = new THREE.DirectionalLight(0xffffff, 2.2);
      rim.position.set(6, 2, -4);
      scene.add(key, rim);

      // Background field (opaque, so the glass has something to refract).
      const bgMaterial = new THREE.ShaderMaterial({
        uniforms: { uAspect: { value: new THREE.Vector2(1, 1) } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: BG_FRAGMENT,
        depthWrite: false,
      });
      const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMaterial);
      bg.position.z = -4;
      scene.add(bg);

      // Coin: a thin cylinder facing the camera. Groups: 0 = rim, 1/2 = faces,
      // so the rim can be denser, more saturated glass than the faces.
      const geometry = new THREE.CylinderGeometry(1, 1, 0.26, 128, 1, false);
      geometry.rotateX(Math.PI / 2);

      const glass = (color: string, attenuation: string, distance: number, thickness: number) =>
        new THREE.MeshPhysicalMaterial({
          color,
          transmission: 1,
          thickness,
          roughness: 0.06,
          ior: 1.5,
          dispersion: 4,
          attenuationColor: new THREE.Color(attenuation),
          attenuationDistance: distance,
          clearcoat: 1,
          clearcoatRoughness: 0.04,
          iridescence: 0.5,
          iridescenceIOR: 1.3,
          iridescenceThicknessRange: [120, 420],
          specularIntensity: 1,
          envMapIntensity: 1.5,
          side: THREE.DoubleSide,
        });
      const palette = {
        violet: [glass("#a796ff", "#6d4fd8", 0.55, 0.6), glass("#f7f4ff", "#9a85ff", 3.2, 0.4)],
        lime: [glass("#cdf27e", "#86b51f", 0.55, 0.6), glass("#fbffef", "#b5e05a", 3.2, 0.4)],
      };
      const materials = Object.values(palette).flat();
      const meshMaterials = {
        violet: [palette.violet[0], palette.violet[1], palette.violet[1]],
        lime: [palette.lime[0], palette.lime[1], palette.lime[1]],
      };

      const coins = TINTS.map((tint, i) => {
        const mesh = new THREE.Mesh(geometry, meshMaterials[tint]);
        mesh.userData = { rx: 0.55 + (i % 3) * 0.18, ry: i * 0.9, rz: -0.55, speed: 0.16 + (i % 4) * 0.05, phase: i * 1.37 };
        scene.add(mesh);
        return mesh;
      });
      const group = new THREE.Group();
      coins.forEach((c) => group.add(c));
      scene.add(group);

      let layout = DESKTOP;
      let viewW = 1;
      let viewH = 1;
      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        viewH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
        viewW = viewH * camera.aspect;
        const depth = camera.position.z - bg.position.z;
        const bgH = 2 * Math.tan((camera.fov * Math.PI) / 360) * depth;
        bg.scale.set(bgH * camera.aspect * 1.05, bgH * 1.05, 1);
        bgMaterial.uniforms.uAspect.value.set(camera.aspect, 1);
        layout = camera.aspect > 1.4 ? DESKTOP : MOBILE;
        const base = camera.aspect > 1.4 ? viewH * 0.115 : Math.min(viewH * 0.13, viewW * 0.13);
        coins.forEach((coin, i) => {
          const [u, v, size] = layout[i];
          coin.userData.x = (u - 0.5) * viewW;
          coin.userData.y = (0.5 - v) * viewH;
          coin.scale.setScalar(base * size || 0.0001);
          coin.visible = size > 0;
        });
      };

      const pointer = { x: 0, y: 0 };
      const onPointer = (e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      };

      const pose = (t: number) => {
        coins.forEach((coin) => {
          const d = coin.userData;
          coin.position.set(d.x, d.y + Math.sin(t * 0.7 + d.phase) * 0.07, 0);
          coin.rotation.set(d.rx + Math.sin(t * 0.45 + d.phase) * 0.18, d.ry + t * d.speed, d.rz + Math.sin(t * 0.3 + d.phase) * 0.1);
        });
        group.rotation.y += (pointer.x * 0.12 - group.rotation.y) * 0.05;
        group.rotation.x += (pointer.y * 0.08 - group.rotation.x) * 0.05;
      };

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let raf = 0;
      let visible = false;
      const clock = new THREE.Clock();
      const loop = () => {
        pose(clock.getElapsedTime());
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
      };
      const renderStill = () => {
        pose(2.4);
        renderer.render(scene, camera);
      };

      resize();
      renderStill();
      setReady(true);

      const ro = new ResizeObserver(() => {
        resize();
        if (reduced || !visible) renderStill();
      });
      ro.observe(host);
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        cancelAnimationFrame(raf);
        if (visible && !reduced) {
          clock.start();
          raf = requestAnimationFrame(loop);
        }
      });
      io.observe(host);
      if (!reduced) window.addEventListener("pointermove", onPointer, { passive: true });

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", onPointer);
        geometry.dispose();
        materials.forEach((m) => m.dispose());
        bg.geometry.dispose();
        bgMaterial.dispose();
        envTexture.dispose();
        envDisposables.forEach((d) => d.dispose());
        pmrem.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    };

    // Load three.js only when the card is about to scroll into view.
    const gate = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        gate.disconnect();
        start().catch(() => {});
      },
      { rootMargin: "400px" },
    );
    gate.observe(host);

    return () => {
      disposed = true;
      gate.disconnect();
      cleanup();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="absolute inset-0 transition-opacity duration-1000"
      style={{ opacity: ready ? 1 : 0 }}
      aria-hidden
    />
  );
}
