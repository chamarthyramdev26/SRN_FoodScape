/**
 * Configurable server-side order preparation time estimator.
 * Rules can be adjusted here without modifying checkout or routes.
 */

export const PREP_ESTIMATE_CONFIG = {
  // Batching increment per extra unit of the same item (0.25 = +25% of item base prep per extra unit)
  quantityIncrementRatio: 0.25,
  // Optional global buffer minutes added to every order
  additionalBufferMinutes: 0,
  minMinutes: 1,
  maxMinutes: 120,
};

/**
 * Calculates estimated order preparation minutes from ordered items.
 * @param {Array<{ prepTimeMins: number, quantity: number }>} items
 * @param {typeof PREP_ESTIMATE_CONFIG} config
 * @returns {number}
 */
export function calculateOrderPrepEstimateMinutes(
  items = [],
  config = PREP_ESTIMATE_CONFIG
) {
  if (!Array.isArray(items) || items.length === 0) {
    return 10;
  }

  let maxParallelMins = 1;
  for (const item of items) {
    const base = Math.max(1, Number(item.prepTimeMins || 10));
    const qty = Math.max(1, Number(item.quantity || 1));
    const effective =
      base + Math.ceil((qty - 1) * base * config.quantityIncrementRatio);
    if (effective > maxParallelMins) {
      maxParallelMins = effective;
    }
  }

  const withBuffer = maxParallelMins + Number(config.additionalBufferMinutes || 0);
  return Math.min(
    config.maxMinutes,
    Math.max(config.minMinutes, withBuffer)
  );
}
