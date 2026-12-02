import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';

export const SESSION_COOKIE_NAME = 'srn_session';

export function signSessionToken(payload, secretOverride) {
  const env = getEnv();
  const secret = secretOverride || env.jwtSecret;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return jwt.sign(payload, secret, {
    expiresIn: env.jwtExpiresIn,
    issuer: 'srn-foodscape',
  });
}

export function verifySessionToken(token, secretOverride) {
  const env = getEnv();
  const secret = secretOverride || env.jwtSecret;
  return jwt.verify(token, secret, { issuer: 'srn-foodscape' });
}

export function setSessionCookie(res, token) {
  const env = getEnv();
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  const env = getEnv();
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}
