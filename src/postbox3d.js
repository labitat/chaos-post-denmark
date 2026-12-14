// 3D model of a Danish postbox with the Chaos Post Denmark relief.
// Built with three.js from simple shapes. All units are centimetres.
// Overall size from the PostNord auction listings on Lauritz.com:
// about 78 cm high, 44.5 cm wide and 34 cm deep. Everything on the front
// (hood, door, crest, label) is scaled from Ed's photo assets/box-front.jpg,
// and the slot hood, door and lock were redone in Dec 2026 from straight-on
// photos of the box at Labitat (the hood is about 37 cm wide, 10.6 cm tall).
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
const ARCH = 22;         // height of the rounded top, close to a half circle
const FRONT = D / 2;     // z of the front face

const RED = 0xb5121f;
const RED_DARK = 0x8f0d18;
const GOLD = 0xd9a441;

// ---- helpers -------------------------------------------------------------

// Outline of the box seen from the front: straight sides and a rounded top.
// Nearly a half circle, with a touch of superellipse in the shoulders.
function outline(inset = 0, n = 2.1, steps = 128) {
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

// The sides and arch of the outline only, bottom corner to bottom corner,
// for shapes that stay open at the base (the rim).
function arcSide(inset, bottom) {
  const hw = W / 2 - inset;
  return [new THREE.Vector2(hw, bottom), ...outline(inset).slice(2), new THREE.Vector2(-hw, bottom)];
}

// A side profile drawn as (out from the face, height), extruded across the
// box, centred on x. Small bevel to soften the cut ends.
function profile(shape, width) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - 0.3, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 10 });
  g.rotateY(-Math.PI / 2);
  g.translate((width - 0.3) / 2, 0, 0);
  return g;
}

// A raised shape with sloped sides: the base polygon at height 0 is joined
// to the top polygon (same number of corners, anticlockwise) at height z,
// and the top is closed with a flat cap. Corners come out mitred.
function loft(base, top, z) {
  const pos = [], n = base.length;
  for (let j = 0; j < n; j++) {
    const a = base[j], b = base[(j + 1) % n], c = top[(j + 1) % n], d = top[j];
    pos.push(a[0], a[1], 0, b[0], b[1], 0, c[0], c[1], z, a[0], a[1], 0, c[0], c[1], z, d[0], d[1], z);
  }
  const pts = top.map(([x, y]) => new THREE.Vector2(x, y));
  for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) for (const i of f) pos.push(top[i][0], top[i][1], z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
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
  const bevel = 1.0;
  const bodyShape = new THREE.Shape(outline(bevel));
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: D - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 12,
  });
  bodyGeo.translate(0, 0, -D / 2 + bevel);
  body.add(new THREE.Mesh(bodyGeo, red));

  // Rounded rim along the sides and the arch (the edge of the lift-off
  // cover). It stops at the bottom, where the door frame meets the base.
  // It turns the bottom corners and runs along the base up to the door frame.
  const RX = 16.2 + 0.45;
  const rimShape = new THREE.Shape([
    new THREE.Vector2(RX, 0.45), ...arcSide(0.55, 0.45), new THREE.Vector2(-RX, 0.45),
    new THREE.Vector2(-RX, 0.95), ...arcSide(1.05, 0.95).reverse(), new THREE.Vector2(RX, 0.95),
  ]);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.45, bevelSegments: 6, curveSegments: 12 });
  rimGeo.translate(0, 0, FRONT - 0.05);
  body.add(new THREE.Mesh(rimGeo, red));

  // Letter slot, measured from the Dec 2026 photos (ratios taken from a
  // straight-on shot, so perspective cancels out). A sloped top plate with
  // no lip, a cheek at each end flush with it, and the flap between them
  // running right up under the top (no visible gap). Profiles are drawn as
  // (out from the face, height).
  const HT = 56.8, HB = 45.4, HW = 36.6, P = 5.0;   // top, bottom, width, reach
  const hood = new THREE.Group();
  hood.position.z = FRONT;
  // a plain sloped plate with a rounded front edge: no turned-down lip
  const roof = new THREE.Shape();
  roof.moveTo(0, HT);
  roof.lineTo(P - 0.3, HT - 1.5);
  roof.quadraticCurveTo(P + 0.05, HT - 1.62, P - 0.05, HT - 1.9);
  roof.quadraticCurveTo(P - 0.15, HT - 2.05, P - 0.4, HT - 1.95);
  roof.lineTo(0, HT - 0.45);
  const roofGeo = profile(roof, HW - 0.4);                              // ends flush with the cheeks' outer faces
  hood.add(new THREE.Mesh(roofGeo, red));
  // The flap is one piece with its lip and stays between the cheeks across
  // its whole width. Only the lip's edge comes forward past the frame. It hangs from a pin under the roof; you hold the scooped
  // lip from below and flip the whole thing up.
  const flap = new THREE.Group();
  const Q = P - 0.75;                                                  // the panel sits back from the cheek fronts
  const flapTop = HT - 1.25, flapBottom = HB + 2.2, FW = HW - 2.0;
  const panel = rbox(FW, flapTop - flapBottom, 0.35, 0.12, red, 0, (flapTop + flapBottom) / 2, Q - 1.4);
  panel.rotation.x = -Math.atan2(0.3, flapTop - flapBottom);
  flap.add(panel);
  const lip = new THREE.Shape();
  const L = P - 0.2;                                                   // the lip's edge comes a little past the frame, forwards only
  lip.moveTo(Q - 1.25, HB + 2.6);
  lip.quadraticCurveTo(Q - 1.0, HB + 1.2, L + 0.3, HB + 1.05);        // scoops out
  lip.quadraticCurveTo(L + 0.6, HB + 0.9, L + 0.6, HB + 0.55);        // rounded edge
  lip.quadraticCurveTo(L + 0.6, HB, L + 0.05, HB);
  lip.quadraticCurveTo(L - 0.45, HB, L - 0.45, HB + 0.5);
  lip.quadraticCurveTo(Q - 1.3, HB + 0.8, Q - 1.6, HB + 2.4);
  flap.add(new THREE.Mesh(profile(lip, FW), red));             // same width as the panel, never wider
  hood.add(flap);
  const cheek = new THREE.Shape([
    new THREE.Vector2(0, HB + 0.3), new THREE.Vector2(P - 0.2, HB + 0.3), new THREE.Vector2(P - 0.2, HT - 1.75), new THREE.Vector2(0, HT - 0.3),
  ]);
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(profile(cheek, 0.7), red);
    c.position.x = s * (HW / 2 - 0.55);
    hood.add(c);
  }
  body.add(hood);

  // POST lettering, painted white.
  const post = new THREE.Mesh(flatSvg(postSvg, 4.4), white);
  post.position.set(0, 40.5, FRONT + 0.01);
  post.userData.paint = true;
  body.add(post);

  // Door frame: three rails (top and sides) that belong to the box. Each
  // rises from the box face on a slope to a crest at its inner edge, then
  // drops straight to the door; the side rails end in a slope at the base.
  // The door is hinged at the bottom and folds down, and the raised bar
  // along its bottom edge is part of the door, not of the frame.
  const F = { x0: -16.2, x1: 16.2, y0: 0, y1: 37.0, l: 2.0, r: 2.0, t: 2.1, b: 2.0 };
  const xi0 = F.x0 + F.l, xi1 = F.x1 - F.r, yi1 = F.y1 - F.t, RISE = 1.2, SLOPE = 1.3;
  const uShape = (o, e) => [                                            // o: outer inset, e: inset of the rail ends
    [F.x0 + o, F.y0 + e], [xi0, F.y0 + e], [xi0, yi1], [xi1, yi1], [xi1, F.y0 + e], [F.x1 - o, F.y0 + e], [F.x1 - o, F.y1 - o], [F.x0 + o, F.y1 - o],
  ];
  const frameMesh = new THREE.Mesh(loft(uShape(0, 0), uShape(SLOPE, 1.1), RISE), red);
  frameMesh.position.z = FRONT;
  body.add(frameMesh);
  const dw = xi1 - xi0, dh = yi1 - F.y0;
  body.add(rbox(dw, dh, 0.1, 0.02, black, 0, F.y0 + dh / 2, FRONT + 0.1));                              // gap
  const door = new THREE.Group();
  door.add(rbox(dw - 0.3, dh - F.b, 0.5, 0.12, red, 0, F.y0 + F.b + (dh - F.b) / 2 - 0.1, FRONT + 0.25));
  const bx0 = xi0 + 0.15, bx1 = xi1 - 0.15, by1 = F.y0 + F.b;
  const bar = new THREE.Mesh(loft(
    [[bx0, F.y0], [bx1, F.y0], [bx1, by1], [bx0, by1]],
    [[bx0, F.y0 + 1.1], [bx1, F.y0 + 1.1], [bx1, by1], [bx0, by1]], RISE), red);
  bar.position.z = FRONT;
  door.add(bar);
  body.add(door);
  const doorFront = FRONT + 0.5;

  // Collection-day window, then the lock plate with its keyhole.
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.3, metalness: 0.8 });
  body.add(rbox(3.2, 3.4, 0.3, 0.12, chrome, 0, 30.9, doorFront + 0.1));
  const card = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8), white);
  card.position.set(0, 30.9, doorFront + 0.27);
  card.userData.paint = true;
  body.add(card);

  const LOCK_Y = 26.8;
  const plate = new THREE.Shape(rect(-0.9, -1.5, 0.9, 1.5));
  const kh = new THREE.Path();
  const a = Math.asin(0.14 / 0.33);                                       // where the slot meets the circle
  kh.moveTo(-0.24, -0.85);
  kh.lineTo(-0.14, 0.35 - 0.33 * Math.cos(a));
  kh.absarc(0, 0.35, 0.33, -Math.PI / 2 - a, -Math.PI / 2 + a - 2 * Math.PI, true);
  kh.lineTo(0.24, -0.85);
  kh.closePath();
  plate.holes.push(kh);
  const plateGeo = new THREE.ExtrudeGeometry(plate, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 2 });
  plateGeo.translate(0, LOCK_Y, doorFront + 0.1);
  body.add(new THREE.Mesh(plateGeo, redDark));
  body.add(rbox(1.0, 1.9, 0.1, 0.02, black, 0, LOCK_Y - 0.1, doorFront + 0.06)); // dark behind the keyhole

  // The hand-made brass key, left in the lock (not in the STL).
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4b25c, roughness: 0.28, metalness: 0.9 });
  const key = new THREE.Group();
  key.position.set(0, LOCK_Y + 0.35, doorFront + 0.3);
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.2, 20), brass);
  shank.rotation.x = Math.PI / 2;
  shank.position.z = 1.6;
  key.add(shank);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 20), brass);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 3.3;
  key.add(collar);
  const band = new THREE.LatheGeometry([
    new THREE.Vector2(1.5, -0.32), new THREE.Vector2(1.68, -0.32), new THREE.Vector2(1.68, 0.32), new THREE.Vector2(1.5, 0.32), new THREE.Vector2(1.5, -0.32),
  ], 48);
  const ring = new THREE.Mesh(band, brass);
  ring.rotation.z = Math.PI / 2;                                           // ring stands in the y-z plane
  ring.position.z = 3.6 + 1.5;
  key.add(ring);
  key.traverse((o) => { o.userData.noPrint = true; });
  body.add(key);

  // Chaos Post label in its window on the door (texture from Ed's photo).
  const tex = new THREE.TextureLoader().load(labelJpg);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  body.add(rbox(22.8, 9.4, 0.2, 0.1, new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.4 }), 0, 17.7, doorFront));
  const label = new THREE.Mesh(new THREE.PlaneGeometry(22, 8.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }));
  label.position.set(0, 17.7, doorFront + 0.12);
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

// Binary STL in millimetres. Flat paint (lettering, label, card) and the key
// are left out.
export function exportSTL(model) {
  const clone = model.clone(true);
  clone.scale.setScalar(10);
  clone.rotation.set(Math.PI / 2, 0, 0);  // z up, as slicers expect, front facing -y (not the viewer's turn)
  clone.updateMatrixWorld(true);
  // STLExporter ignores .visible, so take those meshes out of the clone
  const skip = [];
  clone.traverse((o) => { if (o.isMesh && (o.userData.paint || o.userData.noPrint)) skip.push(o); });
  skip.forEach((o) => o.removeFromParent());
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
