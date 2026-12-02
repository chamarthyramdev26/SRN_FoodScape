import argon2 from 'argon2';

export const MAX_FAILED_MPIN_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

export function isValidMpinFormat(mpin) {
  return /^\d{4}$/.test(String(mpin || ''));
}

export async function hashMpin(mpin) {
  if (!isValidMpinFormat(mpin)) {
    throw new Error('MPIN must be exactly 4 digits');
  }
  return argon2.hash(String(mpin), {
    type: argon2.argon2id,
    memoryCost: 65536, // 64 MiB
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyMpin(hash, candidateMpin) {
  if (!hash || !isValidMpinFormat(candidateMpin)) {
    return false;
  }
  try {
    return await argon2.verify(hash, String(candidateMpin));
  } catch {
    return false;
  }
}

export function isAccountLocked(mpinRecord, now = new Date()) {
  if (!mpinRecord?.locked_until) return false;
  return new Date(mpinRecord.locked_until).getTime() > now.getTime();
}

export function getNextLockoutState(currentFailedAttempts, now = new Date()) {
  const nextAttempts = (currentFailedAttempts || 0) + 1;
  if (nextAttempts >= MAX_FAILED_MPIN_ATTEMPTS) {
    const lockedUntil = new Date(
      now.getTime() + LOCKOUT_MINUTES * 60 * 1000
    ).toISOString();
    return {
      failed_attempts: nextAttempts,
      locked_until: lockedUntil,
      isLocked: true,
    };
  }
  return {
    failed_attempts: nextAttempts,
    locked_until: null,
    isLocked: false,
  };
}
