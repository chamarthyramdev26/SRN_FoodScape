import { formatIstDateTime } from './istTime.js';

export const CUSTOMER_STATUS_LABELS = {
  PENDING: 'ORDER PENDING',
  COMPLETED: 'ORDER COMPLETED',
  CANCELLED: 'ORDER CANCELLED',
  // Legacy fallbacks
  RECEIVED: 'ORDER PENDING',
  CONFIRMED: 'ORDER PENDING',
  PREPARING: 'ORDER PENDING',
  READY: 'ORDER COMPLETED',
  COLLECTED: 'ORDER COMPLETED',
};

/**
 * Computes server-side preparation elapsed time, target warnings, and estimated ready time.
 * Warnings:
 * - < 10 min: NORMAL
 * - 10 to 15 min: APPROACHING (10-minute target warning)
 * - > 15 min: DELAYED (over 15-minute target)
 */
export function computePrepTiming(order, now = new Date()) {
  const estMin = Number(
    order.estimated_prep_min_minutes || order.calculated_prep_minutes || 10
  );
  const estMax = Number(
    order.estimated_prep_max_minutes || order.calculated_prep_minutes || 15
  );
  const estimatedMinutes = Number(
    order.estimated_prep_max_minutes || order.calculated_prep_minutes || 15
  );
  const startedAt = order.preparation_started_at
    ? new Date(order.preparation_started_at)
    : null;
  const readyAt = order.ready_at ? new Date(order.ready_at) : null;

  let elapsedSeconds = 0;
  if (order.actual_prep_seconds !== null && order.actual_prep_seconds !== undefined) {
    elapsedSeconds = Number(order.actual_prep_seconds);
  } else if (startedAt) {
    const endMs = readyAt ? readyAt.getTime() : now.getTime();
    elapsedSeconds = Math.max(0, Math.floor((endMs - startedAt.getTime()) / 1000));
  }

  const elapsedMinutes = Number((elapsedSeconds / 60).toFixed(1));

  let warningLevel = 'NORMAL';
  if (order.order_status === 'PREPARING' && startedAt) {
    if (elapsedMinutes > estMax) {
      warningLevel = 'DELAYED';
    } else if (elapsedMinutes >= estMin) {
      warningLevel = 'APPROACHING';
    }
  } else if (
    order.actual_prep_seconds !== null &&
    order.actual_prep_seconds !== undefined &&
    elapsedMinutes > estMax
  ) {
    warningLevel = 'DELAYED';
  }

  const baseForEstimate = startedAt || (order.created_at ? new Date(order.created_at) : now);
  const estimatedReadyAtDate = new Date(baseForEstimate.getTime() + estMax * 60 * 1000);

  return {
    estimatedMinutes,
    estimatedMinMinutes: estMin,
    estimatedMaxMinutes: estMax,
    estimatedRangeText:
      estMin === estMax ? `${estimatedMinutes} minutes` : `${estMin}–${estMax} minutes`,
    preparationStartedAt: order.preparation_started_at || null,
    readyAt: order.ready_at || null,
    actualPrepSeconds:
      order.actual_prep_seconds !== null && order.actual_prep_seconds !== undefined
        ? Number(order.actual_prep_seconds)
        : null,
    elapsedSeconds,
    elapsedMinutes,
    warningLevel,
    isOverTarget: elapsedMinutes > estMax,
    estimatedReadyAt: estimatedReadyAtDate.toISOString(),
    estimatedReadyAtIst: formatIstDateTime(estimatedReadyAtDate.toISOString()),
  };
}

/**
 * Strips admin-only internal fields (like internal_delay_reason) before returning to customers.
 */
export function sanitizeOrderForCustomer(order, now = new Date()) {
  if (!order) return null;
  const { internal_delay_reason: _stripped, ...safeOrder } = order;
  return {
    ...safeOrder,
    customerStatusLabel:
      CUSTOMER_STATUS_LABELS[order.order_status] || order.order_status,
    istFormattedTime: formatIstDateTime(order.created_at),
    prepTiming: computePrepTiming(order, now),
  };
}
