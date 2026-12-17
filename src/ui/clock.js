// Night clock: 12:00 AM to 6:00 AM over the night length.
export function clockText(time, nightLength) {
  const minutes = Math.min(359, (time / nightLength) * 360);
  const h = Math.floor(minutes / 60);
  return `${h === 0 ? 12 : h}:${String(Math.floor(minutes % 60)).padStart(2, '0')} AM`;
}
