/**
 * India Standard Time (Asia/Kolkata) formatting & daily business-date helpers.
 */

export function formatIstDateTime(isoString) {
  const date = isoString ? new Date(isoString) : new Date();
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  }).format(date);
}

export function formatIstTimeOnly(isoString) {
  const date = isoString ? new Date(isoString) : new Date();
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata timezone for a Date or ISO timestamp.
 */
export function getIstDateKey(isoOrDate) {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Resolves the business date (YYYY-MM-DD in Asia/Kolkata) for an order record,
 * falling back to converting created_at to Asia/Kolkata for legacy orders.
 */
export function getOrderBusinessDate(order) {
  if (order?.ist_order_date && /^\d{4}-\d{2}-\d{2}$/.test(String(order.ist_order_date))) {
    return String(order.ist_order_date);
  }
  return getIstDateKey(order?.created_at);
}

export function formatIstDateLabel(dateKey) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) {
    return {
      dateKey: '',
      weekday: '',
      dayNum: '',
      monthShort: '',
      fullDateLabel: String(dateKey || ''),
    };
  }
  // Noon UTC avoids any boundary shift when formatting in Asia/Kolkata
  const anchor = new Date(`${dateKey}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(anchor);
  const dayNum = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
  }).format(anchor);
  const monthShort = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
  }).format(anchor);
  const year = dateKey.slice(0, 4);

  return {
    dateKey,
    weekday,
    dayNum,
    monthShort,
    fullDateLabel: `${dayNum} ${monthShort} ${year} (${weekday})`,
  };
}

/**
 * Formats an Order ID as SRN-[TOTAL AMOUNT]-[DD]-[ORDER SEQUENCE]
 * e.g. SRN-109-03-001, SRN-250-03-002.
 */
export function formatOrderCode({ totalAmount, istDateKey, sequence }) {
  const num = Number(totalAmount || 0);
  const amountStr = Number.isInteger(num)
    ? String(num)
    : String(Number(num.toFixed(2)));
  const dayStr = String(istDateKey || getIstDateKey()).slice(8, 10);
  const seqStr = String(Math.max(1, Number(sequence || 1))).padStart(3, '0');
  return `SRN-${amountStr}-${dayStr}-${seqStr}`;
}
