import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { AXIS_POINTS, colorPoints } from "./mueller.js";

export function createPoincareScene(container) {
  const theme = getSceneTheme();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.sceneBg);

  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );
  camera.position.set(2.8, 2.2, 2.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.addEventListener("dblclick", () => {
    camera.position.set(2.8, 2.2, 2.4);
    controls.target.set(0, 0, 0);
  });

  const ambient = new THREE.AmbientLight(theme.sceneLight, 0.75);
  scene.add(ambient);
  const directional = new THREE.DirectionalLight(theme.sceneLight, 0.8);
  directional.position.set(4, 5, 2);
  scene.add(directional);

  const sphereGeometry = new THREE.SphereGeometry(1, 48, 32);
  const sphereMaterial = new THREE.MeshBasicMaterial({
    color: theme.sceneSphere,
    wireframe: true,
    transparent: true,
    opacity: 0.35,
  });
  const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
  scene.add(sphere);

  const axesGroup = new THREE.Group();
  axesGroup.add(makeAxisLine(new THREE.Vector3(-1.1, 0, 0), new THREE.Vector3(1.1, 0, 0), theme.sceneAxis));
  axesGroup.add(makeAxisLine(new THREE.Vector3(0, -1.1, 0), new THREE.Vector3(0, 1.1, 0), theme.sceneAxis));
  axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0, -1.1), new THREE.Vector3(0, 0, 1.1), theme.sceneAxis));
  scene.add(axesGroup);

  const inputGroup = new THREE.Group();
  const outputGroup = new THREE.Group();
  scene.add(inputGroup);
  scene.add(outputGroup);

  const inputColors = colorPoints(AXIS_POINTS);
  const inputMeshes = AXIS_POINTS.map((point, index) => {
    const ring = makeRingMarker(inputColors[index]);
    ring.position.set(point[0], point[1], point[2]);
    inputGroup.add(ring);
    return ring;
  });

  const outputMeshes = AXIS_POINTS.map((point) => {
    const sphereMarker = makeSphereMarker(theme.sceneOutput);
    sphereMarker.position.set(point[0], point[1], point[2]);
    outputGroup.add(sphereMarker);
    return sphereMarker;
  });

  function render() {
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(container);

  render();

  return {
    dispose() {
      resizeObserver.disconnect();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    },
    updateOutput(points) {
      outputMeshes.forEach((mesh, index) => {
        const point = points[index];
        mesh.visible = Boolean(point);
        if (point) {
          mesh.position.set(point[0], point[1], point[2]);
        }
      });
    },
  };
}

function makeAxisLine(start, end, color) {
  const material = new THREE.LineBasicMaterial({ color, linewidth: 2 });
  const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
  return new THREE.Line(geometry, material);
}

function makeRingMarker(color) {
  const geometry = new THREE.TorusGeometry(0.05, 0.012, 12, 48);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2 });
  return new THREE.Mesh(geometry, material);
}

function makeSphereMarker(color) {
  const geometry = new THREE.SphereGeometry(0.045, 18, 18);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.15 });
  return new THREE.Mesh(geometry, material);
}

function getSceneTheme() {
  const styles = getComputedStyle(document.documentElement);
  return {
    sceneBg: readCssVar(styles, "--scene-bg", "#f7efe4"),
    sceneSphere: readCssVar(styles, "--scene-sphere", "#f9e9d6"),
    sceneAxis: readCssVar(styles, "--scene-axis", "#e07a3f"),
    sceneOutput: readCssVar(styles, "--scene-output", "#1e3f66"),
    sceneLight: readCssVar(styles, "--scene-light", "#ffffff"),
  };
}

function readCssVar(styles, name, fallback) {
  const value = styles.getPropertyValue(name).trim();
  return value.length ? value : fallback;
}
