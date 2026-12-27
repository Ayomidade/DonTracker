export function activeSharing(member, now = new Date()) {
  if (!member?.sharingEnabled) return false;
  if (!member.sharingUntil) return true;
  return member.sharingUntil > now;
}

export function sharingUntil(duration) {
  const durations = {
    '15m': 15 * 60 * 1000,
    '1h': 60 * 60 * 1000,
    '8h': 8 * 60 * 60 * 1000,
  };
  return durations[duration] ? new Date(Date.now() + durations[duration]) : null;
}
