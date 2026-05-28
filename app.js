import {
  AXIS_POINTS,
  applyMuellerToPoint,
  classifyAxisPoint,
  hwp,
  polarizer,
  qwp,
  waveplate,
} from "./mueller.js";
import { createPoincareScene } from "./poincare.js";

const elements = {
  chapterSelect: document.getElementById("chapterSelect"),
  componentSelect: document.getElementById("componentSelect"),
  controlsPoincare: document.getElementById("controlsPoincare"),
  controlsMedia: document.getElementById("controlsMedia"),
  chapterPoincare: document.getElementById("chapterPoincare"),
  chapterMedia: document.getElementById("chapterMedia"),
  thetaSlider: document.getElementById("thetaSlider"),
  thetaValue: document.getElementById("thetaValue"),
  deltaSlider: document.getElementById("deltaSlider"),
  deltaValue: document.getElementById("deltaValue"),
  polarizerAngle: document.getElementById("polarizerAngle"),
  polarizerValue: document.getElementById("polarizerValue"),
  extRatio: document.getElementById("extRatio"),
  extRatioValue: document.getElementById("extRatioValue"),
  depolarization: document.getElementById("depolarization"),
  depolarizationValue: document.getElementById("depolarizationValue"),
  polarizationInput: document.getElementById("polarizationInput"),
  polarizationOutput: document.getElementById("polarizationOutput"),
  muellerMatrix: document.getElementById("muellerMatrix"),
  threeContainer: document.getElementById("threeContainer"),
};

const state = {
  scene: null,
  selectedChapter: "poincare",
  selectedPolarization: null,
};

const controlGroups = Array.from(document.querySelectorAll("[data-control]"));

function initialize() {
  elements.chapterSelect.addEventListener("change", handleChapterChange);
  elements.componentSelect.addEventListener("change", () => {
    syncControlVisibility();
    updateScene();
  });

  const sliders = [
    [elements.thetaSlider, elements.thetaValue, (value) => value.toFixed(1)],
    [elements.deltaSlider, elements.deltaValue, (value) => `${value.toFixed(2)}π`],
    [elements.polarizerAngle, elements.polarizerValue, (value) => value.toFixed(1)],
    [elements.extRatio, elements.extRatioValue, (value) => Math.round(value)],
    [elements.depolarization, elements.depolarizationValue, (value) => value.toFixed(2)],
  ];

  sliders.forEach(([slider, label, formatter]) => {
    slider.addEventListener("input", () => {
      label.textContent = formatter(Number(slider.value));
      updateScene();
    });
    label.textContent = formatter(Number(slider.value));
  });
  state.scene = createPoincareScene(elements.threeContainer, { onSelect: handlePolarizationSelect });
  syncControlVisibility();
  renderPolarizationViewer(null, null);
  updateScene();
}

function handleChapterChange(event) {
  state.selectedChapter = event.target.value;
  const showPoincare = state.selectedChapter === "poincare";
  elements.chapterPoincare.classList.toggle("chapter--hidden", !showPoincare);
  elements.chapterMedia.classList.toggle("chapter--hidden", showPoincare);
  elements.controlsPoincare.classList.toggle("controls--hidden", !showPoincare);
  elements.controlsMedia.classList.toggle("controls--hidden", showPoincare);
}

function syncControlVisibility() {
  const mode = elements.componentSelect.value;
  controlGroups.forEach((group) => {
    const control = group.dataset.control;
    const isRetarderAngle = control === "retarder-angle" && (mode === "waveplate" || mode === "qwp" || mode === "hwp");
    const isVisible = control === mode || isRetarderAngle;
    group.style.display = isVisible ? "grid" : "none";
  });
}

function updateScene() {
  if (!state.scene) {
    return;
  }

  const depolarization = Number(elements.depolarization.value);
  const mode = elements.componentSelect.value;
  const theta = (Number(elements.thetaSlider.value) * Math.PI) / 180;
  const delta = Number(elements.deltaSlider.value) * Math.PI;
  const polarizerAngle = (Number(elements.polarizerAngle.value) * Math.PI) / 180;
  const extRatio = Number(elements.extRatio.value);

  let mueller = null;
  if (mode === "polarizer") {
    mueller = polarizer(polarizerAngle, extRatio);
  } else if (mode === "qwp") {
    mueller = qwp(theta);
  } else if (mode === "hwp") {
    mueller = hwp(theta);
  } else if (mode === "waveplate") {
    mueller = waveplate(theta, delta);
  }

  const outputPoints = AXIS_POINTS.map((point) => applyMuellerToPoint(mueller, point, depolarization));
  state.scene.updateOutput(outputPoints, { mueller, depolarization });
  renderMuellerMatrix(mueller);
}

function handlePolarizationSelect(selection) {
  state.selectedPolarization = selection;
  renderPolarizationViewer(selection.input, selection.output);
}

function renderPolarizationViewer(input, output) {
  elements.polarizationInput.innerHTML = formatPolarizationBlock(input, "No input selected");
  elements.polarizationOutput.innerHTML = formatPolarizationBlock(output, "No output selected");
}

function renderMuellerMatrix(mueller) {
  elements.muellerMatrix.innerHTML = formatMuellerMatrix(mueller);
}

function formatMuellerMatrix(mueller) {
  if (!mueller) {
    return `<div class="polarization-empty">No component selected</div>`;
  }
  const rows = mueller.map((row) =>
    row.map((val) => `<td>${val.toFixed(2)}</td>`).join("")
  );
  return `<table class="mueller-table">${rows.map((r) => `<tr>${r}</tr>`).join("")}</table>`;
}

function formatPolarizationBlock(point, emptyText) {
  if (!point) {
    return `<div class="polarization-empty">${emptyText}. Click a colored ring or point in the sphere to inspect the input into output polarization.</div>`;
  }

  const axisLabel = classifyAxisPoint(point);
  const name = axisLabel ? formatAxisName(axisLabel) : "General polarization";
  const degree = Math.hypot(point[0], point[1], point[2]);
  const azimuth = 0.5 * Math.atan2(point[1], point[0]);
  const ellipticity = degree === 0 ? NaN : 0.5 * Math.asin(point[2] / degree);
  const azimuthText = degree === 0 ? "undefined" : `${radiansToDegrees(azimuth).toFixed(2)}°`;
  const ellipticityText = degree === 0 ? "undefined" : Number.isNaN(ellipticity) ? "not physical" : `${radiansToDegrees(ellipticity).toFixed(2)}°`;

  return `
    <div class="polarization-name">${name}</div>
    ${makePolarizationEllipseSvg(point)}
    <div class="polarization-grid">
      <span>S1</span><strong>${formatNumber(point[0])}</strong>
      <span>S2</span><strong>${formatNumber(point[1])}</strong>
      <span>S3</span><strong>${formatNumber(point[2])}</strong>
      <span>DoP</span><strong>${formatNumber(degree)}</strong>
      <span>ψ</span><strong>${azimuthText}</strong>
      <span>χ</span><strong>${ellipticityText}</strong>
    </div>
  `;
}

function makePolarizationEllipseSvg(point) {
  const degree = Math.hypot(point[0], point[1], point[2]);
  if (degree === 0) {
    return `
      <svg class="polarization-ellipse" viewBox="0 0 180 120" role="img" aria-label="Undefined polarization ellipse">
        <line class="polarization-ellipse__axis" x1="12" y1="60" x2="168" y2="60"></line>
        <line class="polarization-ellipse__axis" x1="90" y1="12" x2="90" y2="108"></line>
        <circle class="polarization-ellipse__origin" cx="90" cy="60" r="2.5"></circle>
      </svg>
    `;
  }

  const s1 = point[0] / degree;
  const s2 = point[1] / degree;
  const s3 = point[2] / degree;
  const psi = 0.5 * Math.atan2(s2, s1);
  const chi = 0.5 * Math.asin(s3);
  const major = 62;
  const minor = Math.max(0.1, Math.abs(major * Math.tan(chi)));
  const rotation = radiansToDegrees(psi);

  let handednessArrows = "";
  const circularFraction = Math.abs(point[2]) / degree;
  if (circularFraction > 0.05) {
    handednessArrows = makeHandednessArrows(s3, psi, chi, major, minor);
  }

  return `
    <svg class="polarization-ellipse" viewBox="0 0 180 120" role="img" aria-label="Polarization ellipse">
      <line class="polarization-ellipse__axis" x1="12" y1="60" x2="168" y2="60"></line>
      <line class="polarization-ellipse__axis" x1="90" y1="12" x2="90" y2="108"></line>
      <text class="polarization-ellipse__label" x="158" y="54">Ex</text>
      <text class="polarization-ellipse__label" x="96" y="20">Ey</text>
      <ellipse class="polarization-ellipse__curve" cx="90" cy="60" rx="${major.toFixed(2)}" ry="${minor.toFixed(2)}" transform="rotate(${-rotation.toFixed(2)} 90 60)"></ellipse>
      <line class="polarization-ellipse__major" x1="${(90 - Math.cos(psi) * major).toFixed(2)}" y1="${(60 + Math.sin(psi) * major).toFixed(2)}" x2="${(90 + Math.cos(psi) * major).toFixed(2)}" y2="${(60 - Math.sin(psi) * major).toFixed(2)}"></line>
      <circle class="polarization-ellipse__origin" cx="90" cy="60" r="2.5"></circle>
      ${handednessArrows}
    </svg>
  `;
}

function makeHandednessArrows(s3, psi, chi, major, minor) {
  const cosPsi = Math.cos(psi);
  const sinPsi = Math.sin(psi);
  const isClockwise = s3 > 0;
  const t0 = Math.atan2(major * sinPsi, minor * cosPsi);
  const t1 = t0;
  const t2 = t0 + Math.PI;
  const p1 = makeEllipsePointAndTangent(t1, psi, major, minor, isClockwise);
  const p2 = makeEllipsePointAndTangent(t2, psi, major, minor, isClockwise);

  return `
    ${makeTangentArrow(p1.x, p1.y, p1.dx, p1.dy)}
    ${makeTangentArrow(p2.x, p2.y, p2.dx, p2.dy)}
  `;
}

function makeEllipsePointAndTangent(t, psi, major, minor, isClockwise) {
  const cosPsi = Math.cos(psi);
  const sinPsi = Math.sin(psi);
  const cosT = Math.cos(t);
  const sinT = Math.sin(t);
  const x = 90 + major * cosT * cosPsi + minor * sinT * sinPsi;
  const y = 60 - major * cosT * sinPsi + minor * sinT * cosPsi;
  let dx = -major * sinT * cosPsi + minor * cosT * sinPsi;
  let dy = major * sinT * sinPsi + minor * cosT * cosPsi;
  if (!isClockwise) {
    dx = -dx;
    dy = -dy;
  }

  return { x, y, dx, dy };
}

function makeTangentArrow(x, y, tangentX, tangentY) {
  let dx = tangentX;
  let dy = tangentY;
  const length = Math.hypot(dx, dy);
  dx /= length;
  dy /= length;

  const arrowLength = 16;
  const headLength = 5;
  const headWidth = 4;
  const startX = x - dx * arrowLength * 0.5;
  const startY = y - dy * arrowLength * 0.5;
  const endX = x + dx * arrowLength * 0.5;
  const endY = y + dy * arrowLength * 0.5;
  const baseX = endX - dx * headLength;
  const baseY = endY - dy * headLength;
  const normalX = -dy;
  const normalY = dx;

  return `
    <polygon class="polarization-ellipse__handedness" points="${endX.toFixed(2)},${endY.toFixed(2)} ${(baseX + normalX * headWidth).toFixed(2)},${(baseY + normalY * headWidth).toFixed(2)} ${(baseX - normalX * headWidth).toFixed(2)},${(baseY - normalY * headWidth).toFixed(2)}"></polygon>
  `;
}

function formatAxisName(axisLabel) {
  const names = {
    "S1+": "S1+ linear",
    "S1-": "S1- linear",
    "S2+": "S2+ linear",
    "S2-": "S2- linear",
    "S3+": "S3+ circular",
    "S3-": "S3- circular",
  };
  return names[axisLabel];
}

function formatNumber(value) {
  return Math.abs(value) < 5e-7 ? "0.000" : value.toFixed(3);
}

function radiansToDegrees(value) {
  return (value * 180) / Math.PI;
}

initialize();
