import {
  AXIS_POINTS,
  applyMuellerToPoint,
  hwp,
  parseCustomMueller,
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
  customMueller: document.getElementById("customMueller"),
  threeContainer: document.getElementById("threeContainer"),
};

const state = {
  scene: null,
  selectedChapter: "poincare",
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
    [elements.deltaSlider, elements.deltaValue, (value) => value.toFixed(2)],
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

  elements.customMueller.addEventListener("input", updateScene);

  state.scene = createPoincareScene(elements.threeContainer);
  syncControlVisibility();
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
    const isWaveplate = control === "waveplate" && (mode === "waveplate" || mode === "qwp" || mode === "hwp");
    const isVisible = control === mode || isWaveplate;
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
  const delta = Number(elements.deltaSlider.value);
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
  } else if (mode === "custom") {
    mueller = parseCustomMueller(elements.customMueller.value) || waveplate(theta, delta);
  }

  const outputPoints = AXIS_POINTS.map((point) => applyMuellerToPoint(mueller, point, depolarization));
  state.scene.updateOutput(outputPoints);
}

initialize();
