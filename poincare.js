import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { AXIS_POINTS, applyMuellerToPoint, colorPoints } from "./mueller.js";

const GRID_THETA_SAMPLES = Math.round(200/4);
const GRID_PHI_SAMPLES = Math.round(360/4);
const MARKER_CLICK_DISTANCE_PX = 6;

export function createPoincareScene(container, options = {}) {
  const theme = getSceneTheme();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.sceneBg);
  scene.fog = new THREE.Fog(theme.sceneBg, 5.2, 13);

  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.up.set(0, 0, 1);
  camera.position.set(3.0, -3.0, 2.0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setClearColor(theme.sceneBg, 1);
  renderer.domElement.style.touchAction = "none";
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, 0, 0);
  controls.addEventListener("dblclick", () => {
    camera.position.set(3.0, -3.0, 2.0);
    camera.up.set(0, 0, 1);
    controls.target.set(0, 0, 0);
  });

  const ambient = new THREE.AmbientLight(theme.sceneLight, 0.72);
  scene.add(ambient);

  const directional = new THREE.DirectionalLight(theme.sceneLight, 0.9);
  directional.position.set(4, 5, 2);
  scene.add(directional);

  const sphereColorStart = new THREE.Color(theme.sceneInput);
  const sphereColorEnd = new THREE.Color(theme.sceneOutput);

  const inputGrid = buildPoincareGridGroup({
    mueller: null,
    depolarization: 1,
    radius: 1.0,
    thetaSamples: GRID_THETA_SAMPLES,
    phiSamples: GRID_PHI_SAMPLES,
    colorStart: sphereColorStart,
    colorEnd: sphereColorEnd,
    opacity: 0.22,
  });
  scene.add(inputGrid);

  const outputGrid = new THREE.Group();
  scene.add(outputGrid);


  const floorGrid = makeGridHelper(3.6, 18, theme.sceneInput, theme.sceneOutput, 0.12);
  floorGrid.rotation.x = Math.PI / 2;
  floorGrid.position.z = -1.08;
  scene.add(floorGrid);

  const axesGroup = new THREE.Group();
  axesGroup.add(makeAxisLine(new THREE.Vector3(-1.1, 0, 0), new THREE.Vector3(1.1, 0, 0), theme.sceneAxis));
  axesGroup.add(makeAxisLine(new THREE.Vector3(0, -1.1, 0), new THREE.Vector3(0, 1.1, 0), theme.sceneAxis));
  axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0, -1.1), new THREE.Vector3(0, 0, 1.1), theme.sceneAxis));
  scene.add(axesGroup);

  const inputColors = colorPoints(AXIS_POINTS);
  const inputGroup = new THREE.Group();
  const outputGroup = new THREE.Group();
  const inputMarkers = [];
  const outputMarkers = [];
  const interactionTargets = [];
  scene.add(inputGroup);
  scene.add(outputGroup);

  AXIS_POINTS.forEach((point, index) => {
    const inputMarker = makeRingMarker(inputColors[index]);
    inputMarker.position.set(point[0], point[1], point[2]);
    orientMarkerRadially(inputMarker, point);
    registerMarker(inputMarker, index, "input", interactionTargets);
    inputGroup.add(inputMarker);
    inputMarkers.push(inputMarker);

    const outputMarker = makeSphereMarker(inputColors[index]);
    outputMarker.position.set(point[0], point[1], point[2]);
    registerMarker(outputMarker, index, "output", interactionTargets);
    outputGroup.add(outputMarker);
    outputMarkers.push(outputMarker);
  });

  addAxisLabels(scene, theme);

  refreshOutputGrid(outputGrid, {
    mueller: null,
    depolarization: 1,
    radius: 1,
    thetaSamples: Math.round(200/4),
    phiSamples: Math.round(360/4),
    colorStart: sphereColorStart,
    colorEnd: sphereColorEnd,
    opacity: 0.42,
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let selectedIndex = null;
  let pointerStart = null;
  let currentOutputPoints = AXIS_POINTS.map((point) => point.slice());

  renderer.domElement.addEventListener("pointerdown", handlePointerDown);
  renderer.domElement.addEventListener("pointerup", handlePointerUp);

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

  function handlePointerDown(event) {
    pointerStart = { x: event.clientX, y: event.clientY };
  }

  function handlePointerUp(event) {
    if (!pointerStart) {
      return;
    }

    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.hypot(dx, dy) > MARKER_CLICK_DISTANCE_PX) {
      return;
    }

    const pickedIndex = pickMarkerIndex(event, renderer.domElement, camera, raycaster, pointer, interactionTargets);
    if (pickedIndex === null) {
      return;
    }

    selectedIndex = pickedIndex;
    updateSelection(inputMarkers, outputMarkers, selectedIndex);
    if (typeof options.onSelect === "function") {
      options.onSelect({
        index: selectedIndex,
        input: AXIS_POINTS[selectedIndex],
        output: currentOutputPoints[selectedIndex] ?? null,
      });
    }
  }

  return {
    dispose() {
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    },
    updateOutput(points, renderOptions = {}) {
      const depolarization = typeof renderOptions.depolarization === "number" ? renderOptions.depolarization : 1;
      const visible = renderOptions.visible !== false;
      currentOutputPoints = points;
      outputGrid.visible = visible;
      outputGroup.visible = visible;
      refreshOutputGrid(outputGrid, {
        mueller: renderOptions.mueller ?? null,
        depolarization,
        radius: 1,
        thetaSamples: Math.round(200/4),
        phiSamples: Math.round(360/4),
        colorStart: sphereColorStart,
        colorEnd: sphereColorEnd,
        opacity: 0.42,
      });

      outputGroup.children.forEach((mesh, index) => {
        const point = points[index];
        mesh.visible = visible && Boolean(point);
        if (point) {
          mesh.position.set(point[0], point[1], point[2]);
        }
      });
      updateSelection(inputMarkers, outputMarkers, selectedIndex);
      if (selectedIndex !== null && typeof options.onSelect === "function") {
        options.onSelect({
          index: selectedIndex,
          input: AXIS_POINTS[selectedIndex],
          output: currentOutputPoints[selectedIndex] ?? null,
        });
      }
    },
  };
}

function makeAxisLine(start, end, color) {
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
  return new THREE.Line(geometry, material);
}

function registerMarker(marker, index, type, interactionTargets) {
  marker.userData.index = index;
  marker.userData.type = type;
  const hitTarget = makeHitTarget(type === "input" ? 0.12 : 0.1);
  hitTarget.userData.index = index;
  hitTarget.userData.type = type;
  marker.add(hitTarget);
  interactionTargets.push(marker);
}

function pickMarkerIndex(event, element, camera, raycaster, pointer, interactionTargets) {
  const rect = element.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const intersections = raycaster.intersectObjects(interactionTargets, true);
  for (const intersection of intersections) {
    const marker = findMarkerObject(intersection.object);
    if (marker && typeof marker.userData.index === "number") {
      return marker.userData.index;
    }
  }
  return null;
}

function findMarkerObject(object) {
  let current = object;
  while (current) {
    if (typeof current.userData.index === "number") {
      return current;
    }
    current = current.parent;
  }
  return null;
}

function updateSelection(inputMarkers, outputMarkers, selectedIndex) {
  inputMarkers.forEach((marker, index) => {
    const selected = index === selectedIndex;
    marker.scale.setScalar(selected ? 1.45 : 1);
    if (marker.material?.emissive) {
      marker.material.emissive.set(selected ? marker.material.color : 0x000000);
      marker.material.emissiveIntensity = selected ? 0.45 : 0;
    }
  });
  outputMarkers.forEach((marker, index) => {
    const selected = index === selectedIndex;
    marker.scale.setScalar(selected ? 1.45 : 1);
    if (marker.material?.emissive) {
      marker.material.emissive.set(selected ? marker.material.color : 0x000000);
      marker.material.emissiveIntensity = selected ? 0.45 : 0;
    }
  });
}

function orientMarkerRadially(marker, point) {
  const normal = new THREE.Vector3(point[0], point[1], point[2]).normalize();
  marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
}

function buildPoincareGridGroup(options) {
  const group = new THREE.Group();
  refreshOutputGrid(group, options);
  return group;
}

function refreshOutputGrid(group, options) {
  clearGroup(group);
  buildPoincareGridLines(group, options);
}

function buildPoincareGridLines(group, options) {
  const {
    mueller,
    depolarization,
    radius,
    thetaSamples,
    phiSamples,
    colorStart,
    colorEnd,
    opacity,
  } = options;

  const transform = createMuellerTransform(mueller, depolarization);
  const { projectionAxis, projectionMin, projectionMax } = computeProjectionRange({
    mueller,
    depolarization,
    radius,
    thetaSamples,
    phiSamples,
    transform,
  });

  const material = new THREE.LineBasicMaterial({
    transparent: true,
    opacity,
    depthWrite: false,
    vertexColors: true,
  });

  for (let thetaIndex = 0; thetaIndex < thetaSamples; thetaIndex += 1) {
    const theta = (Math.PI * thetaIndex) / (thetaSamples - 1);
    const linePoints = [];
    for (let phiIndex = 0; phiIndex < phiSamples; phiIndex += 1) {
      const phi = (2 * Math.PI * phiIndex) / (phiSamples - 1);
      const basePoint = makeSpherePoint(radius, theta, phi);
      const { point, valid } = transform(basePoint);
      if (valid) {
        linePoints.push(point);
      } else {
        if (linePoints.length > 1) {
          addColoredLine(group, linePoints, projectionAxis, projectionMin, projectionMax, colorStart, colorEnd, material);
        }
        linePoints.length = 0;
      }
    }
    if (linePoints.length > 1) {
      addColoredLine(group, linePoints, projectionAxis, projectionMin, projectionMax, colorStart, colorEnd, material);
    }
  }

  for (let phiIndex = 0; phiIndex < phiSamples; phiIndex += 1) {
    const phi = (2 * Math.PI * phiIndex) / (phiSamples - 1);
    const linePoints = [];
    for (let thetaIndex = 0; thetaIndex < thetaSamples; thetaIndex += 1) {
      const theta = (Math.PI * thetaIndex) / (thetaSamples - 1);
      const basePoint = makeSpherePoint(radius, theta, phi);
      const { point, valid } = transform(basePoint);
      if (valid) {
        linePoints.push(point);
      } else {
        if (linePoints.length > 1) {
          addColoredLine(group, linePoints, projectionAxis, projectionMin, projectionMax, colorStart, colorEnd, material);
        }
        linePoints.length = 0;
      }
    }
    if (linePoints.length > 1) {
      addColoredLine(group, linePoints, projectionAxis, projectionMin, projectionMax, colorStart, colorEnd, material);
    }
  }
}

function createMuellerTransform(mueller, depolarization) {
  if (!mueller) {
    return (point) => ({ point: point.clone(), valid: true });
  }

  return (point) => {
    const mapped = applyMuellerToPoint(mueller, [point.x, point.y, point.z], depolarization);
    if (!mapped) {
      return { point: point.clone(), valid: false };
    }
    return { point: new THREE.Vector3(mapped[0], mapped[1], mapped[2]), valid: true };
  };
}

function computeProjectionRange(options) {
  const { mueller, depolarization, radius, thetaSamples, phiSamples, transform } = options;
  if (!mueller) {
    return {
      projectionAxis: new THREE.Vector3(0, 0, 1),
      projectionMin: -1,
      projectionMax: 1,
    };
  }

  const polePositive = transform(new THREE.Vector3(0, 0, 1)).point;
  const poleNegative = transform(new THREE.Vector3(0, 0, -1)).point;
  const projectionAxis = polePositive.clone().sub(poleNegative);
  if (projectionAxis.lengthSq() < 1e-12) {
    projectionAxis.set(0, 0, 1);
  } else {
    projectionAxis.normalize();
  }

  let projectionMin = Number.POSITIVE_INFINITY;
  let projectionMax = Number.NEGATIVE_INFINITY;
  for (let thetaIndex = 0; thetaIndex < thetaSamples; thetaIndex += 1) {
    const theta = (Math.PI * thetaIndex) / (thetaSamples - 1);
    for (let phiIndex = 0; phiIndex < phiSamples; phiIndex += 1) {
      const phi = (2 * Math.PI * phiIndex) / (phiSamples - 1);
      const basePoint = makeSpherePoint(radius, theta, phi);
      const { point, valid } = transform(basePoint);
      if (!valid) {
        continue;
      }
      const projection = point.dot(projectionAxis);
      projectionMin = Math.min(projectionMin, projection);
      projectionMax = Math.max(projectionMax, projection);
    }
  }

  if (!Number.isFinite(projectionMin) || projectionMax - projectionMin < 1e-12) {
    projectionMin = -1;
    projectionMax = 1;
  }

  return { projectionAxis, projectionMin, projectionMax };
}

function addColoredLine(group, points, projectionAxis, projectionMin, projectionMax, colorStart, colorEnd, material) {
  const positions = [];
  const colors = [];
  const startColor = colorStart.clone();
  const endColor = colorEnd.clone();

  points.forEach((point) => {
    positions.push(point.x, point.y, point.z);
    const projection = point.dot(projectionAxis);
    const mix = THREE.MathUtils.clamp((projection - projectionMin) / (projectionMax - projectionMin), 0, 1);
    const color = startColor.clone().lerp(endColor, mix);
    colors.push(color.r, color.g, color.b);
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

  const line = new THREE.Line(geometry, material.clone());
  group.add(line);
}

function makeSpherePoint(radius, theta, phi) {
  return new THREE.Vector3(
    radius * Math.sin(theta) * Math.cos(phi),
    radius * Math.sin(theta) * Math.sin(phi),
    radius * Math.cos(theta)
  );
}

function clearGroup(group) {
  while (group.children.length > 0) {
    const child = group.children.pop();
    if (child.geometry) {
      child.geometry.dispose();
    }
    if (child.material) {
      child.material.dispose();
    }
  }
}

function addAxisLabels(scene, theme) {
  const labelColor = theme.sceneInput;
  const labels = [
    { text: "S1", position: new THREE.Vector3(1.15, 0.04, 0.04) },
    { text: "S2", position: new THREE.Vector3(0.04, 1.15, 0.04) },
    { text: "S3", position: new THREE.Vector3(0.04, 0.04, 1.15) },
  ];

  labels.forEach((label) => {
    const sprite = makeTextSprite(label.text, labelColor);
    sprite.position.copy(label.position);
    scene.add(sprite);
  });
}

function makeTextSprite(text, color) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const fontSize = 42;
  context.font = `600 ${fontSize}px "Space Grotesk", sans-serif`;
  const metrics = context.measureText(text);
  const padding = 18;
  canvas.width = Math.ceil(metrics.width + padding * 2);
  canvas.height = fontSize + padding * 2;

  const ctx = canvas.getContext("2d");
  ctx.font = context.font;
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  const scale = 0.0078;
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
  return sprite;
}

function makeGlowSphere(radius, color, opacity) {
  const geometry = new THREE.SphereGeometry(radius * 0.985, 48, 32);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geometry, material);
}

function makeGridHelper(size, divisions, color1, color2, opacity) {
  const helper = new THREE.GridHelper(size, divisions, color1, color2);
  const materials = Array.isArray(helper.material) ? helper.material : [helper.material];
  materials.forEach((material) => {
    material.transparent = true;
    material.opacity = opacity;
  });
  return helper;
}

function makeRingMarker(color) {
  const geometry = new THREE.TorusGeometry(0.05, 0.012, 12, 48);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2 });
  return new THREE.Mesh(geometry, material);
}

function makeSphereMarker(color) {
  const geometry = new THREE.SphereGeometry(0.045, 18, 18);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.18 });
  return new THREE.Mesh(geometry, material);
}

function makeHitTarget(radius) {
  const geometry = new THREE.SphereGeometry(radius, 12, 12);
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
}

function getSceneTheme() {
  const styles = getComputedStyle(document.documentElement);
  return {
    sceneBg: readCssVar(styles, "--scene-bg", "#040510"),
    sceneInput: readCssVar(styles, "--scene-input", "#56d9ff"),
    sceneOutput: readCssVar(styles, "--scene-output", "#d76dff"),
    sceneAxis: readCssVar(styles, "--scene-axis", "#ff8c5b"),
    sceneLight: readCssVar(styles, "--scene-light", "#ffffff"),
  };
}

function readCssVar(styles, name, fallback) {
  const value = styles.getPropertyValue(name).trim();
  return value.length ? value : fallback;
}
