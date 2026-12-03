import { ADMIN_COOKIE_NAME, verifyAdminToken } from '../utils/adminSession.js';

export function extractAdminToken(req) {
  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function requireAdminAuth(supabaseAdmin, jwtSecretOverride) {
  return async (req, res, next) => {
    const token = extractAdminToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Admin authentication required' });
    }

    try {
      const decoded = verifyAdminToken(token, jwtSecretOverride);
      if (!decoded?.adminId) {
        return res.status(401).json({ error: 'Invalid admin token' });
      }

      const { data: admin, error } = await supabaseAdmin
        .from('admin_users')
        .select('id, email, full_name, role, is_active, created_at')
        .eq('id', decoded.adminId)
        .eq('is_active', true)
        .maybeSingle();

      if (error || !admin) {
        return res.status(403).json({ error: 'Admin account is inactive or unauthorized' });
      }

      const isOwner = admin.role === 'owner';
      const normalizedRole = isOwner ? 'owner' : 'admin';

      req.admin = {
        id: admin.id,
        email: admin.email,
        fullName: admin.full_name,
        role: normalizedRole,
        accountType: isOwner ? 'OWNER' : 'ADMIN',
        isOwner,
      };
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired admin session' });
    }
  };
}

export function requireOwner(req, res, next) {
  if (!req.admin?.isOwner) {
    return res.status(403).json({
      error: 'Forbidden: only the Owner can manage admin accounts and ownership',
    });
  }
  return next();
}

export async function recordAuditLog(
  supabaseAdmin,
  admin,
  action,
  entityType,
  entityId = null,
  details = {}
) {
  try {
    await supabaseAdmin.from('admin_audit_logs').insert({
      admin_id: admin?.id || null,
      admin_email: admin?.email || 'system',
      admin_role: admin?.role || 'system',
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : null,
      details,
    });
  } catch {
    // Non-fatal if audit insert fails
  }
}
