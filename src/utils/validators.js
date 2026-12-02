/**
 * Client-side form validation helpers.
 */

export function isValidMobile(mobile) {
  const cleaned = String(mobile || '').replace(/\s+/g, '');
  return /^[6-9]\d{9}$/.test(cleaned);
}

export function isValidEmailOrMobile(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return false;
  if (isValidMobile(trimmed)) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidMpin(mpin) {
  return /^\d{4}$/.test(String(mpin || ''));
}

export function isValidName(name) {
  return String(name || '').trim().length >= 2;
}
