/**
 * Free GPS Geofence & Shift Rule Utilities (Zero paid APIs).
 */

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined) return "—";
  if (meters < 1000) return `${meters}m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Checks if an IST check-in ISO timestamp is late compared to shiftStart ("HH:mm") + graceMinutes.
 */
export function isCheckInLate(
  checkInIso: string,
  shiftStartHHMM = "09:00",
  graceMinutes = 15
): boolean {
  try {
    const timeStr = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date(checkInIso));
    const [ch, cm] = timeStr.split(":").map(Number);
    const [sh, sm] = shiftStartHHMM.split(":").map(Number);
    return ch * 60 + cm > sh * 60 + sm + graceMinutes;
  } catch {
    return false;
  }
}

/**
 * Suggests overtime hours (rounded to nearest 0.5h) when checkout passes shiftEndHHMM.
 */
export function suggestOvertimeHours(
  checkOutIso: string,
  shiftEndHHMM = "18:00"
): number {
  try {
    const timeStr = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date(checkOutIso));
    const [ch, cm] = timeStr.split(":").map(Number);
    const [eh, em] = shiftEndHHMM.split(":").map(Number);
    const extraMinutes = ch * 60 + cm - (eh * 60 + em);
    if (extraMinutes < 20) return 0;
    return Math.round((extraMinutes / 60) * 2) / 2;
  } catch {
    return 0;
  }
}

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
