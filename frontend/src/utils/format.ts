export const pretty = (name: string) => name[0] + name.slice(1).toLowerCase();
export const cash = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export function elapsed(time: string) {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(time)) / 60000));
  return mins < 1
    ? 'Just now'
    : mins < 60
      ? mins + ' min'
      : mins < 1440
        ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm'
        : new Date(time).toLocaleDateString('en-IN');
}
export function errorText(e: unknown) {
  return e instanceof Error ? e.message : 'Unable to complete the request.';
}
