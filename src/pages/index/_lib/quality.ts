// Quality helpers for the HLS player: building the menu options and
// choosing which stream variant matches the user's preference.

/** "auto" lets the player adapt to bandwidth; a number is a target height (e.g. 720). */
export type QualityPref = "auto" | number;

export type QualityOption = {
  levelIndex: number;
  height: number;
  label: string;
};

export const DEFAULT_QUALITY: QualityPref = 720;

const STORAGE_KEY = "streamtv:quality";

type LevelLike = { height: number; bitrate: number };

/**
 * One option per distinct resolution (highest bitrate wins), sorted from
 * highest to lowest. Levels without a known height are skipped.
 */
export function buildQualityOptions(levels: ReadonlyArray<LevelLike>): QualityOption[] {
  const bestByHeight = new Map<number, { index: number; bitrate: number }>();
  levels.forEach((level, index) => {
    if (level.height <= 0) return;
    const existing = bestByHeight.get(level.height);
    if (!existing || level.bitrate > existing.bitrate) {
      bestByHeight.set(level.height, { index, bitrate: level.bitrate });
    }
  });

  return [...bestByHeight.entries()]
    .sort(([a], [b]) => b - a)
    .map(([height, { index }]) => ({
      levelIndex: index,
      height,
      label: `${height}p`,
    }));
}

/**
 * Returns the option to play for a preference, or null for automatic mode.
 * Picks the highest option at or below the target; if every option is above
 * the target, falls back to the lowest one available.
 */
export function pickQualityOption(
  options: ReadonlyArray<QualityOption>,
  pref: QualityPref
): QualityOption | null {
  if (pref === "auto" || options.length === 0) return null;
  const atOrBelow = options.find((o) => o.height <= pref);
  return atOrBelow ?? options[options.length - 1] ?? null;
}

export function loadQualityPref(): QualityPref {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "auto") return "auto";
    const height = Number(raw);
    return Number.isFinite(height) && height > 0 ? height : DEFAULT_QUALITY;
  } catch {
    return DEFAULT_QUALITY;
  }
}

export function saveQualityPref(pref: QualityPref): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(pref));
  } catch {
    // Storage can be unavailable (private mode); the choice just won't persist.
  }
}
