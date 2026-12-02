/**
 * Evaluates current SRN FOODSCAPE open/closed status in Asia/Kolkata (IST).
 */

export function getIstNowParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dayOfWeek = weekdayMap[parts.weekday] ?? 0;
  const isoDate = `${parts.year}-${parts.month}-${parts.day}`;
  const currentTime = `${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}:00`;

  return { dayOfWeek, isoDate, currentTime };
}

export function evaluateBusinessStatus(hoursRows = [], settings = null, now = new Date()) {
  const { dayOfWeek, isoDate, currentTime } = getIstNowParts(now);
  const override = settings?.manual_override || 'AUTO';
  const pickupLocation = settings?.pickup_location || 'VIT-AP Main Gate';

  if (override === 'FORCE_CLOSED') {
    return {
      isOpen: false,
      override,
      reason: settings?.closure_reason || 'Temporarily closed by store management.',
      nextOpeningText: 'Reopens when store override is lifted',
      pickupLocation,
      istDate: isoDate,
    };
  }

  if (override === 'FORCE_OPEN') {
    return {
      isOpen: true,
      override,
      reason: null,
      nextOpeningText: 'Open now (Manual Override)',
      pickupLocation,
      istDate: isoDate,
    };
  }

  // Check special holidays
  const holidays = Array.isArray(settings?.special_holidays)
    ? settings.special_holidays
    : [];
  const todayHoliday = holidays.find((h) => h.date === isoDate);
  if (todayHoliday && todayHoliday.is_closed) {
    return {
      isOpen: false,
      override,
      reason: todayHoliday.note || 'Closed for special holiday hours.',
      nextOpeningText: 'Next regular business day (IST)',
      pickupLocation,
      istDate: isoDate,
    };
  }

  const todayRow = hoursRows.find((r) => r.day_of_week === dayOfWeek);
  const openTime = todayHoliday?.open_time || todayRow?.open_time || '08:00:00';
  const closeTime = todayHoliday?.close_time || todayRow?.close_time || '22:30:00';
  const dayEnabled = todayHoliday ? !todayHoliday.is_closed : Boolean(todayRow?.is_open);

  const isWithinWindow =
    dayEnabled && currentTime >= openTime && currentTime <= closeTime;

  if (isWithinWindow) {
    return {
      isOpen: true,
      override,
      reason: null,
      nextOpeningText: `Open today until ${closeTime.slice(0, 5)} IST`,
      pickupLocation,
      istDate: isoDate,
    };
  }

  // Find next opening day
  let nextOpeningText = `Opens at ${openTime.slice(0, 5)} IST`;
  if (!dayEnabled || currentTime > closeTime) {
    for (let offset = 1; offset <= 7; offset += 1) {
      const nextDay = (dayOfWeek + offset) % 7;
      const candidate = hoursRows.find((r) => r.day_of_week === nextDay);
      if (candidate?.is_open) {
        nextOpeningText =
          offset === 1
            ? `Opens tomorrow at ${candidate.open_time.slice(0, 5)} IST`
            : `Opens ${candidate.day_name} at ${candidate.open_time.slice(0, 5)} IST`;
        break;
      }
    }
  }

  return {
    isOpen: false,
    override,
    reason: dayEnabled ? 'Outside regular ordering hours.' : 'Closed today.',
    nextOpeningText,
    pickupLocation,
    istDate: isoDate,
  };
}
