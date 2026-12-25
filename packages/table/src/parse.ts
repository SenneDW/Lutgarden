/**
 * Checks for what comes in over the network. Nothing in a message is trusted: every field is
 * checked for its type and size, and a new object is built from what is known, so anything
 * extra stays behind.
 */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A card id: the server hands them out, and they are always short. */
export const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 16;

/** A list of card ids of this length; null when it is anything else. */
export function parseIds(
  value: unknown,
  min: number,
  max: number,
): string[] | null {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    return null;
  }
  return value.every(isId) ? [...value] : null;
}

/** A whole number from `min` to `max`: never NaN, infinite or a fraction. */
export const isWhole = (
  value: unknown,
  min: number,
  max: number,
): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;
