// 3D model of a Danish postbox with the Chaos Post Denmark relief.
// Built with three.js from simple shapes. All units are centimetres.
// Overall size from the PostNord auction listings on Lauritz.com:
// about 78 cm high, 44.5 cm wide and 34 cm deep. Everything on the front
// (hood, door, crest, label) is scaled from Ed's photo assets/box-front.jpg.
//
// Build: npm run build:box  ->  assets/postbox3d.js (one classic script, so
// it also works when index.html is opened straight from disk).

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';

import crestSvg from '../assets/pirate-posthorn-crest.svg';
import postSvg from '../assets/post-lettering.svg';
import labelJpg from '../assets/box3d-label.jpg';

// ---- measurements (cm) -------------------------------------------------
const W = 44.5;          // width
const D = 34;            // depth
const FEET = 3;          // feet under the box
const H = 78 - FEET;     // body height
const ARCH = 20;         // height of the rounded top
const FRONT = D / 2;     // z of the front face

const RED = 0xb5121f;
const RED_DARK = 0x8f0d18;
const GOLD = 0xd9a441;

// ---- helpers -------------------------------------------------------------

// Outline of the box seen from the front: straight sides and a rounded top.
// A superellipse gives the slightly square shoulders of the real box.
function outline(inset = 0, n = 2.5, steps = 128) {
  const hw = W / 2 - inset;
  const bottom = inset;
  const springY = H - ARCH;          // where the sides start to curve
  const a = ARCH - inset;
  const pts = [new THREE.Vector2(-hw, bottom), new THREE.Vector2(hw, bottom)];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI;
    const c = Math.cos(t), s = Math.sin(t);
    const x = hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const y = springY + a * Math.pow(Math.abs(s), 2 / n);
    pts.push(new THREE.Vector2(x, y));
  }
  return pts;
}

function rect(x0, y0, x1, y1) {
  return [new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)];
}

function rbox(w, h, d, r, mat, x, y, z) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.position.set(x, y, z);
  return m;
}

// SVG -> extruded relief, scaled to a given height, centred on centreFrac
// of its width (the crest is centred on the skull's nose, at 57.6%).
function svgRelief(svgText, { height, depth, centreFrac = 0.5, curveSegments = 5 }) {
  const data = new SVGLoader().parse(svgText);
  const shapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
  // one geometry for all shapes keeps the groups: 0 = faces, 1 = walls
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments });
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const s = height / (bb.max.y - bb.min.y);
  const cx = bb.min.x + (bb.max.x - bb.min.x) * centreFrac;
  g.translate(-cx, -(bb.min.y + bb.max.y) / 2, 0);
  g.scale(s, s, depth);
  g.rotateX(Math.PI);               // SVG y points down; a turn keeps faces outward
  g.translate(0, 0, depth);         // back on the surface, standing out towards +z
  return g;
}

function flatSvg(svgText, height) {
  const data = new SVGLoader().parse(svgText);
  const shapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
  const g = new THREE.ShapeGeometry(shapes, 8);
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const s = height / (bb.max.y - bb.min.y);
  g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, 0);
  g.scale(s, s, 1);
  g.rotateX(Math.PI);
  return g;
}

// ---- the model -------------------------------------------------------------

export function buildPostbox() {
  const box = new THREE.Group();

  const red = new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const redDark = new THREE.MeshPhysicalMaterial({ color: RED_DARK, roughness: 0.5, clearcoat: 0.2 });
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.38, metalness: 0.45 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const black = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.7 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x3b3b3b, roughness: 0.6, metalness: 0.4 });

  const body = new THREE.Group();
  body.position.y = FEET;
  box.add(body);

  // Body: the front outline pushed back to full depth, with soft edges.
  const bevel = 0.7;
  const bodyShape = new THREE.Shape(outline(bevel));
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: D - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12,
  });
  bodyGeo.translate(0, 0, -D / 2 + bevel);
  body.add(new THREE.Mesh(bodyGeo, red));

  // Raised lip around the front edge.
  const lip = new THREE.Shape(outline(0.35));
  lip.holes.push(new THREE.Path(outline(1.9)));
  const lipGeo = new THREE.ExtrudeGeometry(lip, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 });
  lipGeo.translate(0, 0, FRONT - 0.1);
  body.add(new THREE.Mesh(lipGeo, red));

  // Letter slot hood: top lip, flap, side cheeks and bottom ledge.
  const hood = new THREE.Group();
  hood.position.z = FRONT;
  hood.add(rbox(36.6, 1.3, 5.4, 0.4, red, 0, 55.4, 2.6));      // top lip
  hood.add(rbox(35.0, 7.4, 0.8, 0.3, red, 0, 51.0, 3.7));      // flap
  hood.add(rbox(0.9, 9.4, 4.8, 0.3, red, -17.75, 50.9, 2.3));  // cheeks
  hood.add(rbox(0.9, 9.4, 4.8, 0.3, red, 17.75, 50.9, 2.3));
  hood.add(rbox(36.6, 1.1, 4.8, 0.35, red, 0, 46.6, 2.3));     // bottom ledge
  hood.add(rbox(34.4, 0.9, 0.3, 0.1, black, 0, 54.5, 3.9));    // the slot
  body.add(hood);

  // POST lettering, painted white.
  const post = new THREE.Mesh(flatSvg(postSvg, 4.4), white);
  post.position.set(0, 41.8, FRONT + 0.01);
  post.userData.paint = true;
  body.add(post);

  // Door frame and door.
  const frame = new THREE.Shape(rect(-16.7, 1.4, 16.7, 38.3));
  frame.holes.push(new THREE.Path(rect(-14.7, 2.1, 14.7, 36.3)));
  const frameGeo = new THREE.ExtrudeGeometry(frame, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 });
  frameGeo.translate(0, 0, FRONT);
  body.add(new THREE.Mesh(frameGeo, red));
  body.add(rbox(29.2, 34.0, 0.6, 0.2, red, 0, 19.2, FRONT + 0.2));

  // Lock and the little service window above it.
  const doorFront = FRONT + 0.5;
  body.add(rbox(1.9, 2.9, 0.4, 0.15, redDark, 0, 29.0, doorFront + 0.1));
  const key = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 20), black);
  key.rotation.x = Math.PI / 2;
  key.position.set(0, 29.5, doorFront + 0.32);
  body.add(key);
  body.add(rbox(0.32, 0.9, 0.2, 0.05, black, 0, 29.0, doorFront + 0.32));
  body.add(rbox(2.6, 2.1, 0.25, 0.1, new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.35 }), 0, 33.1, doorFront + 0.05));

  // Chaos Post label in its window on the door (texture from Ed's photo).
  const tex = new THREE.TextureLoader().load(labelJpg);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  body.add(rbox(22.8, 9.4, 0.2, 0.1, new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.4 }), 0, 20.5, doorFront));
  const label = new THREE.Mesh(new THREE.PlaneGeometry(22, 8.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }));
  label.position.set(0, 20.5, doorFront + 0.12);
  label.userData.paint = true;
  body.add(label);

  // The relief: golden top face, red sprayed sides, as on the real badge.
  const crestGeo = svgRelief(crestSvg, { height: 11.3, depth: 0.7, centreFrac: 0.576 });
  const crest = new THREE.Mesh(crestGeo, [gold, redDark]);
  crest.position.set(0, 64.05, FRONT - 0.05);
  crest.name = 'crest';
  body.add(crest);

  // Feet.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    box.add(rbox(4, FEET + 0.4, 4, 0.4, grey, x * (W / 2 - 4), FEET / 2, z * (D / 2 - 4.5)));
  }

  box.traverse((o) => {
    if (o.isMesh) { o.castShadow = !o.userData.paint; o.receiveShadow = true; }
  });
  return box;
}

// Binary STL in millimetres, flat paint (lettering, label) left out.
export function exportSTL(model) {
  const clone = model.clone(true);
  clone.scale.setScalar(10);
  clone.rotation.x = Math.PI / 2;    // z up, as slicers expect
  clone.updateMatrixWorld(true);
  clone.traverse((o) => { if (o.isMesh && o.userData.paint) o.visible = false; });
  const s = new THREE.Scene();
  s.add(clone);
  s.updateMatrixWorld(true);
  return new STLExporter().parse(s, { binary: true });
}

// ---- viewer ----------------------------------------------------------------

function mount(el) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    return false;                     // keep the photo fallback
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-25, 220, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 400 });
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 6;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdcd6cc, 0.6));

  const ground = new THREE.Mesh(new THREE.CircleGeometry(220, 64), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const model = buildPostbox();
  model.rotation.y = -0.5;
  // a small turn towards the mouse while it hovers over the box
  const tilt = new THREE.Group();
  tilt.add(model);
  scene.add(tilt);
  const aim = { x: 0, y: 0 };
  let dragging = false;

  const camera = new THREE.PerspectiveCamera(26, 1, 10, 1000);
  camera.position.set(0, 62, 215);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 39, 0);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = Math.PI * 0.18;
  controls.maxPolarAngle = Math.PI * 0.53;
  controls.autoRotate = !reduce;
  controls.autoRotateSpeed = -0.8;
  controls.addEventListener('start', () => { controls.autoRotate = false; dragging = true; aim.x = aim.y = 0; });
  controls.addEventListener('end', () => { dragging = false; });
  controls.update();

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', 'A 3D model of the red Danish postbox with the Chaos Post Denmark relief. Drag to turn it.');
  canvas.setAttribute('role', 'img');
  canvas.style.touchAction = 'pan-y';   // let phones scroll past it
  el.appendChild(canvas);
  if (!reduce) {
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || dragging) return;
      const r = canvas.getBoundingClientRect();
      aim.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      aim.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    });
    canvas.addEventListener('pointerleave', () => { aim.x = aim.y = 0; });
  }
  el.classList.add('live');

  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole box in view on narrow screens
    const dist = camera.aspect < 0.75 ? 215 * 0.75 / Math.max(camera.aspect, 0.45) : 215;
    camera.position.sub(controls.target).setLength(dist).add(controls.target);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(el);
  resize();

  let visible = true;
  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; }).observe(el);
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    controls.update();
    tilt.rotation.y += (aim.x * 0.14 - tilt.rotation.y) * 0.08;
    tilt.rotation.x += (aim.y * 0.05 - tilt.rotation.x) * 0.08;
    renderer.render(scene, camera);
  });

  window.chaosPostbox = { model, exportSTL: () => exportSTL(model) };
  return true;
}

function start() {
  document.querySelectorAll('[data-postbox3d]').forEach((el) => {
    if (!el.classList.contains('live')) mount(el);
  });
}
start();
