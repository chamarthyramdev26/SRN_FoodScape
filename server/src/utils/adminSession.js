import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';

export const ADMIN_COOKIE_NAME = 'srn_admin_session';

export function signAdminToken(payload, secretOverride) {
  const env = getEnv();
  const secret = secretOverride || env.jwtSecret;
  if (!secret) throw new Error('JWT_SECRET is not configured');

  return jwt.sign(payload, secret, {
    expiresIn: '12h',
    issuer: 'srn-foodscape',
    audience: 'srn-admin',
  });
}

export function verifyAdminToken(token, secretOverride) {
  const env = getEnv();
  const secret = secretOverride || env.jwtSecret;
  return jwt.verify(token, secret, {
    issuer: 'srn-foodscape',
    audience: 'srn-admin',
  });
}

export function setAdminCookie(res, token) {
  const env = getEnv();
  res.cookie(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAdminCookie(res) {
  const env = getEnv();
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}
