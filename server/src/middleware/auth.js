import { SESSION_COOKIE_NAME, verifySessionToken } from '../utils/session.js';

export function extractTokenFromRequest(req) {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function requireAuth(jwtSecretOverride) {
  return (req, res, next) => {
    const token = extractTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    try {
      const decoded = verifySessionToken(token, jwtSecretOverride);
      req.user = {
        customerId: decoded.customerId,
        name: decoded.name,
        mobile: decoded.mobile || null,
        email: decoded.email || null,
      };
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
  };
}

export function optionalAuth(jwtSecretOverride) {
  return (req, _res, next) => {
    const token = extractTokenFromRequest(req);
    if (!token) {
      req.user = null;
      return next();
    }
    try {
      const decoded = verifySessionToken(token, jwtSecretOverride);
      req.user = {
        customerId: decoded.customerId,
        name: decoded.name,
        mobile: decoded.mobile || null,
        email: decoded.email || null,
      };
    } catch {
      req.user = null;
    }
    return next();
  };
}

export function requireAdmin(supabaseAdmin) {
  return async (req, res, next) => {
    if (!req.user?.email) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    const { data, error } = await supabaseAdmin
      .from('admin_users')
      .select('id, role, is_active')
      .eq('email', req.user.email)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !data) {
      return res.status(403).json({ error: 'Forbidden: admin privileges required' });
    }
    req.admin = data;
    return next();
  };
}
