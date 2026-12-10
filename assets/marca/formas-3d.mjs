import {
  AmbientLight, Color, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial,
  OrthographicCamera, Scene, WebGLRenderer
} from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";

const configurations = {
  jao: [
    { id: "kv-one", position: [-1.59, .30, 0], turn: [.28, -.44, -.23], height: 3.35, palette: [0xffd011, 0xff967c, 0xff89b2, 0x96379b] },
    { id: "kv-zero", position: [1.69, -.65, -.12], turn: [-.25, -.49, .30], height: 2.49, palette: [0xff3685, 0x96379b, 0xffd011, 0xff967c] }
  ],
  tove: [
    { id: "kv-a", position: [-1.59, -.57, -.08], turn: [.37, -.42, -.31], height: 2.95, palette: [0xff81ba, 0x96379b, 0xffd011, 0xff967c] },
    { id: "kv-n", position: [1.68, .55, 0], turn: [-.34, -.56, .29], height: 3.08, palette: [0x7dfff0, 0x5955a1, 0xff89b2, 0x96379b] }
  ],
  manifesto: [
    { id: "kv-a", position: [0, 0, 0], turn: [.34, -.48, .22], height: 3.38, palette: [0xffad82, 0xc75089], scrollTurn: [-.27, .46, .34] }
  ],
  headliners: [
    { id: "kv-s-top", position: [0, 0, 0], turn: [-.29, -.28, -.30], height: 3.29, palette: [0x7dfff0, 0x5955a1], scrollTurn: [.28, .84, -.55] }
  ]
};

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const reduceData = matchMedia("(prefers-reduced-data: reduce)");
const connection = navigator.connection;
const stages = [...document.querySelectorAll(".work-stage, [data-volume]")];
const works = new Map();
const nearby = new Set();
const loader = new SVGLoader();
let frame = 0;

const enabled = () => !reduce.matches && !reduceData.matches && !connection?.saveData;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function makeForm(form) {
  const outline = document.getElementById(form.id);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${outline.getAttribute("d")}"/></svg>`;
  const shapes = SVGLoader.createShapes(loader.parse(svg).paths[0]);
  const geometry = new ExtrudeGeometry(shapes, {
    depth: 72, curveSegments: 11, bevelEnabled: true,
    bevelThickness: 7, bevelSize: 6, bevelSegments: 2
  });
  geometry.center();
  geometry.scale(form.height / 397, -form.height / 397, -form.height / 397);
  const face = new MeshStandardMaterial({ color: form.palette[0], roughness: .76 });
  const side = new MeshStandardMaterial({ color: form.palette[1], roughness: .8 });
  return { mesh: new Mesh(geometry, [face, side]), colors: form.palette.map(hex => new Color(hex)), ...form };
}

function makeAnniversary() {
  const assembly = new Group();
  const symbol = document.getElementById("kv-anniversary");
  const fragments = [...symbol.querySelectorAll("use")].map(use => {
    const outline = document.querySelector(use.getAttribute("href"));
    return `<g transform="${use.parentElement.getAttribute("transform")}"><path d="${outline.getAttribute("d")}"/></g>`;
  });
  const parsed = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg">${fragments.join("")}</svg>`);
  const colors = [0xff3d91, 0xbf5baa, 0xff9c7f, 0x75285e];
  const scale = 5.56 / 1684;
  parsed.paths.forEach((path, index) => {
    const geometry = new ExtrudeGeometry(SVGLoader.createShapes(path), {
      depth: 89, curveSegments: 12, steps: 1,
      bevelEnabled: true, bevelSize: 6, bevelThickness: 8, bevelSegments: 2
    });
    geometry.translate(-842, -473, -44.5);
    geometry.scale(scale, -scale, -scale);
    const face = new MeshStandardMaterial({ color: colors[index % 3], roughness: .73 });
    const side = new MeshStandardMaterial({ color: colors[3], roughness: .83 });
    const mesh = new Mesh(geometry, [face, side]);
    mesh.position.z = index * .0015;
    assembly.add(mesh);
  });
  return assembly;
}

function createWork(stage) {
  const canvas = document.createElement("canvas");
  canvas.className = "work-volume";
  canvas.setAttribute("aria-hidden", "true");
  let renderer;
  try {
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (!context) return null;
    renderer = new WebGLRenderer({ canvas, context, alpha: true });
  } catch {
    canvas.remove();
    return null;
  }
  const work = stage.closest("[data-work]");
  const volume = stage.dataset.volume;
  const anniversary = volume === "finale" ? makeAnniversary() : null;
  const forms = configurations[work?.dataset.work ?? volume] ?? [];
  const record = {
    stage, renderer, canvas, scene: new Scene(), camera: new OrthographicCamera(-2.8, 2.8, 2.8, -2.8, .1, 30),
    work, anniversary, objects: forms.map(makeForm), driftsIn: Boolean(anniversary) || volume === "manifesto",
    target: [0, 0, 0, 0], pose: [0, 0, 0, 0], width: 0, height: 0, dirty: true, lost: false,
    entryTime: null, lastFrame: 0
  };
  record.camera.position.z = 10;
  const key = new DirectionalLight(0xfff5e8, 2.3);
  key.position.set(-4, 6, 9);
  const rim = new DirectionalLight(0xffc9e2, .85);
  rim.position.set(5, 1, 4);
  record.scene.add(new AmbientLight(0xffffff, 1.05), key, rim, ...record.objects.map(object => object.mesh));
  if (anniversary) record.scene.add(anniversary);
  stage.append(canvas);
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    record.lost = true;
    stage.classList.remove("has-volume");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    record.lost = false;
    record.dirty = true;
    queue();
  });
  return record;
}

function paint(record, rect, viewportHeight, now) {
  const { stage, renderer, camera, scene, objects, target, pose, anniversary } = record;
  const width = Math.round(rect.width), height = Math.round(rect.height);
  if (!width || !height) return false;
  if (record.width !== width || record.height !== height) {
    const ratio = width / height;
    const zoom = Math.min(1, ratio);
    camera.top = anniversary ? Math.max(2, 3.15 / ratio) : (record.work ? 2.9 : 2.25) / zoom;
    camera.bottom = -camera.top;
    camera.left = -camera.top * ratio;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    const resolutionLimit = !record.work && width <= 640 ? 1.5 : anniversary || width < 500 ? 1.05 : 1.35;
    renderer.setPixelRatio(Math.min(devicePixelRatio, resolutionLimit));
    renderer.setSize(width, height, false);
    Object.assign(record, { width, height, dirty: true });
  }
  target[2] = clamp(1 - (rect.top + rect.height / 2) / (viewportHeight / 2), -1, 1);
  target[3] = Number(record.work?.hasAttribute("data-lit") ?? false);
  let float = 0;
  let moving = false;
  if (record.driftsIn) {
    record.entryTime ??= now;
    const entry = Math.min(1, (now - record.entryTime) / 4200);
    if (entry < 1) {
      moving = true;
      float = Math.sin(entry * Math.PI * 2) * Math.sin(entry * Math.PI);
      if (now - record.lastFrame < 30 && !record.dirty) return true;
      record.dirty = true;
    }
  }
  for (let index = 0; index < pose.length; index++) {
    const delta = target[index] - pose[index];
    if (Math.abs(delta) > .002) {
      pose[index] += delta * (index === 3 ? .11 : .17);
      moving = true;
      record.dirty = true;
    } else if (pose[index] !== target[index]) {
      pose[index] = target[index];
      record.dirty = true;
    }
  }
  if (!record.dirty) return moving;
  const [x, y, scroll, paletteBlend] = pose;
  if (anniversary) {
    const lift = clamp((820 - width) / 430, 0, 1) * 1.45;
    anniversary.position.set(x * .24, lift + scroll * .26 - y * .13 + float * .13, 0);
    anniversary.rotation.set(.11 + y * .10 + float * .05, -.20 + x * .19, -.13 + scroll * .065 + float * .035);
  }
  for (const { mesh, turn, position, colors, scrollTurn = [-.13, 0, .10] } of objects) {
    mesh.position.set(position[0] + x * .17, position[1] - y * .16 + scroll * .22 + float * .18, position[2]);
    mesh.rotation.set(
      turn[0] + y * .15 + scroll * scrollTurn[0] + float * .10,
      turn[1] + x * .28 + scroll * scrollTurn[1] + float * .15,
      turn[2] + scroll * scrollTurn[2]
    );
    if (record.work) {
      mesh.material[0].color.copy(colors[0]).lerp(colors[2], paletteBlend);
      mesh.material[1].color.copy(colors[1]).lerp(colors[3], paletteBlend);
    }
  }
  try {
    renderer.render(scene, camera);
    stage.classList.add("has-volume");
  } catch {
    record.lost = true;
    stage.classList.remove("has-volume");
  }
  record.lastFrame = now;
  record.dirty = false;
  return moving;
}

function draw(now) {
  frame = 0;
  if (!enabled() || document.hidden) return;
  const height = innerHeight;
  const measurements = [...nearby].map(stage => [stage, stage.getBoundingClientRect()]);
  let pending = false;
  for (const [stage, rect] of measurements) {
    const record = works.get(stage);
    if (record && !record.lost && rect.bottom > 0 && rect.top < height) {
      pending = paint(record, rect, height, now) || pending;
    } else if (record) {
      record.entryTime = null;
    }
  }
  if (pending) queue();
}

function queue() {
  if (!frame && nearby.size && enabled() && !document.hidden) frame = requestAnimationFrame(draw);
}

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const stage = entry.target;
    if (entry.isIntersecting) {
      nearby.add(stage);
      if (enabled() && !works.has(stage)) works.set(stage, createWork(stage));
    } else {
      nearby.delete(stage);
      const record = works.get(stage);
      if (record) record.entryTime = null;
    }
  }
  queue();
}, { rootMargin: "160px 0px" });

function syncPreference() {
  for (const stage of stages) {
    if (!enabled()) stage.classList.remove("has-volume");
    else if (nearby.has(stage) && !works.has(stage)) works.set(stage, createWork(stage));
    const record = works.get(stage);
    if (record) record.dirty = true;
  }
  queue();
}

for (const stage of stages) {
  observer.observe(stage);
  stage.addEventListener("poster-parallax", event => {
    const record = works.get(stage);
    if (!record) return;
    [record.target[0], record.target[1]] = event.detail;
    queue();
  });
  stage.addEventListener("poster-palette", () => {
    const record = works.get(stage);
    if (record) record.dirty = true;
    queue();
  });
}
window.addEventListener("scroll", queue, { passive: true });
window.addEventListener("resize", queue, { passive: true });
document.addEventListener("visibilitychange", queue);
reduce.addEventListener("change", syncPreference);
reduceData.addEventListener("change", syncPreference);
connection?.addEventListener?.("change", syncPreference);
