import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// A physical model with a separate gimbal for the parcel and four independent motors.
export function courier(host: HTMLElement) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(29, 1, 0.1, 50);
  const craft = new T.Group(),
    cargo = new T.Group();
  scene.add(craft);
  craft.add(cargo);
  const rotors: T.Group[] = [];
  const paint = (color: number, roughness = 0.4, metalness = 0.06) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const enamel = paint(0xfafafa, 0.26),
    orange = paint(0xff6606, 0.32);
  const rubber = paint(0x12213a),
    dark = paint(0x081120, 0.25, 0.26),
    steel = paint(0x71819b, 0.29, 0.45);
  const visor = paint(0x071429, 0.17, 0.3);
  const light = new T.MeshBasicMaterial({ color: 0xcaffff });
  const led = new T.MeshBasicMaterial({ color: 0x28d9ff });
  const box = (
    parent: T.Object3D,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.035,
  ) => {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, r > 0.1 ? 6 : 2, r), mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  function cylinder(
    parent: T.Object3D,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    bottom = r,
  ) {
    const mesh = new T.Mesh(new T.CylinderGeometry(r, bottom, h, 36), mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function strut(parent: T.Object3D, mat: T.Material, a: T.Vector3, b: T.Vector3, r: number) {
    const mid = a.clone().lerp(b, 0.5);
    cylinder(parent, mat, mid.x, mid.y, mid.z, r, a.distanceTo(b)).quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
  }

  // Ceramic shell, recessed optical bar, running lights, vents, rotor arms.
  box(craft, rubber, 0, 0.51, 0, 2.38, 0.47, 1.63, 0.22);
  box(craft, orange, 0, 0.69, 0, 2.6, 0.6, 1.73, 0.27);
  box(craft, enamel, 0, 0.9, 0, 2.64, 0.77, 1.8, 0.36);
  box(craft, visor, 0, 0.84, 0.662, 2.15, 0.569, 0.59, 0.278);
  box(craft, dark, 0, 0.826, 0.76, 1.91, 0.467, 0.447, 0.215);
  box(craft, steel, 0, 1.271, 0, 1.23, 0.045, 0.58, 0.022);
  for (const side of [-1, 1]) {
    const x = side * 2.08;
    box(craft, led, 0.492 * side, 0.833, 0.98, 0.343, 0.087, 0.038, 0.019).rotation.z = 0.13 * side;
    box(craft, light, 0.492 * side, 0.838, 1, 0.305, 0.039, 0.013, 0.006).rotation.z = 0.13 * side;
    for (let i = 0; i < 4; i++)
      box(craft, rubber, side * 1.319, 0.898, -0.345 + i * 0.117, 0.025, 0.173, 0.047, 0.012).rotation.x = 0.31;
    for (const dir of [-1, 1]) {
      const z = dir * 1.175;
      const arm = box(craft, enamel, side * 1.437, 0.892, dir * 0.8, 1.64, 0.253, 0.34, 0.12);
      arm.rotation.y = -side * dir * 0.545;
      arm.rotation.z = side * 0.14;
      cylinder(craft, dark, x, 0.869, z, 0.199, 0.27, 0.12);
      cylinder(craft, orange, x, 1.031, z, 0.244, 0.268, 0.227);
      cylinder(craft, enamel, x, 1.176, z, 0.244, 0.055);
      cylinder(craft, rubber, x, 1.249, z, 0.164, 0.108, 0.207);
      const rotor = new T.Group();
      rotor.position.set(x, 1.31, z);
      craft.add(rotor);
      rotors.push(rotor);
      cylinder(rotor, dark, 0, 0.018, 0, 0.087, 0.132, 0.135);
      cylinder(rotor, orange, 0, 0.099, 0, 0.054, 0.03, 0.086);
      for (const s of [-1, 1]) {
        const blade = box(rotor, rubber, s * 0.586, 0, 0, 1.061, 0.049, 0.153, 0.023);
        blade.rotation.x = 0.21 * s;
        box(rotor, orange, s * 1.058, 0, 0, 0.06, 0.052, 0.155, 0.018).rotation.x = 0.21 * s;
      }
      const film = new T.Mesh(
        new T.CircleGeometry(1.115, 64),
        new T.MeshBasicMaterial({
          color: 0x385072,
          opacity: 0.105,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      film.rotation.x = -Math.PI * 0.5;
      rotor.add(film);
      strut(
        cargo,
        rubber,
        new T.Vector3(0.69 * side, 0.37, 0.45 * dir),
        new T.Vector3(0.968 * side, -0.11, 0.659 * dir),
        0.042,
      );
    }
  }
  const lens = cylinder(craft, steel, 0, 0.817, 0.988, 0.102, 0.049);
  lens.rotation.x = Math.PI / 2;
  cylinder(craft, dark, 0, 0.817, 1.014, 0.078, 0.024).rotation.x = Math.PI / 2;
  cylinder(craft, led, -0.016, 0.841, 1.029, 0.024, 0.009).rotation.x = Math.PI / 2;

  // Screen-printed packaging. The label is drawn locally, with no tracking identifier.
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 720;
  const ctx = canvas.getContext("2d")!;
  const ink = "#0a1a34";
  ctx.fillStyle = "#ff9124";
  ctx.fillRect(0, 0, 1024, 720);
  const shadow = ctx.createLinearGradient(0, 0, 0, 720);
  shadow.addColorStop(0, "#7e260647");
  shadow.addColorStop(0.21, "#ff992500");
  shadow.addColorStop(0.98, "#ce31091a");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 1024, 720);
  ctx.fillStyle = "#ffc15d";
  ctx.fillRect(425, 0, 174, 128);
  ctx.fillRect(425, 649, 174, 71);
  ctx.fillStyle = ink;
  ctx.save();
  ctx.translate(355, 167);
  ctx.transform(1, 0, -0.153, 1, 0, 0);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 17;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D("M94 0H130L165 117H306M147 28H339L315 88H160M36 22H90M6 57H100M45 94H110"));
  for (const x of [190, 287]) {
    ctx.beginPath();
    ctx.arc(x, 153, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = "italic 900 101px Arial";
  ctx.textAlign = "center";
  ctx.fillText("QuickShipDeals", 502, 452, 845);
  ctx.font = "bold 29px monospace";
  ctx.textAlign = "left";
  ctx.fillText("↑↑  ◇", 54, 645);
  for (let i = 0; i < 57; i++) ctx.fillRect(724 + i * 4.25, 583, 1 + ((i * i) % 7) * 0.4, 62);
  const surface = new T.CanvasTexture(canvas);
  surface.colorSpace = T.SRGBColorSpace;
  surface.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const print = new T.MeshStandardMaterial({ map: surface, roughness: 0.79 });
  const cardboard = paint(0xff8821, 0.75),
    tape = paint(0xffc566, 0.55);
  box(cargo, cardboard, 0, -0.902, 0, 2.36, 1.65, 1.806, 0.058);
  const face = new T.Mesh(new T.PlaneGeometry(2.31, 1.599), print);
  face.position.set(0, -0.902, 0.904);
  cargo.add(face);
  box(cargo, tape, 0, -0.075, 0, 0.392, 0.009, 1.758, 0.004);
  box(cargo, tape, 0, -1.729, 0, 0.392, 0.009, 1.758, 0.004);
  for (const s of [-1, 1]) {
    box(cargo, rubber, s * 0.968, -0.079, 0, 0.068, 0.025, 1.733, 0.012);
    box(cargo, steel, s * 0.968, -0.082, 0.679, 0.146, 0.069, 0.164, 0.028);
  }
  box(cargo, enamel, 1.181, -0.873, 0, 0.016, 0.925, 1.053, 0.008);
  for (let i = 0; i < 23; i++)
    box(cargo, rubber, 1.195, -1.119, 0.414 - i * 0.037, 0.007, 0.231, 0.009 + ((i * i) % 5) * 0.004, 0.003);
  for (let i = 0; i < 4; i++)
    box(cargo, dark, 1.195, -0.569 - i * 0.096, 0.119, 0.007, i === 0 ? 0.054 : 0.026, i === 2 ? 0.35 : 0.605, 0.003);

  scene.add(new T.HemisphereLight(0xfffaff, 0xdbebff, 1.91));
  const sun = new T.DirectionalLight(0xfff3dd, 2.24);
  sun.position.set(-4, 7, 5);
  const rim = new T.DirectionalLight(0xe4f6ff, 2.11);
  rim.position.set(3, 4, -4);
  scene.add(sun, rim);
  const size = () => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.position.z = Math.max(10.15, 15.95 / camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  size();
  const observer = new ResizeObserver(size);
  observer.observe(host);
  host.appendChild(renderer.domElement);
  return {
    render(t: number, dx: number, dy: number, travel: number) {
      craft.position.set(
        0.13 * Math.sin(t * 0.72) - 0.21 * travel,
        0.064 + 0.114 * Math.cos(t * 1.65) + travel * 0.56,
        travel * 3.71,
      );
      craft.rotation.set(
        0.24 + 0.039 * Math.cos(t * 1.6) + dy * 0.1,
        -0.48 + 0.071 * Math.sin(t * 0.95) + dx * 0.243 - travel * 0.7,
        0.112 + 0.036 * Math.cos(t * 1.12) - dx * 0.083 + travel * 0.3,
      );
      cargo.rotation.z = -0.048 + 0.036 * Math.sin(t * 1.65) - dx * 0.048;
      rotors.forEach((motor, i) => (motor.rotation.y = (i % 3 === 0 ? 1 : -1) * t * 19.1 + i * 0.7));
      renderer.render(scene, camera);
    },
    dispose() {
      observer.disconnect();
      scene.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      surface.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
