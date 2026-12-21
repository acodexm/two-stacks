import * as THREE from "three";
import { printCard } from "./card-art";

export type FanScene = { dispose: () => void; replay: () => void };

function cardModel(card: number) {
  const w = 1.32,
    h = w * 1.4,
    radius = 0.091;
  const face = new THREE.Shape();
  const x = -w / 2,
    y = -h / 2;
  face.moveTo(x + radius, y);
  face.lineTo(-x - radius, y);
  face.quadraticCurveTo(-x, y, -x, y + radius);
  face.lineTo(-x, -y - radius);
  face.quadraticCurveTo(-x, -y, -x - radius, -y);
  face.lineTo(x + radius, -y);
  face.quadraticCurveTo(x, -y, x, -y - radius);
  face.lineTo(x, y + radius);
  face.quadraticCurveTo(x, y, x + radius, y);
  const cardGroup = new THREE.Group();
  const core = new THREE.ExtrudeGeometry(face, {
    depth: 0.016,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 8,
  });
  core.translate(0, 0, -0.008);
  const paper = new THREE.Mesh(
    core,
    new THREE.MeshStandardMaterial({ color: 0xe9d2a4, roughness: 0.7 }),
  );
  paper.castShadow = true;
  cardGroup.add(paper);
  for (const side of [1, -1]) {
    const shape = new THREE.ShapeGeometry(face, 8);
    const uv = shape.getAttribute("uv");
    const pos = shape.getAttribute("position");
    for (let i = 0; i < pos.count; i++)
      uv.setXY(i, 0.5 + pos.getX(i) / w, 0.5 + pos.getY(i) / h);
    const print = new THREE.CanvasTexture(
      printCard(side > 0 ? card : "back", true),
    );
    print.colorSpace = THREE.SRGBColorSpace;
    print.anisotropy = 4;
    const mesh = new THREE.Mesh(
      shape,
      new THREE.MeshStandardMaterial({ map: print, roughness: 0.65 }),
    );
    mesh.position.z = side * 0.014;
    mesh.rotation.y = side > 0 ? 0 : Math.PI;
    mesh.receiveShadow = true;
    cardGroup.add(mesh);
  }
  return cardGroup;
}

export function mountFan(
  canvas: HTMLCanvasElement,
  reduced: boolean,
): FanScene {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(17.3, 16 / 9, 0.1, 30);
  camera.position.z = 9;
  const group = new THREE.Group();
  const models = [cardModel(25), cardModel(0), cardModel(50)]; // K hearts, A spades, Q diamonds
  group.add(...models);
  scene.add(group);
  scene.add(new THREE.HemisphereLight(0xfffcf6, 0xc3e6dc, 2.05));
  const lamp = new THREE.DirectionalLight(0xfff6df, 1.9);
  lamp.position.set(-4, 7, 10);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  Object.assign(lamp.shadow.camera, {
    left: -3,
    right: 3,
    bottom: -2,
    top: 2,
    near: 1,
    far: 24,
  });
  lamp.shadow.camera.updateProjectionMatrix();
  lamp.shadow.bias = -0.00015;
  lamp.shadow.radius = 4;
  scene.add(lamp);
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 6),
    new THREE.ShadowMaterial({ opacity: 0.18 }),
  );
  plane.position.z = -0.19;
  plane.receiveShadow = true;
  scene.add(plane);

  let frame = 0,
    start = performance.now(),
    prev = start;
  let targetX = 0,
    targetY = 0,
    tiltX = 0,
    tiltY = 0;
  let disposed = false;
  const ease = (v: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 4);
  const paint = (time: number) => {
    frame = 0;
    if (disposed) return;
    const progress = reduced ? 1 : Math.min(1, (time - start) / 900);
    const blend = 1 - Math.exp(-Math.max(0, time - prev) * 0.011);
    prev = time;
    tiltX += (targetX - tiltX) * blend;
    tiltY += (targetY - tiltY) * blend;
    group.rotation.set(-0.035 - tiltY * 0.09, tiltX * 0.16, -tiltX * 0.018);
    models.forEach((card, i) => {
      const side = i - 1;
      const t = ease((progress - (i === 1 ? 0 : i === 2 ? 0.11 : 0.04)) / 0.88);
      const bounce = Math.sin(Math.PI * Math.min(1, t)) * 0.075;
      const s = side * t;
      card.position.set(
        s * 1.065,
        (side ? -0.145 : 0.21) * t + bounce - (1 - t) * 0.13,
        side ? 0.04 : 0.27,
      );
      card.rotation.order = "ZXY";
      card.rotation.set(
        side ? -0.055 : -0.02,
        side * 0.075 + (1 - t) * 0.28,
        -s * 0.355 + (1 - t) * 0.09,
      );
    });
    renderer.render(scene, camera);
    if (
      progress < 1 ||
      Math.abs(targetX - tiltX) + Math.abs(targetY - tiltY) > 0.001
    )
      request();
  };
  function request() {
    if (!frame && !disposed) frame = requestAnimationFrame(paint);
  }
  function size() {
    if (!canvas.clientWidth) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    request();
  }
  function point(event: PointerEvent) {
    if (reduced || event.pointerType === "touch") return;
    targetX = (2 * event.clientX) / window.innerWidth - 1;
    targetY = (2 * event.clientY) / window.innerHeight - 1;
    request();
  }
  function center() {
    targetX = 0;
    targetY = 0;
    request();
  }
  const observer = new ResizeObserver(size);
  observer.observe(canvas);
  window.addEventListener("pointermove", point);
  document.documentElement.addEventListener("pointerleave", center);
  size();
  paint(performance.now());
  return {
    replay() {
      if (!reduced) {
        start = performance.now();
        request();
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", point);
      document.documentElement.removeEventListener("pointerleave", center);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      lamp.shadow.dispose();
      renderer.dispose();
    },
  };
}
