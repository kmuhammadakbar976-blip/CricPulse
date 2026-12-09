// The API sometimes returns null or a missing field where a list is expected
// (for example `innings` on a match that has not started). Always read lists through this.
export const asArray = (value) => (Array.isArray(value) ? value : []);

export const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export const percent = (part, whole) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0);
