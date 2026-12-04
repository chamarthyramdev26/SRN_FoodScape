import { Router } from 'express';
import {
  canAdminAccessRestaurant,
  requireAdminAuth,
} from '../../middleware/adminAuth.js';
import { formatIstDateTime } from '../../utils/istTime.js';

function formatNotification(row) {
  return {
    ...row,
    total_amount: Number(row.total_amount || 0),
    istCreatedAt: formatIstDateTime(row.created_at),
  };
}

export function createAdminNotificationsRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);
  const sseClients = new Set();
  let realtimeSubscribed = false;

  function ensureRealtimeBridge() {
    if (realtimeSubscribed || typeof supabaseAdmin.channel !== 'function') {
      return;
    }
    realtimeSubscribed = true;

    supabaseAdmin
      .channel('admin-notifications-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'admin_notifications' },
        (payload) => {
          if (!payload?.new) return;
          const formatted = formatNotification(payload.new);
          const dataLine = `event: new_order\ndata: ${JSON.stringify(formatted)}\n\n`;
          for (const client of sseClients) {
            if (
              payload.new.restaurant_id &&
              !canAdminAccessRestaurant(client.admin, payload.new.restaurant_id)
            ) {
              continue;
            }
            try {
              client.res.write(dataLine);
            } catch {
              sseClients.delete(client);
            }
          }
        }
      )
      .subscribe();
  }

  router.get('/', auth, async (req, res) => {
    try {
      let query = supabaseAdmin
        .from('admin_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (!req.admin.isOwner) {
        const allowed = req.admin.assignedRestaurantIds || [];
        if (allowed.length === 0) {
          return res.json({ notifications: [], unreadCount: 0 });
        }
        query = query.in('restaurant_id', allowed);
      }

      const { data, error } = await query;

      if (error) {
        return res.status(500).json({ error: 'Failed to load admin notifications' });
      }

      const notifications = (data || []).map(formatNotification);
      const unreadCount = notifications.filter((n) => !n.is_read).length;

      return res.json({ notifications, unreadCount });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Notifications fetch failed' });
    }
  });

  router.get('/stream', auth, (req, res) => {
    ensureRealtimeBridge();

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    const client = { res, admin: req.admin };
    sseClients.add(client);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(client);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(client);
    });
  });

  router.patch('/:id/read', auth, async (req, res) => {
    const { data, error } = await supabaseAdmin
      .from('admin_notifications')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error || !data) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    return res.json({ notification: formatNotification(data) });
  });

  router.post('/read-all', auth, async (_req, res) => {
    const { error } = await supabaseAdmin
      .from('admin_notifications')
      .update({ is_read: true })
      .eq('is_read', false);

    if (error) {
      return res.status(500).json({ error: 'Failed to mark notifications read' });
    }
    return res.json({ ok: true });
  });

  return router;
}
