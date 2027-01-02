import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { objectImage } from "./palette";

/** Position dans le parcours, écrite par deck.tsx et lue à chaque image par la scène. */
export type Motion = { z: number; speed: number; x: number; y: number };
/** Un arrêt : l'objet qui sort du colis (ou rien) et le côté par lequel il s'échappe. */
export type Stage = { icon: string | null; side: -1 | 0 | 1 };
/** Place réservée à l'objet dans la page, en proportion de l'écran. */
export type Anchor = { x: number; y: number; w: number; h: number } | null;

const STRIDE = 16;
const DISTANCE = 9;
const FOV = 40;
const BOX = { w: 2.5, h: 1.5, d: 1.9 };
const TALL = 5.5;
const WIDE = 4.1;
const smooth = T.MathUtils.smoothstep;

function label() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 614;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#ff9430";
  c.fillRect(0, 0, 1024, 614);
  c.fillStyle = "#ffc566";
  c.fillRect(432, 0, 160, 96);
  c.fillStyle = c.strokeStyle = "#0a1a34";
  c.save();
  c.translate(362, 128);
  c.transform(1, 0, -0.153, 1, 0, 0);
  c.lineWidth = 17;
  c.lineCap = c.lineJoin = "round";
  c.stroke(new Path2D("M94 0H130L165 117H306M147 28H339L315 88H160M36 22H90M6 57H100M45 94H110"));
  for (const x of [190, 287]) {
    c.beginPath();
    c.arc(x, 153, 16, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  c.font = "italic 900 104px Arial";
  c.textAlign = "center";
  c.fillText("QuickShipDeals", 508, 410, 860);
  for (let i = 0; i < 57; i++) c.fillRect(724 + i * 4.25, 496, 1 + ((i * i) % 7) * 0.4, 60);
  return canvas;
}

function blob() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "#0a1a34b0");
  g.addColorStop(0.45, "#0a1a3455");
  g.addColorStop(1, "#0a1a3400");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return canvas;
}

/**
 * Le couloir de livraison : à chaque rayon, un colis QuickShipDeals s'ouvre et son objet en sort.
 * La caméra avance avec le défilement et passe entre les colis, à travers les anneaux.
 */
export async function parcels(host: HTMLElement, stages: Stage[], alive: () => boolean) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  const trash: { dispose(): void }[] = [renderer];
  const keep = <X extends { dispose(): void }>(x: X) => (trash.push(x), x);
  const dispose = () => {
    trash.reverse().forEach((x) => x.dispose());
    renderer.domElement.remove();
  };
  const scene = new T.Scene();
  const fog = new T.Fog("#ffffff", 13, 40);
  scene.fog = fog;
  const camera = new T.PerspectiveCamera(FOV, 1, 0.1, 70);
  scene.add(new T.HemisphereLight(0xffffff, 0xffe3c4, 2.1));
  const sun = new T.DirectionalLight(0xfff3dd, 2.2);
  scene.add(sun, sun.target);

  const print = keep(new T.CanvasTexture(label()));
  print.colorSpace = T.SRGBColorSpace;
  print.anisotropy = 4;
  const card = keep(new T.MeshStandardMaterial({ color: 0xff8d2b, roughness: 0.78 }));
  const inside = keep(new T.MeshStandardMaterial({ color: 0xc9661a, roughness: 0.9 }));
  const front = keep(new T.MeshStandardMaterial({ map: print, roughness: 0.78 }));
  const tape = keep(new T.MeshStandardMaterial({ color: 0xffc566, roughness: 0.55 }));
  const shade = keep(new T.CanvasTexture(blob()));
  const dark = keep(new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, fog: false }));
  const plane = keep(new T.PlaneGeometry(1, 1));
  const cube = keep(new T.BoxGeometry(1, 1, 1));
  const { w, h, d } = BOX;
  const thin = 0.045;

  const loader = new T.TextureLoader();
  const icons = [...new Set(stages.flatMap((s) => (s.icon ? [s.icon] : [])))];
  const maps = new Map(
    await Promise.all(
      icons.map(async (icon) => {
        const map = await loader.loadAsync(objectImage(icon));
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 4;
        return [icon, keep(map)] as const;
      }),
    ),
  );
  if (!alive()) {
    dispose();
    return null;
  }

  const kits = stages.map((s, index) => {
    if (!s.icon) return null;
    const kit = new T.Group();
    const tilt = new T.Group();
    kit.add(tilt);
    const wall = (material: T.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, parent: T.Object3D = tilt) => {
      const m = new T.Mesh(cube, material);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const top = -0.62;
    const mid = top - h / 2;
    wall(card, w, thin, d, 0, top - h, 0);
    wall(card, thin, h, d, -w / 2, mid, 0);
    wall(card, thin, h, d, w / 2, mid, 0);
    wall(inside, w, h, thin, 0, mid, -d / 2);
    wall(card, w, h, thin, 0, mid, d / 2);
    const face = new T.Mesh(plane, front);
    face.scale.set(w, h, 1);
    face.position.set(0, mid, d / 2 + thin / 2 + 0.004);
    tilt.add(face);
    // Quatre rabats articulés sur le bord du carton.
    const flap = (axis: "x" | "z", sign: 1 | -1) => {
      const hinge = new T.Group();
      const long = axis === "x";
      hinge.position.set(long ? 0 : sign * (w / 2), top, long ? sign * (d / 2) : 0);
      const reach = long ? d * 0.47 : w * 0.36;
      wall(card, long ? w : reach, thin, long ? reach : d, long ? 0 : (-sign * reach) / 2, 0, long ? (-sign * reach) / 2 : 0, hinge);
      if (long) wall(tape, 0.34, thin * 1.25, reach, 0, 0, (-sign * reach) / 2, hinge);
      tilt.add(hinge);
      return (open: number) => {
        if (long) hinge.rotation.x = sign * open;
        else hinge.rotation.z = -sign * open;
      };
    };
    const long = [flap("x", 1), flap("x", -1)];
    const short = [flap("z", 1), flap("z", -1)];

    // L'objet : l'image détourée, empilée pour lui donner une vraie épaisseur.
    const map = maps.get(s.icon)!;
    const object = new T.Group();
    const side = keep(new T.MeshBasicMaterial({ map, color: 0xa9a9b2, alphaTest: 0.6, fog: false }));
    const skin = keep(new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.04, fog: false }));
    for (let i = 9; i >= 0; i--) {
      const layer = new T.Mesh(plane, i ? side : skin);
      layer.scale.setScalar(3.25 - i * 0.006);
      layer.position.z = -i * 0.034;
      layer.renderOrder = i ? 1 : 2;
      object.add(layer);
    }
    tilt.add(object);
    const ground = new T.Mesh(plane, dark);
    ground.rotation.x = -Math.PI / 2;
    ground.scale.set(5.2, 4, 1);
    ground.position.y = top - h - 0.24;
    tilt.add(ground);
    kit.position.z = -index * STRIDE - DISTANCE;
    scene.add(kit);
    return { kit, tilt, object, long, short, hover: 0 };
  });

  // Anneaux franchis entre deux rayons.
  const hoop = keep(new T.TorusGeometry(4.6, 0.07, 12, 120));
  const thinHoop = keep(new T.TorusGeometry(5.3, 0.025, 8, 120));
  const rings = stages.slice(1).flatMap((_, i) =>
    [0, 1].map((k) => {
      const material = keep(new T.MeshBasicMaterial({ color: k ? 0xff7a1a : 0xffffff, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      const ring = new T.Mesh(k ? thinHoop : hoop, material);
      ring.position.z = -(i + 0.6 + k * 0.12) * STRIDE;
      scene.add(ring);
      return { ring, material, at: i };
    }),
  );

  // Petits colis en vol sur les côtés du couloir.
  const N = 30;
  const TUNNEL = 60;
  const small = new T.InstancedMesh(keep(new RoundedBoxGeometry(0.62, 0.5, 0.56, 2, 0.03)), card, N);
  const strips = new T.InstancedMesh(keep(new T.BoxGeometry(0.13, 0.512, 0.572)), tape, N);
  small.frustumCulled = strips.frustumCulled = false;
  scene.add(small, strips);
  const o = new T.Object3D();

  // Traits de vitesse, visibles seulement pendant le déplacement.
  const COUNT = 150;
  const line = new Float32Array(COUNT * 6);
  const lines = keep(new T.BufferGeometry());
  lines.setAttribute("position", new T.BufferAttribute(line, 3));
  const lineMaterial = keep(new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  const streaks = new T.LineSegments(lines, lineMaterial);
  streaks.frustumCulled = false;
  scene.add(streaks);

  let quality = Math.min(window.devicePixelRatio, 1.5);
  const size = () => {
    const cw = host.clientWidth;
    const ch = host.clientHeight;
    if (!cw || !ch) return;
    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(quality, Math.sqrt(2_000_000 / (cw * ch))));
    renderer.setSize(cw, ch, false);
  };
  size();
  await renderer.compileAsync(scene, camera);
  if (!alive()) {
    dispose();
    return null;
  }
  host.appendChild(renderer.domElement);
  const half = Math.tan(T.MathUtils.degToRad(FOV / 2)) * DISTANCE;
  let slow = 0;
  let flow = 0;

  return {
    size,
    /** Carte graphique à la peine : on réduit la définition plutôt que la fluidité. */
    pace(ms: number) {
      slow = ms > 30 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow < 24 || quality <= 0.7) return;
      slow = 0;
      quality = Math.max(0.7, quality * 0.78);
      size();
    },
    render(t: number, elapsed: number, m: Motion, anchors: Anchor[], tone: string, hovered: number) {
      const travel = Math.abs(Math.sin((m.z % 1) * Math.PI));
      fog.color.set(tone);
      camera.position.set(m.x * 0.3, 0.1 - m.y * 0.18, -m.z * STRIDE);
      camera.rotation.set(-m.y * 0.012, -m.x * 0.02, travel * 0.05 * Math.sign(m.speed || 1));
      sun.position.set(-4, 7, camera.position.z + 4);
      sun.target.position.set(0, 0, camera.position.z - DISTANCE);
      sun.target.updateMatrixWorld();

      kits.forEach((k, i) => {
        if (!k) return;
        const local = m.z - i;
        k.kit.visible = local > -0.94 && local < 0.6;
        if (!k.kit.visible) return;
        const a = anchors[i];
        const width = half * camera.aspect;
        const side = stages[i]!.side || 1;
        const near = smooth(local, -0.94, -0.1);
        const leave = smooth(local, 0.05, 0.56);
        k.hover += ((hovered === i ? 1 : 0) - k.hover) * (1 - Math.exp(-elapsed * 9));
        const fit = a ? Math.min((a.w * width * 2) / WIDE, (a.h * half * 2) / TALL) : 0.9;
        k.kit.position.x = (a?.x ?? 0) * width * (0.2 + 0.8 * near) + side * leave * 2.7;
        k.kit.position.y = ((a?.y ?? 0) * half + fit * 0.16) * (0.3 + 0.7 * near) - leave * 0.5;
        k.kit.scale.setScalar(fit * (0.25 + 0.75 * near) * (1 + k.hover * 0.05));
        k.tilt.rotation.set(0.2 + m.y * 0.07, side * -0.34 + m.x * 0.2 + (1 - near) * -side * 1.9 + leave * side * 0.8, 0);
        const open = smooth(local, -0.62, -0.16);
        const rise = smooth(local, -0.5, -0.04);
        k.long.forEach((f) => f(open * 2.35 + Math.sin(t * 1.3) * 0.03));
        k.short.forEach((f) => f(smooth(local, -0.54, -0.1) * 2.2 + Math.cos(t * 1.1) * 0.03));
        k.object.position.set(0, -1.35 + rise * (2.12 + k.hover * 0.14) + Math.sin(t * 1.25) * 0.075 * rise, 0.1);
        k.object.scale.setScalar(0.3 + 0.7 * rise);
        k.object.rotation.set(Math.sin(t * 0.8) * 0.04, side * 0.3 + (1 - rise) * 2.6 + Math.sin(t * 0.7) * 0.2 - m.x * 0.1, Math.sin(t * 0.95) * 0.03);
      });

      for (const r of rings) {
        const p = m.z - r.at;
        r.ring.visible = p > 0.03 && p < 0.97;
        if (!r.ring.visible) continue;
        r.material.opacity = Math.sin(p * Math.PI) ** 1.4 * 0.95;
        r.ring.rotation.z = t * 0.2;
      }

      flow += elapsed * 0.35;
      const from = camera.position.z;
      for (let i = 0; i < N; i++) {
        const a = i * 2.4;
        const out = Math.cos(a) < 0 ? -1 : 1;
        const z = ((((i / N) * TUNNEL + flow - from) % TUNNEL) + TUNNEL) % TUNNEL;
        const deep = TUNNEL - z;
        o.position.set(out * (5.6 + (i % 5) * 0.8 + deep * 0.36 + Math.max(0, camera.aspect - 1) * 1.6), Math.sin(a * 1.7) * (2.6 + deep * 0.1) + Math.sin(t + i) * 0.12, from - deep + 3);
        o.rotation.set(t * 0.2 + i, t * 0.16 + i * 2, i);
        o.scale.setScalar(0.75 + (i % 3) * 0.3);
        o.updateMatrix();
        small.setMatrixAt(i, o.matrix);
        strips.setMatrixAt(i, o.matrix);
      }
      small.instanceMatrix.needsUpdate = strips.instanceMatrix.needsUpdate = true;

      lineMaterial.opacity = travel * 0.75;
      streaks.visible = travel > 0.02;
      if (streaks.visible) {
        const stretch = 0.4 + travel * 3.4;
        for (let i = 0; i < COUNT; i++) {
          const a = i * 2.39996;
          const r = 2.6 + ((i * 7919) % 1000) / 95;
          const z = from - ((((i * 104729) % 1000) / 26 + from * 0.6) % 38 + 38) % 38;
          line.set([Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * r, Math.sin(a) * r, z - stretch], i * 6);
        }
        lines.attributes.position!.needsUpdate = true;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      small.dispose();
      strips.dispose();
      dispose();
    },
  };
}
