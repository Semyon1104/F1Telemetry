export const DEFAULT_CLEAN_PACE_LEVEL = 1.5;
export const CLEAN_PACE_MIN = 0;
export const CLEAN_PACE_MAX = 3;

const DEFAULT_IQR_MULTIPLIER = 1.5;

const clampLevel = (level: number): number => {
  if (!Number.isFinite(level)) return DEFAULT_CLEAN_PACE_LEVEL;
  return Math.min(CLEAN_PACE_MAX, Math.max(CLEAN_PACE_MIN, level));
};

/**
 * Upper cutoff for clean pace.
 *
 * Level 1.5 keeps the original Tukey fence (Q3 + 1.5 * IQR).
 * Lower levels tighten it down to Q1 at level 0, removing the slowest 75%.
 * Higher levels loosen it up to Q3 + 3 * IQR.
 */
export const cleanPaceUpperBound = (times: number[], level: number): number | null => {
  const validTimes = times.filter((time) => Number.isFinite(time));
  if (validTimes.length === 0) return null;
  if (validTimes.length < 4) return Math.max(...validTimes);

  const sorted = [...validTimes].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  const iqr = Math.max(0, q3 - q1);
  const clamped = clampLevel(level);

  if (clamped <= DEFAULT_IQR_MULTIPLIER) {
    const defaultBound = q3 + DEFAULT_IQR_MULTIPLIER * iqr;
    const ratio = clamped / DEFAULT_IQR_MULTIPLIER;
    return q1 + (defaultBound - q1) * ratio;
  }

  return q3 + clamped * iqr;
};

export const filterCleanPaceTimes = (
  times: number[],
  enabled: boolean,
  level: number,
): number[] => {
  if (!enabled || times.length < 4) return times;
  const upperBound = cleanPaceUpperBound(times, level);
  if (upperBound === null) return times;
  return times.filter((time) => time <= upperBound);
};
