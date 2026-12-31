export function toBirthday(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real && year >= 1900 && date.getTime() <= Date.now() ? date.toISOString().slice(0, 10) : null;
}
