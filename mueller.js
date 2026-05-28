export const AXIS_POINTS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export const AXIS_POINT_COLORS = {
  "S1+": "saddlebrown",
  "S1-": "green",
  "S2+": "blue",
  "S2-": "black",
  "S3+": "magenta",
  "S3-": "cyan",
};

export const OTHER_POINT_COLOR = "#b48bd6";

export function polarizer(thetaRad, extinctionRatio) {
  const c = Math.cos(2 * thetaRad);
  const s = Math.sin(2 * thetaRad);
  const px = extinctionRatio / (1 + extinctionRatio);
  const py = 1 / (1 + extinctionRatio);

  const b = px * px - py * py;
  const cTerm = 2 * px * py;

  return [
    [1, b * c, b * s, 0],
    [b * c, c * c + cTerm * s * s, (1 - cTerm) * c * s, 0],
    [b * s, (1 - cTerm) * c * s, s * s + cTerm * c * c, 0],
    [0, 0, 0, cTerm],
  ];
}

export function waveplate(thetaRad, deltaRad) {
  const c = Math.cos(2 * thetaRad);
  const s = Math.sin(2 * thetaRad);
  const delta = deltaRad;

  return [
    [1, 0, 0, 0],
    [0, c * c + s * s * Math.cos(delta), c * s * (1 - Math.cos(delta)), s * Math.sin(delta)],
    [0, c * s * (1 - Math.cos(delta)), s * s + c * c * Math.cos(delta), -c * Math.sin(delta)],
    [0, -s * Math.sin(delta), c * Math.sin(delta), Math.cos(delta)],
  ];
}

export function qwp(thetaRad) {
  return waveplate(thetaRad, Math.PI / 2);
}

export function hwp(thetaRad) {
  return waveplate(thetaRad, Math.PI);
}

export function applyMuellerToPoint(mueller, stokes, depolarization) {
  if (!mueller) {
    return [stokes[0], stokes[1], stokes[2]];
  }

  const sIn = [1, stokes[0], stokes[1], stokes[2]];
  const sOut = multiplyMatrixVector(mueller, sIn);
  sOut[1] *= depolarization;
  sOut[2] *= depolarization;
  sOut[3] *= depolarization;

  if (Math.abs(sOut[0]) < 1e-12) {
    return null;
  }

  return [sOut[1] / sOut[0], sOut[2] / sOut[0], sOut[3] / sOut[0]];
}

export function classifyAxisPoint(point, tol = 1e-6) {
  const close = (a, b) => Math.abs(a - b) <= tol;
  if (close(point[0], 1) && close(point[1], 0) && close(point[2], 0)) return "S1+";
  if (close(point[0], -1) && close(point[1], 0) && close(point[2], 0)) return "S1-";
  if (close(point[0], 0) && close(point[1], 1) && close(point[2], 0)) return "S2+";
  if (close(point[0], 0) && close(point[1], -1) && close(point[2], 0)) return "S2-";
  if (close(point[0], 0) && close(point[1], 0) && close(point[2], 1)) return "S3+";
  if (close(point[0], 0) && close(point[1], 0) && close(point[2], -1)) return "S3-";
  return null;
}

export function colorPoints(points) {
  return points.map((point) => {
    const key = classifyAxisPoint(point);
    if (!key) return OTHER_POINT_COLOR;
    return AXIS_POINT_COLORS[key];
  });
}

function multiplyMatrixVector(matrix, vector) {
  const out = [0, 0, 0, 0];
  for (let i = 0; i < 4; i += 1) {
    let sum = 0;
    for (let j = 0; j < 4; j += 1) {
      sum += matrix[i][j] * vector[j];
    }
    out[i] = sum;
  }
  return out;
}

function zero4x4() {
  return [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
}

function addMatrices(a, b) {
  const out = zero4x4();
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      out[row][col] = a[row][col] + b[row][col];
    }
  }
  return out;
}

function scaleMatrix(matrix, scale) {
  const out = zero4x4();
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      out[row][col] = matrix[row][col] * scale;
    }
  }
  return out;
}

function seededUnit(index, seed) {
  const value = Math.sin((index + 1) * 127.1 + seed * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

function noise2d(x, y) {
  const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453123;
  return value - Math.floor(value);
}
