// Camera view transitions. View = { position: [x,y,z], target: [x,y,z], fov, shiftY }. Pure.
const DURATION_MS = 1200;

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, k) => a + (b - a) * k;

export function lerpView(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const k = ease(t);
  return {
    position: a.position.map((v, i) => mix(v, b.position[i], k)),
    target: a.target.map((v, i) => mix(v, b.target[i], k)),
    fov: mix(a.fov, b.fov, k),
    shiftY: mix(a.shiftY ?? 0, b.shiftY ?? 0, k),
  };
}

export function transitionDuration(reduceMotion) {
  return reduceMotion ? 0 : DURATION_MS;
}
