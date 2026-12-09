import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const viewport = document.querySelector('#viewport');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
viewport.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#452330');
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.06).texture;
room.dispose();
pmrem.dispose();
scene.environmentIntensity = 0.64;

const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 70);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 5;
controls.maxDistance = 19;
controls.minAzimuthAngle = -0.75;
controls.maxAzimuthAngle = 0.75;
controls.minPolarAngle = 0.68;
controls.maxPolarAngle = 1.52;
controls.rotateSpeed = 0.55;

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
}));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(), 0.16, 0.36, 1.65);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const antialias = new ShaderPass(FXAAShader);
composer.addPass(antialias);

function finish(color, roughness = 0.32, metalness = 0.2) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

const gold = finish('#e7a640', 0.19, 0.86);
const paleGold = finish('#ffd389', 0.23, 0.76);
const rose = finish('#da5272');
const blush = finish('#e48791');
const petal = finish('#ee9d98');
const coral = finish('#fa7864');
const teal = finish('#12838e', 0.28, 0.37);
const warm = finish('#ffba4d', 0.30, 0.43);
const inset = finish('#e9948d', 0.49, 0.08);
const cream = finish('#eec2a4', 0.34, 0.26);
const filament = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.45, 0.95) });
const stripLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.18, 0.55) });

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function box(parent, width, height, depth, material, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), material, x, y, z);
}

function cylinder(parent, radius, height, material, x, y, z) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, 96), material, x, y, z);
}

function ring(parent, radius, thickness, material, x, y, z) {
  const object = mesh(parent, new THREE.TorusGeometry(radius, thickness, 8, 160), material, x, y, z);
  object.rotation.x = -Math.PI / 2;
  return object;
}

const bulbLocations = [];
function bulbsAlong(points, parent, spacing, size) {
  parent.updateWorldMatrix(true, false);
  const path = new THREE.CurvePath();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1], points[i]));
  const count = Math.max(1, Math.round(path.getLength() / spacing));
  for (let i = 0; i < count; i++) {
    bulbLocations.push([parent.localToWorld(path.getPoint((i + 0.5) / count)), size]);
  }
}

// Each arch is built in its own local XY plane, with depth along Z.
function archPoints(radius, spring, base, z = 0, rise = 1) {
  const points = [new THREE.Vector3(-radius, base, z)];
  for (let step = 0; step <= 80; step++) {
    const theta = Math.PI * (1 - step / 80);
    points.push(new THREE.Vector3(Math.cos(theta) * radius, spring + Math.sin(theta) * radius * rise, z));
  }
  points.push(new THREE.Vector3(radius, base, z));
  return points;
}

function archPanel(parent, outer, inner, spring, z, material, rise) {
  const shape = new THREE.Shape();
  const outline = archPoints(outer, spring, 0.12, 0, rise);
  outline.push(...(inner ? archPoints(inner, spring, 0.12, 0, rise).reverse() : []));
  shape.moveTo(outline[0].x, outline[0].y);
  for (const point of outline.slice(1)) shape.lineTo(point.x, point.y);
  shape.closePath();
  mesh(parent, new THREE.ExtrudeGeometry(shape, {
    depth: 0.1, bevelEnabled: true, bevelSize: 0.038, bevelThickness: 0.037, bevelSegments: 4,
  }), material, 0, 0, z);
}

function archRail(parent, radius, spring, z, thickness, material, rise) {
  const points = archPoints(radius, spring, 0.14, z, rise);
  const path = new THREE.CurvePath();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1], points[i]));
  mesh(parent, new THREE.TubeGeometry(path, 184, thickness, 7), material);
}

function bay(x, z, angle, spring, rise, opening, bands) {
  const group = new THREE.Group();
  scene.add(group);
  group.position.set(x, 0, z);
  group.rotation.y = angle;
  archPanel(group, opening, 0, spring, 0, inset, rise);
  archRail(group, opening, spring, 0.155, 0.031, paleGold, rise);
  archRail(group, opening - 0.043, spring, 0.09, 0.018, stripLight, rise);

  let inner = opening;
  bands.forEach(([width, material, marquee], index) => {
    const outer = inner + width;
    const depth = 0.045 + 0.055 * index;
    archPanel(group, outer, inner, spring, depth, material, rise);
    archRail(group, outer, spring, depth + 0.150, 0.026, paleGold, rise);
    if (marquee) bulbsAlong(archPoints((outer + inner) / 2, spring, 0.27, depth + 0.158, rise), group, 0.225, 0.045);
    inner = outer;
  });
  box(group, inner * 2 + 0.09, 0.19, 0.43, gold, 0, 0.107, 0.23);
  return group;
}

box(scene, 25, 12, 0.4, finish('#a9485c'), 0, 5.85, -6.05);
bay(-3.78, -5.45, 0.04, 1.69, 1.08, 1.57, [
  [0.46, coral], [0.23, warm], [0.33, teal], [0.27, gold, true],
  [0.30, rose], [0.40, blush], [0.42, petal], [0.45, rose], [0.34, warm],
]);
bay(4.05, -5.48, -0.14, 1.86, 1.13, 1.43, [
  [0.43, coral], [0.48, warm], [0.67, teal], [0.23, gold, true],
  [0.41, rose], [0.39, blush], [0.23, warm],
]);
bay(11.0, -4.4, -0.38, 1.57, 1.13, 1.23, [
  [0.31, coral], [0.40, warm], [0.54, teal], [0.29, rose, true], [0.37, cream],
]);
bay(-10.2, -3.8, 0.38, 1.65, 1.15, 1.32, [
  [0.45, teal], [0.40, rose], [0.24, gold, true], [0.41, blush],
]);
const wing = bay(-9.85, -1.95, 0.5, 0.16, 1.05, 0.69, [
  [0.45, warm], [0.31, teal], [0.24, gold, true], [0.42, rose],
]);
bulbsAlong([new THREE.Vector3(-2.05, 0.12, 0.46), new THREE.Vector3(2.05, 0.12, 0.46)], wing, 0.21, 0.044);

function column(x, z, height, radius) {
  cylinder(scene, radius * 1.23, 0.5, cream, x, 0.25, z);
  cylinder(scene, radius * 1.23, 0.045, gold, x, 0.045, z);
  cylinder(scene, radius, height - 0.5, blush, x, (height + 0.5) / 2, z);
  const fluteHeight = height - 0.55;
  for (let n = 0; n < 28; n++) {
    const angle = n * Math.PI / 14;
    const rib = mesh(scene, new THREE.CylinderGeometry(0.031, 0.031, fluteHeight, 8), cream,
      x + Math.cos(angle) * radius, 0.52 + fluteHeight / 2, z + Math.sin(angle) * radius);
    rib.scale.x = 0.8;
  }
  for (const y of [0.56, height - 0.17, height]) {
    cylinder(scene, radius * 1.26, 0.11, gold, x, y, z);
    ring(scene, radius * 1.255, 0.013, paleGold, x, y + 0.048, z);
  }
  for (const y of [0.63, height - 0.15]) {
    const light = new THREE.PointLight('#ff9f4b', 0.60, 2.1, 2);
    light.position.set(x, y, z + radius + 0.10);
    scene.add(light);
  }
}
column(-7.23, -4.48, 4.87, 0.37);
column(0.20, -4.79, 6.28, 0.28);
column(7.98, -4.68, 6.3, 0.25);

const ceiling = new THREE.Group();
scene.add(ceiling);
ceiling.position.set(-3.40, -1.12, -2.85);
const glass = new THREE.MeshStandardMaterial({
  color: '#ffcb83', emissive: '#ffad57', emissiveIntensity: 1.10, roughness: 0.28, metalness: 0.15,
});
cylinder(ceiling, 0.085, 2.0, gold, 0, 7.76, 0);
for (const [radius, y, height] of [[1.50, 6.66, 0.30], [1.13, 6.34, 0.27], [0.70, 6.05, 0.23], [0.36, 5.86, 0.16]]) {
  cylinder(ceiling, radius, height, glass, 0, y, 0);
  for (const edge of [-1, 1]) ring(ceiling, radius, 0.034, gold, 0, y + edge * height / 2, 0);
  const count = Math.round(radius * 44);
  for (let n = 0; n < count; n++) {
    const angle = n * Math.PI * 2 / count;
    const rib = box(ceiling, 0.026, height, 0.047, gold, Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    rib.rotation.y = -angle;
  }
}
const chandelierLight = new THREE.PointLight('#ffd29e', 20, 12, 2);
chandelierLight.position.set(-3.4, 4.38, -2.85);
scene.add(chandelierLight);

const stageX = -2.88;
const stageZ = -2.52;
const stageTop = finish('#de8889', 0.24, 0.33);
cylinder(scene, 2.92, 0.105, gold, stageX, 0.066, stageZ);
ring(scene, 2.88, 0.024, stripLight, stageX, 0.108, stageZ);
cylinder(scene, 2.84, 0.11, stageTop, stageX, 0.159, stageZ);
ring(scene, 2.80, 0.020, paleGold, stageX, 0.214, stageZ);
ring(scene, 2.54, 0.014, stripLight, stageX, 0.219, stageZ);
cylinder(scene, 2.15, 0.18, gold, stageX, 0.282, stageZ);
cylinder(scene, 2.125, 0.027, stageTop, stageX, 0.378, stageZ);
ring(scene, 2.125, 0.014, paleGold, stageX, 0.391, stageZ);
for (let i = 0; i < 114; i++) {
  const angle = i * Math.PI / 57;
  bulbLocations.push([new THREE.Vector3(stageX + 2.843 * Math.cos(angle), 0.165, stageZ + 2.843 * Math.sin(angle)), 0.024]);
}

const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), filament, bulbLocations.length);
const mounts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), gold, bulbLocations.length);
const transform = new THREE.Matrix4();
bulbLocations.forEach(([position, size], i) => {
  bulbs.setMatrixAt(i, transform.makeScale(size, size, size).setPosition(position));
  mounts.setMatrixAt(i, transform.makeScale(size * 1.39, size * 1.39, size * 0.54)
    .setPosition(position.x, position.y, position.z - size * 0.48));
});
scene.add(bulbs, mounts);

// Batch the fixed scenery by material for both the camera and reflection passes.
scene.updateMatrixWorld(true);
const batches = new Map();
scene.traverse(object => {
  if (!object.isMesh || object.isInstancedMesh) return;
  if (!batches.has(object.material)) batches.set(object.material, []);
  batches.get(object.material).push(object);
});
for (const [material, objects] of batches) {
  if (objects.length < 2) continue;
  const geometries = objects.map(object => {
    const geometry = object.geometry;
    return (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(object.matrixWorld);
  });
  const merged = mergeGeometries(geometries);
  if (merged) {
    scene.add(new THREE.Mesh(merged, material));
    objects.forEach(object => {
      object.removeFromParent();
      object.geometry.dispose();
    });
  }
  geometries.forEach(geometry => geometry.dispose());
}

// A live planar reflection sits underneath a translucent, patterned lacquer finish.
const reflectionShader = Reflector.ReflectorShader;
const floor = new Reflector(new THREE.PlaneGeometry(38, 34), {
  textureWidth: 640, textureHeight: 420, color: '#cda3a0', clipBias: 0.002, multisample: 0,
  shader: {
    ...reflectionShader,
    fragmentShader: reflectionShader.fragmentShader.replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );',
      `vec4 base = texture2DProj(tDiffuse, vUv) * 0.28;
      for (int i = 1; i <= 3; i++) {
        vec4 offset = vec4(0., float(i) * vUv.w * 0.007, 0., 0.);
        vec4 sideways = vec4(float(i) * vUv.w * 0.0016, 0., 0., 0.);
        base += (texture2DProj(tDiffuse, vUv + offset + sideways)
          + texture2DProj(tDiffuse, vUv - offset - sideways)
          + texture2DProj(tDiffuse, vUv + offset - sideways)
          + texture2DProj(tDiffuse, vUv - offset + sideways)) * 0.06;
      }`
    ),
  },
});
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1536;
  const ctx = canvas.getContext('2d');
  ctx.translate(768, 768);
  ctx.scale(60, 60);
  ctx.fillStyle = '#b7787e';
  ctx.fillRect(-13, -13, 26, 26);
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 13; col++) {
      const hue = (row * 31 + col * 19) % 17;
      ctx.fillStyle = hue < 3 ? '#52858c' : hue < 6 ? '#b06f7e' : '#c08b88';
      ctx.fillRect(col * 2 - 13 + 0.011, row * 2 - 13 + 0.011, 1.978, 1.978);
    }
  }
  ctx.translate(0.42, -0.30);
  ctx.scale(1.16, 0.55);
  const circle = (radius, color, width) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.fillStyle = '#c28e8f';
  ctx.beginPath();
  ctx.arc(0, 0, 5.65, 0, Math.PI * 2);
  ctx.fill();
  circle(5.1, '#ac777e', 0.047);
  circle(4.92, '#b28083', 0.032);
  circle(1.34, '#ae777d', 0.044);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(1.34, 0);
    ctx.bezierCurveTo(2.25, -0.25, 3.30, -0.25, 4.91, 0);
    ctx.strokeStyle = '#ad767c';
    ctx.lineWidth = 0.024;
    ctx.stroke();
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let seed = 49;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = ((seed >>> 26) - 32) * 0.15;
    for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] += noise;
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}
const lacquer = mesh(scene, new THREE.PlaneGeometry(25.6, 25.6), new THREE.MeshBasicMaterial({
  map: floorTexture(), transparent: true, opacity: 0.86, depthWrite: false,
}), 0, 0.004, 0);
lacquer.rotation.x = -Math.PI / 2;
const floorInlay = ring(scene, 5.65, 0.039, paleGold, 0.42, 0.012, -0.30);
floorInlay.scale.set(1.16, 0.55, 0.55);

const fill = new THREE.HemisphereLight('#fff0e4', '#d0807a', 1.18);
scene.add(fill);
function wash(color, intensity, x, y, z, tx, ty, tz) {
  const light = new THREE.SpotLight(color, intensity, 25, 0.72, 0.9, 2);
  light.position.set(x, y, z);
  light.target.position.set(tx, ty, tz);
  scene.add(light, light.target);
  return light;
}
const key = wash('#ffe1ca', 106, -3.6, 7.8, 4.0, -3.3, 1.5, -4.5);
const side = wash('#ffd5b5', 90, 5.2, 6.2, 2.7, 4.0, 2.1, -5.3);
for (const x of [-5.6, -2.2, 2.4, 5.7]) {
  const light = new THREE.PointLight('#ffab63', 0.62, 3.1, 2);
  light.position.set(x, 0.21, -4.73);
  scene.add(light);
}

const views = {
  wide: { eye: [0.30, 2.83, 9.40], target: [0, 0.76, -4.45] },
  stage: { eye: [-1.3, 2.25, 5.6], target: [-3.15, 2.30, -4.0] },
  diagonal: { eye: [5.8, 3.40, 6.5], target: [-1.65, 2.28, -3.25] },
};
let transition;
let needsRender = true;
controls.addEventListener('change', () => { needsRender = true; });
let currentView = 'wide';
function selectView(name, instant = false) {
  currentView = name;
  const { eye, target } = views[name];
  const next = new THREE.Vector3(...eye);
  if (camera.aspect < 1.4) next.z += Math.min(3.1, (1.4 - camera.aspect) * 3);
  const look = new THREE.Vector3(...target);
  if (name === 'wide' && camera.aspect < 0.9) {
    const shift = (0.9 - camera.aspect) / 0.44;
    next.x -= Math.min(1.9, shift * 1.9);
    look.x -= Math.min(2.4, shift * 2.4);
  }
  transition = instant ? null : {
    start: performance.now(), eye: camera.position.clone(), target: controls.target.clone(), next, look,
  };
  if (instant) {
    camera.position.copy(next);
    controls.target.copy(look);
    controls.update();
  }
  document.querySelectorAll('[data-view]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.view === name));
  });
}
function resize() {
  const { clientWidth: width, clientHeight: height } = viewport;
  camera.aspect = width / Math.max(1, height);
  camera.fov = camera.aspect > 1.9 ? 41 : camera.aspect > 1.3 ? 44 : 53;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(width, height);
  antialias.uniforms.resolution.value.set(1 / (width * renderer.getPixelRatio()), 1 / (height * renderer.getPixelRatio()));
  needsRender = true;
}
const observer = new ResizeObserver(resize);
observer.observe(viewport);
resize();
selectView('wide', true);
controls.addEventListener('start', () => { transition = null; });
document.querySelectorAll('[data-view]').forEach(button => {
  button.addEventListener('click', () => selectView(button.dataset.view));
});
document.querySelector('#reset').addEventListener('click', () => selectView('wide'));
document.querySelector('#lighting').addEventListener('click', event => {
  const button = event.currentTarget;
  const dimmed = button.getAttribute('aria-pressed') === 'false';
  button.setAttribute('aria-pressed', String(dimmed));
  button.textContent = dimmed ? 'Low light' : 'On air';
  needsRender = true;
  fill.intensity = dimmed ? 0.39 : 1.18;
  key.intensity = dimmed ? 32 : 106;
  side.intensity = dimmed ? 27 : 90;
  scene.environmentIntensity = dimmed ? 0.33 : 0.64;
  bloom.strength = dimmed ? 0.24 : 0.16;
});
document.querySelector('#capture').addEventListener('click', () => {
  composer.render();
  renderer.domElement.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studio-${currentView}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
});

renderer.setAnimationLoop(time => {
  if (transition) {
    const progress = Math.min(1, Math.max(0, (time - transition.start) / 720));
    const eased = progress * progress * (3 - 2 * progress);
    camera.position.lerpVectors(transition.eye, transition.next, eased);
    controls.target.lerpVectors(transition.target, transition.look, eased);
    if (progress === 1) transition = null;
  }
  controls.update();
  if (needsRender) {
    needsRender = false;
    composer.render();
  }
});
document.documentElement.dataset.ready = 'true';
