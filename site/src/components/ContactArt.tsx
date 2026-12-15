"use client";

import { useEffect, useRef } from "react";

// The clouds are an illustration of two populations. Their alignment is the
// measured share of routes completed; the two paths inside them encode measured
// directions. The receiver can even double back on its first step.
const POINTS = 720;
const LINKS = 18;

function rand(seed: number) {
  let a = seed * 2654435761 >>> 0;
  return () => ((a = a + 0x6d2b79f5 >>> 0, a = Math.imul(a ^ a >>> 15, a | 1), a ^= a + Math.imul(a ^ a >>> 7, a | 61), (a ^ a >>> 14) >>> 0) / 4294967296);
}

// A shell of points: a sphere bent by the seed so each world looks its own.
function cloud(seed: number) {
  const r = rand(seed), out = new Float32Array(POINTS * 3), wild = new Float32Array(POINTS * 3);
  for (let i = 0; i < POINTS; i++) {
    const y = 1 - 2 * (i + .5) / POINTS, ring = Math.sqrt(1 - y * y), a = i * 2.399963;
    const bend = 1 + .16 * Math.sin(3 * a + seed) * ring + .08 * Math.cos(5 * y + seed);
    out.set([Math.cos(a) * ring * bend, y * bend, Math.sin(a) * ring * bend], i * 3);
    const t = r() * Math.PI * 2, z = r() * 2 - 1, q = Math.sqrt(1 - z * z), d = .55 + r() * .6;
    wild.set([Math.cos(t) * q * d, z * d * .92, Math.sin(t) * q * d], i * 3);
  }
  return { out, wild };
}

// Tokens resolve to lab() colors, which WebGL can't read: let a canvas turn them into sRGB.
function rgb(css: string) {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = css;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${g},${b})`;
}

function Scene({ seed, align, match }: { seed: number; align: number; match: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const target = useRef(align);
  const tone = useRef(match);
  const redraw = useRef(() => {});
  target.current = align;
  tone.current = match;
  useEffect(() => {
    let stop = false, cleanup = () => {};
    import("three").then(THREE => {
      const el = host.current;
      if (stop || !el) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 600 / 252, .1, 50);
      camera.position.set(0, .35, 7.4);
      camera.lookAt(0, 0, 0);
      const { out, wild } = cloud(seed);
      const left = new THREE.BufferGeometry(), right = new THREE.BufferGeometry();
      left.setAttribute("position", new THREE.BufferAttribute(out, 3));
      const moving = new Float32Array(POINTS * 3);
      right.setAttribute("position", new THREE.BufferAttribute(moving, 3));
      const dotA = new THREE.PointsMaterial({ size: .042, transparent: true, opacity: .9 });
      const dotB = new THREE.PointsMaterial({ size: .042, transparent: true, opacity: .9 });
      const A = new THREE.Points(left, dotA), B = new THREE.Points(right, dotB);
      A.position.x = -2.36; B.position.x = 2.36;
      A.scale.setScalar(1.25); B.scale.setScalar(1.25);
      const linkGeo = new THREE.BufferGeometry();
      const ends = new Float32Array(LINKS * 6);
      linkGeo.setAttribute("position", new THREE.BufferAttribute(ends, 3));
      const linkMat = new THREE.LineBasicMaterial({ transparent: true, opacity: .4 });
      const links = new THREE.LineSegments(linkGeo, linkMat);
      scene.add(A, B, links);
      const picks = Array.from({ length: LINKS }, (_, i) => Math.floor((i + .5) * POINTS / LINKS));
      const colors = () => {
        const css = getComputedStyle(probe.current!), key = css.color + css.borderTopColor + tone.current;
        if (key === painted) return;
        painted = key;
        const teal = rgb(css.color), warn = rgb(css.borderTopColor);
        dotA.color.setStyle(teal);
        dotB.color.setStyle(tone.current ? teal : warn);
        linkMat.color.setStyle(tone.current ? teal : warn);
      };
      const size = () => {
        const w = el.clientWidth, h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let painted = "", shown = still ? target.current : 0, spin = .5, frame = 0;
      const v = new THREE.Vector3();
      const draw = () => {
        shown += (target.current - shown) * (still ? 1 : .08);
        const k = shown * shown * (3 - 2 * shown);
        for (let i = 0; i < POINTS * 3; i += 3) {
          // B's aligned shape is A's mirror, so a matched pair faces each other.
          moving[i] = wild[i] + (-out[i] - wild[i]) * k;
          moving[i + 1] = wild[i + 1] + (out[i + 1] - wild[i + 1]) * k;
          moving[i + 2] = wild[i + 2] + (out[i + 2] - wild[i + 2]) * k;
        }
        right.attributes.position.needsUpdate = true;
        A.rotation.y = spin; B.rotation.y = -spin;
        A.updateMatrixWorld(); B.updateMatrixWorld();
        picks.forEach((p, n) => {
          v.fromArray(out, p * 3).applyMatrix4(A.matrixWorld).toArray(ends, n * 6);
          v.fromArray(moving, p * 3).applyMatrix4(B.matrixWorld).toArray(ends, n * 6 + 3);
        });
        linkGeo.attributes.position.needsUpdate = true;
        colors();
        renderer.render(scene, camera);
      };
      redraw.current = draw;
      const tick = () => { spin += .0025; draw(); frame = requestAnimationFrame(tick); };
      const seen = new IntersectionObserver(([e]) => {
        cancelAnimationFrame(frame);
        if (e.isIntersecting && !still) tick(); else draw();
      });
      const resize = new ResizeObserver(() => { size(); draw(); });
      const theme = new MutationObserver(draw);
      size();
      seen.observe(el); resize.observe(el);
      theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      cleanup = () => {
        cancelAnimationFrame(frame); seen.disconnect(); resize.disconnect(); theme.disconnect();
        [left, right, linkGeo, dotA, dotB, linkMat].forEach(x => x.dispose());
        renderer.dispose(); renderer.domElement.remove();
      };
    });
    return () => { stop = true; cleanup(); };
  }, [seed]);
  useEffect(() => redraw.current(), [align, match]);
  return <div ref={host} className="absolute inset-0 [&>canvas]:block [&>canvas]:size-full">
    <span ref={probe} className="hidden border-warn text-brand-text" />
  </div>;
}

function Route({ x, path, tone }: { x: number; path: number[]; tone: string }) {
  const points = [[0, 0]];
  for (const step of path) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][step];
    const [u, v] = points.at(-1)!;
    points.push([u + dx * 32, v + dy * 32]);
  }
  const mid = (k: number) => (Math.min(...points.map(p => p[k])) + Math.max(...points.map(p => p[k]))) / 2;
  const [endX, endY] = points[2];
  const back = endX === 0 && endY === 0;
  return (
    <g transform={`translate(${x-mid(0)} ${126-mid(1)})`} fill="none" stroke={tone} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      <g transform={back ? `rotate(${90 * path[0]})` : undefined}>
        <circle cx={back ? -7 : 0} r="4" fill={tone} />
        <path d={back ? "M-7 0 V-25 Q-7 -32 0 -32 Q7 -32 7 -25 V0" : "M" + points.map(p => p.join(" ")).join(" L")} />
        <path transform={back ? "translate(7 0) rotate(180)" : `translate(${endX} ${endY}) rotate(${90 * path[1]})`} d="M-9 9 0 0 9 9" />
      </g>
    </g>
  );
}

export default function ContactArt({ path, seed, align }: {
  path: number[]; seed: number; align: number;
}) {
  const match = path[0] === 3 && path[1] === 0;
  const ink = "var(--accent-text)";
  const tone = match ? ink : "var(--state-warning)";
  return (
    <div aria-hidden="true" className="relative aspect-[600/252]">
      <Scene seed={seed} align={align} match={match} />
      <svg className="absolute inset-0 size-full" viewBox="0 0 600 252" fill="none">
        <Route x={150} path={[3, 0]} tone={ink} />
        <Route x={450} path={path} tone={tone} />
      </svg>
    </div>
  );
}
