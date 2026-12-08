import { cleanSizes, DEFAULT_SIZES, type PictureSizes } from "./picture-sizes";
import { getSetting, setSetting } from "./settings";

const KEY = "picture_sizes";

/** The printed picture sizes the office chose (the defaults until it saves its own). */
export function pictureSizes(): PictureSizes {
  const saved = getSetting(KEY);
  if (!saved) return { ...DEFAULT_SIZES };
  try {
    return cleanSizes(JSON.parse(saved));
  } catch {
    return { ...DEFAULT_SIZES };
  }
}

export function savePictureSizes(input: Partial<Record<keyof PictureSizes, unknown>>): PictureSizes {
  const sizes = cleanSizes(input);
  setSetting(KEY, JSON.stringify(sizes));
  return sizes;
}
