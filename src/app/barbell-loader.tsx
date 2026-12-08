"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Plate = { kg: number; color: string; ink: string; /** metres */ radius: number; thickness: number };

/** Competition colours. */
export const COMPETITION_PLATES: Plate[] = [
  { kg: 25, color: "#d3202e", ink: "#ffffff", radius: 0.225, thickness: 0.062 },
  { kg: 20, color: "#1c4fd6", ink: "#ffffff", radius: 0.225, thickness: 0.053 },
  { kg: 15, color: "#f7bd00", ink: "#17191d", radius: 0.225, thickness: 0.044 },
  { kg: 10, color: "#0c8a4a", ink: "#ffffff", radius: 0.225, thickness: 0.036 },
  { kg: 5, color: "#f1f3f4", ink: "#17191d", radius: 0.135, thickness: 0.028 },
];

export interface BarbellLoaderProps {
  /** Headline, one entry per line. It gets wider and heavier with the load. */
  lines?: string[];
  /** Short name printed on every plate. */
  brand?: string;
  /** Plates on each side at first paint, inside to outside. */
  defaultLoad?: number[];
  plates?: Plate[];
  barWeight?: number;
  /** Page colour when the bar is empty. */
  emptyColor?: string;
  /** Plays a short routine until somebody touches it. */
  autoPlay?: boolean;
  onChange?: (totalKg: number, perSide: number[]) => void;
  className?: string;
}

type Loaded = { id: number; kg: number };
type Wave = { id: number; color: string; x: number; y: number };
type SceneApi = { sync: (l: Loaded[]) => void; hold: (on: boolean) => void; origin: () => { x: number; y: number }; dispose: () => void };

const FONT = "Anybody";

const INK = "#17191d";
const COLLAR = 0.655; // centre of the bar to the inner collar
const SEAT = 0.015; // collar to the first plate
const SLEEVE = 0.385; // room for plates on one side

export function BarbellLoader({ lines = ["Add", "weight"], brand = "GYM", defaultLoad = [25, 20], plates = COMPETITION_PLATES, barWeight = 20, emptyColor = "#c3c9cf", autoPlay = false, onChange, className = "" }: BarbellLoaderProps) {
  const plateOf = useCallback((kg: number) => plates.find((p) => p.kg === kg) ?? plates[0], [plates]);
  const [load, setLoad] = useState<Loaded[]>(() => defaultLoad.map((kg, id) => ({ id, kg })));
  const [landed, setLanded] = useState(load); // what has actually hit the collar
  const [base, setBase] = useState(() => (defaultLoad.length ? plateOf(defaultLoad[defaultLoad.length - 1]).color : emptyColor));
  const [waves, setWaves] = useState<Wave[]>([]);
  const [lifting, setLifting] = useState(false);
  const [touched, setTouched] = useState(false);
  const [tall, setTall] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneApi | null>(null);
  const ids = useRef(100);
  const live = useRef(load);
  useEffect(() => { live.current = load; }, [load]);

  const land = useCallback(() => setLanded(live.current), []);

  // Beside the bar the headline grows mostly in weight. Above it, on phones, there is room to go wide.
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setTall(e.contentRect.width / e.contentRect.height < 0.8));
    ro.observe(host.current!);
    return () => ro.disconnect();
  }, []);

  // 3D scene
  useEffect(() => {
    scene.current = createScene(host.current!, live.current, { brand, plateOf, onHit: land });
    return () => { scene.current?.dispose(); scene.current = null; };
  }, [brand, plateOf, land]);

  useEffect(() => {
    scene.current?.sync(load);
    if (load.length < landed.length || !scene.current) { land(); return; }
    const t = setTimeout(land, 700); // never wait on the animation alone
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const perSide = landed.map((p) => p.kg);
  const total = barWeight + 2 * perSide.reduce((a, b) => a + b, 0);
  const outer = landed.length ? plateOf(perSide[perSide.length - 1]) : { color: emptyColor, ink: INK };

  // The outer plate's colour spreads from the bar across the whole section.
  const shown = useRef(outer.color);
  useEffect(() => {
    onChange?.(total, perSide);
    if (shown.current === outer.color) return;
    shown.current = outer.color;
    setWaves((w) => [...w, { id: ids.current++, color: outer.color, ...(scene.current?.origin() ?? { x: 50, y: 50 }) }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed]);

  const fits = (kg: number, current = load) => current.reduce((a, p) => a + plateOf(p.kg).thickness + 0.002, plateOf(kg).thickness) <= SLEEVE;
  const add = (kg: number) => { const item = { id: ids.current++, kg }; setLoad(current => fits(kg, current) ? [...current, item] : current); };
  const nextKg = load.at(-1)?.kg ?? plates.at(-1)?.kg ?? 5;
  const remove = () => setLoad((l) => l.slice(0, -1));
  const lift = (on: boolean) => { setLifting(on); scene.current?.hold(on); };

  // Showcase routine. The first touch or key press hands over control.
  const act = useRef({ add, remove, lift });
  useEffect(() => { act.current = { add, remove, lift }; });
  useEffect(() => {
    if (!autoPlay || touched || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { current: a } = act;
    const steps: [number, () => void][] = [
      [900, () => act.current.add(15)],
      [800, () => act.current.add(10)],
      [800, () => act.current.add(5)],
      [850, () => act.current.lift(true)],
      [1100, () => act.current.lift(false)],
    ];
    let index = 0;
    let timer = 0;
    const next = () => {
      const step = steps[index++];
      if (!step) return;
      timer = window.setTimeout(() => { step[1](); next(); }, step[0]);
    };
    next();
    return () => { clearTimeout(timer); a.lift(false); };
  }, [autoPlay, touched]);

  const k = Math.min(1, (total - barWeight) / 230);
  const type = { fontVariationSettings: `"wdth" ${Math.round(62 + k * (tall ? 68 : 36))}, "wght" ${Math.round(320 + k * 580)}` };
  const round = "barbell-weight-button";

  return (
    <section
      onPointerDownCapture={() => setTouched(true)}
      onKeyDownCapture={() => setTouched(true)}
      className={`barbell-showcase ${className}`}
      style={{ backgroundColor: base, color: outer.ink, transition: "color .25s .08s", containerType: "size", fontFamily: `${FONT}, "Arial Black", system-ui, sans-serif` }}
    >

      {waves.map((w) => <ColorWave key={w.id} wave={w} onDone={() => { setBase(w.color); setWaves((all) => all.filter((x) => x.id > w.id)); }} />)}

      {!!lines.length && <h2 className="barbell-headline" style={{ fontSize: tall ? "min(18.4cqw, 17cqh)" : "min(15cqw, 27cqh)" }}>
        {lines.map((l) => <span key={l} className="barbell-headline-line" style={{ ...type, transition: "font-variation-settings .6s cubic-bezier(.2,1.5,.35,1)" }}>{l}</span>)}
      </h2>}

      <div ref={host} className="barbell-canvas" aria-hidden />

      <div className="barbell-static" aria-hidden="true"><span>GYM</span></div>
      <div className="barbell-controls">
        <p className="barbell-total" aria-live="polite">
          <span className="barbell-kilos" style={{ fontVariationSettings: '"wdth" 120, "wght" 850' }}>{total} kg</span>
          <span className="barbell-pounds" style={{ fontVariationSettings: '"wdth" 95, "wght" 550' }}>{Math.round(total * 2.2046)} lb</span>
        </p>
        <div className="barbell-buttons" role="group" aria-label="Load the bar">
          {plates.map((p) => (
            <button key={p.kg} type="button" onClick={() => add(p.kg)} disabled={!fits(p.kg)} aria-label={`Add a ${p.kg} kilo plate to each side`} className={`${round}`} style={{ background: p.color, color: p.ink }}>{p.kg}</button>
          ))}
          <button type="button" onClick={remove} disabled={!load.length} aria-label="Take one plate off each side" className={`${round} barbell-remove`}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><path d="M2 9h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
          </button>
          <span className="barbell-lift-group">
          <button
            type="button"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); lift(true); }}
            onPointerUp={() => lift(false)}
            onPointerCancel={() => lift(false)}
            onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); lift(true); } }}
            onKeyUp={() => lift(false)}
            onBlur={() => lift(false)}
            onContextMenu={(e) => e.preventDefault()}
            className={`barbell-lift ${lifting ? "is-lifting" : ""}`}
            style={{ background: INK, color: "#fff", fontVariationSettings: '"wdth" 105, "wght" 750' }}
          >
            {lifting ? "Let go" : "Hold to lift"}
          </button>
            <button type="button" className="barbell-add-next" disabled={!fits(nextKg)} onClick={() => add(nextKg)} aria-label={`Add a ${nextKg} kilogram plate to each side`} title={`Add ${nextKg} kg per side`}>+</button>
          </span>
        </div>
      </div>
    </section>
  );
}

function ColorWave({ wave, onDone }: { wave: Wave; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  const at = useMemo(() => `${wave.x}% ${wave.y}%`, [wave.x, wave.y]);
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = ref.current!.animate([{ clipPath: `circle(0% at ${at})` }, { clipPath: `circle(150% at ${at})` }], { duration: still ? 1 : 720, easing: "cubic-bezier(.3,.1,.2,1)", fill: "forwards" });
    a.onfinish = () => done.current();
    return () => a.cancel();
  }, [at]);
  return <div ref={ref} className="barbell-wave" style={{ background: wave.color, clipPath: `circle(0% at ${at})` }} aria-hidden />;
}

/* ------------------------------------------------------------------ scene */

function paintFace(c: HTMLCanvasElement, p: Plate, brand: string) {
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = p.color;
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = p.ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const arc = (text: string, mid: number, size: number, dir: 1 | -1) => {
    g.font = `900 ${size}px ${FONT}, "Arial Black", sans-serif`;
    const w = [...text].map((ch) => (g.measureText(ch).width + size * 0.1) / 352);
    let a = mid - (dir * w.reduce((x, y) => x + y, 0)) / 2;
    [...text].forEach((ch, i) => {
      a += (dir * w[i]) / 2;
      g.save();
      g.translate(512 + Math.cos(a) * 352, 512 + Math.sin(a) * 352);
      g.rotate(a + (dir * Math.PI) / 2);
      g.fillText(ch, 0, 0);
      g.restore();
      a += (dir * w[i]) / 2;
    });
  };
  arc(brand, -Math.PI / 2, 178, 1);
  arc(`${p.kg} KG`, Math.PI / 2, 150, -1);
}

function buildPlate(p: Plate, brand: string) {
  const { radius: R, thickness: T } = p;
  const h = T / 2, rim = R * 0.86, hub = Math.min(0.062, R * 0.36), recess = h * 0.62;
  const half = [[0.026, recess], [hub + 0.006, recess], [rim - 0.006, recess], [rim, h * 0.95], [rim + 0.006, h], [R - 0.009, h], [R - 0.003, h - 0.003], [R, h - 0.009]];
  const profile = [...half, ...half.map(([r, y]) => [r, -y]).reverse()].map(([r, y]) => new THREE.Vector2(r, y));
  const canvas = document.createElement("canvas");
  paintFace(canvas, p, brand);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const rubber = { roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.45 };
  const body = new THREE.LatheGeometry(profile, 128).rotateZ(-Math.PI / 2);
  const face = new THREE.RingGeometry(hub, rim - 0.006, 96).rotateY(Math.PI / 2).translate(recess + 0.0006, 0, 0);
  const d = T * 0.41; // steel hub, with a hole for the sleeve
  const disc = new THREE.LatheGeometry([[0.0255, -d], [0.0255, d], [hub, d], [hub, -d], [0.0255, -d]].map(([r, y]) => new THREE.Vector2(r, y)), 64).rotateZ(-Math.PI / 2);
  disc.computeVertexNormals();
  const group = new THREE.Group();
  const parts: [THREE.BufferGeometry, THREE.Material][] = [
    [body, new THREE.MeshPhysicalMaterial({ color: p.color, side: THREE.DoubleSide, ...rubber })],
    [face, new THREE.MeshPhysicalMaterial({ map, ...rubber })],
    [disc, new THREE.MeshStandardMaterial({ color: "#d4d8dd", metalness: 1, roughness: 0.24, side: THREE.DoubleSide, flatShading: false })],
  ];
  for (const [geo, mat] of parts) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  return { group, repaint: () => { paintFace(canvas, p, brand); map.needsUpdate = true; } };
}

function createScene(el: HTMLElement, start: Loaded[], o: { brand: string; plateOf: (kg: number) => Plate; onHit: () => void }): SceneApi | null {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.03);
  room.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.72;
  const key = new THREE.DirectionalLight("#ffffff", 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 9;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.6, bottom: -1.6, near: 0.5, far: 8 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.26 }));
  floor.receiveShadow = true;
  scene.add(key, floor);

  /* Bar: a shaft that can bend, and two ends that carry the plates. */
  const chrome = new THREE.MeshStandardMaterial({ color: "#e3e6ea", metalness: 1, roughness: 0.2 });
  const knurl = new THREE.MeshStandardMaterial({ color: "#aab0b8", metalness: 1, roughness: 0.46 });
  const rod = (r: number, len: number, x: number, mat: THREE.Material, seg = 1) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 48, seg).rotateZ(Math.PI / 2).translate(x, 0, 0), mat);
    m.castShadow = true;
    return m;
  };
  const bar = new THREE.Group();
  const shaft = [rod(0.014, COLLAR * 2, 0, chrome, 40), rod(0.0146, 0.42, 0.4, knurl, 14), rod(0.0146, 0.42, -0.4, knurl, 14)];
  const rest = shaft.map((m) => Float32Array.from(m.geometry.attributes.position.array));
  const ends = [1, -1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.x = side * COLLAR;
    const spin = new THREE.Group();
    if (side < 0) spin.rotation.y = Math.PI;
    const roll = new THREE.Group();
    roll.add(rod(0.0385, 0.026, 0, chrome), rod(0.025, 0.43, 0.23, chrome), rod(0.0215, 0.006, 0.448, knurl));
    spin.add(roll);
    hinge.add(spin);
    bar.add(hinge);
    return { side, hinge, roll };
  });
  bar.add(...shaft);
  scene.add(bar);

  /* Chalk */
  const N = 90;
  const dustPos = new Float32Array(N * 3).fill(-9);
  const dustVel = new Float32Array(N * 3);
  const dot = document.createElement("canvas");
  dot.width = dot.height = 64;
  const dg = dot.getContext("2d")!;
  const grad = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,.9)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 64, 64);
  const dustMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: 0.045, transparent: true, depthWrite: false, opacity: 0 });
  const dustGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);
  let dustLife = 0;
  const puff = (x: number, y: number, power: number, ring: number) => {
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = ring * (0.7 + Math.random() * 0.5), s = power * (0.3 + Math.random());
      const flat = ring > 0.1;
      dustPos.set([x + (flat ? Math.cos(a) * r * 0.5 : Math.random() * 0.02), y + (flat ? Math.random() * 0.02 : Math.sin(a) * r), flat ? Math.sin(a) * r : Math.cos(a) * r], i * 3);
      dustVel.set([(flat ? Math.cos(a) : Math.random() * 0.6) * s, (flat ? 0.35 + Math.random() * 0.4 : Math.sin(a)) * s, (flat ? Math.sin(a) : Math.cos(a)) * s], i * 3);
    }
    dustLife = 1;
  };

  type Item = { id: number; kg: number; pair: THREE.Group[]; x: number; v: number; target: number; leaving: boolean; hit: boolean };
  const items: Item[] = [];
  const protos = new Map<number, ReturnType<typeof buildPlate>>();
  const proto = (kg: number) => { if (!protos.has(kg)) protos.set(kg, buildPlate(o.plateOf(kg), o.brand)); return protos.get(kg)!.group; };

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  let roll = 0.12, rollV = 0, seat = -1, up = 0, upV = 0, held = false, sag = 0, sagV = 0, shake = 0;
  let frame = 0, last = 0, first = true, visible = true, lookY = 0.22, clock = 0;

  const heaviness = () => Math.min(1, items.reduce((a, i) => a + (i.leaving ? 0 : i.kg), 0) / 115);

  const sync = (list: Loaded[]) => {
    let x = SEAT;
    const asleep = !visible || document.hidden; // nobody is watching, so skip the animation
    for (const it of items) if (!it.leaving && !list.some((p) => p.id === it.id)) { it.leaving = true; it.target += 1.5; if (asleep) it.x = 2; }
    for (const p of list) {
      const t = o.plateOf(p.kg).thickness;
      const target = x + t / 2;
      x += t + 0.002;
      let it = items.find((i) => i.id === p.id && !i.leaving);
      if (!it) {
        const pair = ends.map((e) => { const g = proto(p.kg).clone(); e.roll.add(g); return g; });
        const ready = first || still || asleep;
        it = { id: p.id, kg: p.kg, pair, x: ready ? target : Math.max(0.95, ...items.filter((i) => !i.leaving).map((i) => i.x + 0.07)), v: ready ? 0 : -1.2, target, leaving: false, hit: ready };
        if (ready && !first) o.onHit();
        items.push(it);
      }
      it.target = target;
    }
    first = false;
    wake();
  };

  const step = (dt: number) => {
    let busy = held;
    clock += dt;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (still) it.x = it.target;
      it.v += ((it.target - it.x) * 120 - it.v * 15) * dt;
      it.x += it.v * dt;
      if (!it.leaving && it.x < it.target) {
        it.x = it.target;
        if (!it.hit) {
          it.hit = true;
          rollV += it.v * 0.14;
          sagV += up > 0.01 ? it.kg * 0.02 : 0;
          shake = Math.max(shake, 0.25 + it.kg / 60);
          puff(COLLAR + it.target + 0.02, bar.position.y, 0.5, 0.05);
          o.onHit();
        }
        it.v *= -0.16;
      }
      for (const g of it.pair) g.position.x = it.x;
      if (it.leaving && it.x > 1.4) { ends.forEach((e, k) => e.roll.remove(it.pair[k])); items.splice(i, 1); }
      else if (Math.abs(it.v) > 0.001 || Math.abs(it.target - it.x) > 0.0005) busy = true;
    }

    // Rest height follows the biggest plate on the bar.
    const want = Math.max(0.04, ...items.filter((i) => !i.leaving).map((i) => o.plateOf(i.kg).radius));
    seat = seat < 0 || still ? want : seat + (want - seat) * (1 - Math.exp(-14 * dt));
    if (Math.abs(want - seat) > 0.0005) busy = true;

    const heavy = heaviness();
    if (held) {
      const speed = 0.62 - heavy * 0.36;
      upV += (Math.min(speed, (0.27 - up) * 5) - upV) * (1 - Math.exp(-9 * dt));
      up = Math.max(0, up + upV * dt);
    } else if (up > 0 || upV > 0) {
      upV -= 6.5 * dt;
      up += upV * dt;
      if (up <= 0) {
        up = 0;
        const force = -upV;
        if (force > 0.35) {
          shake = Math.max(shake, force * (0.5 + heavy * 0.7));
          sagV -= force * (0.2 + heavy * 0.4);
          rollV -= force * 0.3;
          puff(COLLAR + 0.1, 0.01, 0.35 + force * 0.35, 0.16);
        }
        upV = force > 0.3 ? force * 0.34 : 0;
      }
      busy = true;
    }

    // The shaft bends under load and whips when the weight moves.
    const bend = up > 0.002 ? 0.004 + heavy * 0.05 : 0;
    sagV += ((bend - sag) * 420 - sagV * 9) * dt;
    sag += sagV * dt;
    if (Math.abs(sagV) > 0.002 || Math.abs(bend - sag) > 0.0004) busy = true;

    roll += rollV * dt;
    rollV *= Math.exp(-2.4 * dt);
    if (Math.abs(rollV) > 0.003) busy = true;

    shake *= Math.exp(-9 * dt);
    if (shake > 0.004) busy = true;

    if (dustLife > 0) {
      dustLife = Math.max(0, dustLife - dt * 1.1);
      for (let i = 0; i < N * 3; i++) { dustVel[i] *= Math.exp(-3.4 * dt); dustPos[i] += dustVel[i] * dt; }
      dustGeo.attributes.position.needsUpdate = true;
      dustMat.opacity = dustLife * dustLife * 0.6;
      dustMat.size = 0.05 + (1 - dustLife) * 0.09;
      busy = true;
    }
    return busy;
  };

  const pose = () => {
    bar.position.y = seat + up + (up > 0.002 ? sag : 0);
    shaft.forEach((m, i) => {
      const a = m.geometry.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < a.count; j++) a.setY(j, rest[i][j * 3 + 1] - sag * (rest[i][j * 3] / COLLAR) ** 2);
      a.needsUpdate = true;
    });
    for (const e of ends) {
      e.hinge.position.y = -sag;
      e.hinge.rotation.z = (-e.side * 2 * sag) / COLLAR;
      e.roll.rotation.x = roll * e.side;
    }
    lookY = 0.22 + up * 0.45;
    camera.lookAt(0.30, lookY + Math.sin(clock * 70) * shake * 0.011, Math.cos(clock * 57) * shake * 0.006);
    renderer.render(scene, camera);
  };

  const tick = (now: number) => {
    const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
    last = now;
    let busy = false;
    for (let i = 0; i < 4; i++) busy = step(dt / 4) || busy;
    pose();
    frame = busy && visible ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    const phone = w / h < 0.8, square = !phone && w / h < 1.15;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.set(phone ? 3 : 2.75, phone ? 0.72 : 0.6, phone ? 1.75 : -1.55);
    key.position.set(2.6, 3.2, phone ? 1.5 : -1.1);
    camera.fov = phone ? 36 * Math.max(1, (0.5 * h) / w) : square ? 30 : w / h < 1.5 ? 23 : 20;
    camera.setViewOffset(w, h, 0, -h * 0.08, w, h);
    camera.updateProjectionMatrix();
    pose();
  };

  let dragX: number | null = null;
  const down = (e: PointerEvent) => { dragX = e.clientX; };
  const move = (e: PointerEvent) => {
    if (dragX === null) return;
    rollV = THREE.MathUtils.clamp(rollV + (e.clientX - dragX) * 0.03, -9, 9);
    dragX = e.clientX;
    wake();
  };
  const drop = () => { dragX = null; };
  el.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", drop);
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
  io.observe(el);

  sync(start);
  step(0.001);
  resize();
  let alive = true;
  document.fonts?.load(`900 100px ${FONT}`).then(() => { if (alive) { protos.forEach((p) => p.repaint()); wake(); } }).catch(() => {});

  return {
    sync,
    hold: (on) => { if (held !== on) { held = on && !still; wake(); } },
    origin: () => { const v = new THREE.Vector3(COLLAR + 0.12, bar.position.y, 0).project(camera); return { x: (v.x + 1) * 50, y: (1 - v.y) * 50 }; },
    dispose: () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      scene.traverse((n) => { const m = n as THREE.Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() : []) x.dispose(); });
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export default BarbellLoader;



