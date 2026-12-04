import { useState } from 'react';
import { Bell, Megaphone, Sparkles, Tag, X } from 'lucide-react';
import { useStoreStatus } from '../../hooks/useStoreStatus';

const TYPE_LABELS = {
  OFFER: { label: 'Offer', icon: Tag },
  NEW_PRODUCT: { label: 'New', icon: Sparkles },
  CLOSURE: { label: 'Notice', icon: Bell },
  FESTIVAL: { label: 'Festival', icon: Sparkles },
  ORDERING: { label: 'Update', icon: Megaphone },
};

export function AnnouncementBar() {
  const { announcements } = useStoreStatus();
  const [dismissedIds, setDismissedIds] = useState(() => {
    try {
      const raw = sessionStorage.getItem('srn_dismissed_announcements');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  if (!announcements || announcements.length === 0) return null;

  const dismiss = (id) => {
    setDismissedIds((prev) => {
      const next = Array.from(new Set([...prev, id]));
      try {
        sessionStorage.setItem('srn_dismissed_announcements', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const visible = announcements.filter((a) => !dismissedIds.includes(a.id));
  if (visible.length === 0) return null;

  const strips = visible.filter((a) => a.display_mode === 'STRIP');
  const banners = visible.filter((a) => a.display_mode === 'BANNER');
  const popups = visible.filter((a) => a.display_mode === 'POPUP');
  const activePopup = popups[0] || null;

  return (
    <>
      {/* STRIP announcements */}
      {strips.map((a) => {
        const meta = TYPE_LABELS[a.type] || TYPE_LABELS.ORDERING;
        const Icon = meta.icon;
        return (
          <div
            key={a.id}
            className="bg-[#D71920] text-white px-4 py-2 text-xs font-semibold border-b border-black/10"
          >
            <div className="mx-auto max-w-7xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Icon className="h-3.5 w-3.5 text-[#E9B84C] shrink-0" aria-hidden="true" />
                <span className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                  {meta.label}
                </span>
                <p className="truncate">
                  <strong className="font-extrabold">{a.title}:</strong> {a.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(a.id)}
                className="p-0.5 rounded hover:bg-black/20 shrink-0 cursor-pointer"
                aria-label="Dismiss announcement"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}

      {/* BANNER announcements */}
      {banners.map((a) => {
        const meta = TYPE_LABELS[a.type] || TYPE_LABELS.ORDERING;
        const Icon = meta.icon;
        return (
          <div
            key={a.id}
            className="bg-[#FFF7E6] text-[#171717] px-4 py-3 border-b border-[#E9B84C]/50"
          >
            <div className="mx-auto max-w-7xl flex items-start sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D71920] text-white shrink-0">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                      {meta.label}
                    </span>
                    <p className="font-display text-sm font-extrabold text-[#171717]">
                      {a.title}
                    </p>
                  </div>
                  <p className="text-xs text-[#5C554E]">{a.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismiss(a.id)}
                className="p-1 rounded-lg text-[#5C554E] hover:bg-black/5 shrink-0 cursor-pointer"
                aria-label="Dismiss announcement"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}

      {/* POPUP announcement modal */}
      {activePopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePopup.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-[#D71920] bg-[#FCF9F4] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D71920] text-white shrink-0">
                  <Megaphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D71920]">
                    {(TYPE_LABELS[activePopup.type] || TYPE_LABELS.ORDERING).label}
                  </span>
                  <h3 className="font-display text-lg font-black text-[#171717]">
                    {activePopup.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismiss(activePopup.id)}
                className="p-1 rounded-lg text-[#5C554E] hover:bg-black/5 cursor-pointer"
                aria-label="Close announcement"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-[#5C554E] leading-relaxed">{activePopup.message}</p>
            <button
              type="button"
              onClick={() => dismiss(activePopup.id)}
              className="w-full rounded-xl bg-[#D71920] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#B7141A] transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
