import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest, getApiBaseUrl } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

function playChime() {
  try {
    if (localStorage.getItem('srn_admin_notif_sound') === 'false') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio autoplay blocks
  }
}

async function showBrowserNotification(notif, onClickNavigate) {
  try {
    if (localStorage.getItem('srn_admin_browser_notif') !== 'true') return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }

    const title = notif.title || `New Order ${notif.order_code}`;
    const body = `${notif.customer_name} • ${formatCurrency(notif.total_amount)}`;
    const targetUrl = `/admin/orders?order=${encodeURIComponent(notif.order_code)}`;

    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js').catch(() => null);
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/favicon.png',
          badge: '/favicon.png',
          tag: notif.order_code,
          data: { url: targetUrl },
        });
        return;
      }
    }

    const n = new Notification(title, {
      body,
      icon: '/favicon.png',
      tag: notif.order_code,
    });
    n.onclick = () => {
      window.focus();
      onClickNavigate();
      n.close();
    };
  } catch {
    // Ignore Notification API errors
  }
}

export function AdminNotificationBell() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await apiRequest('/api/admin/notifications');
      setNotifications(data.notifications || []);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    loadNotifications();

    const streamUrl = `${getApiBaseUrl()}/api/admin/notifications/stream`;
    let es = null;
    try {
      es = new EventSource(streamUrl, { withCredentials: true });
      es.addEventListener('new_order', (event) => {
        try {
          const incoming = JSON.parse(event.data);
          setNotifications((prev) => {
            if (prev.some((x) => x.id === incoming.id || x.order_id === incoming.order_id)) {
              return prev;
            }
            return [incoming, ...prev].slice(0, 50);
          });
          playChime();
          showBrowserNotification(incoming, () => {
            navigate(`/admin/orders?order=${encodeURIComponent(incoming.order_code)}`);
          });
        } catch {
          // Ignore malformed event
        }
      });
      es.addEventListener('connected', () => {
        // Reload missed notifications on reconnect
        loadNotifications();
      });
    } catch {
      // EventSource not supported
    }

    return () => {
      es?.close();
    };
  }, [loadNotifications, navigate]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleOpenNotification = async (notif) => {
    setOpen(false);
    if (!notif.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      apiRequest(`/api/admin/notifications/${notif.id}/read`, { method: 'PATCH' }).catch(
        () => {}
      );
    }
    navigate(`/admin/orders?order=${encodeURIComponent(notif.order_code)}`);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await apiRequest('/api/admin/notifications/read-all', { method: 'POST' }).catch(
      () => {}
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#171717]/15 bg-white text-[#171717] hover:border-[#D71920] transition-colors cursor-pointer"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D71920] px-1 text-[10px] font-black text-white shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#171717]/12 bg-white shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#171717]/10 bg-[#FCF9F4]">
            <div>
              <p className="font-display text-sm font-extrabold text-[#171717]">
                New Order Alerts
              </p>
              <p className="text-[11px] text-[#5C554E]">{unreadCount} unread</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#D71920] hover:underline cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#171717]/8">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#5C554E]">
                No notifications yet. New customer orders appear here instantly.
              </p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleOpenNotification(n)}
                  className={[
                    'w-full text-left px-4 py-3 transition-colors hover:bg-[#F7F0E5]/70 cursor-pointer flex items-start justify-between gap-3',
                    !n.is_read ? 'bg-[#FDE8E9]/45' : 'bg-white',
                  ].join(' ')}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      {!n.is_read && (
                        <span className="h-2 w-2 rounded-full bg-[#D71920] shrink-0" />
                      )}
                      <span className="font-mono text-xs font-extrabold text-[#D71920] truncate">
                        {n.order_code}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#171717] truncate">
                      {n.customer_name}
                    </p>
                    <p className="text-[11px] text-[#5C554E]">{n.istCreatedAt}</p>
                  </div>
                  <span className="font-display text-sm font-black text-[#171717] shrink-0">
                    {formatCurrency(n.total_amount)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
