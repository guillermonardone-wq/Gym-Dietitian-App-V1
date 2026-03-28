export function classNames(...classes: (string | undefined | boolean)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function formatDate(date: Date, locale: string = 'en-US'): string {
  return new Date(date).toLocaleDateString(locale);
}

export function formatTime(date: Date, locale: string = 'en-US'): string {
  return new Date(date).toLocaleTimeString(locale);
}

export function formatDateTime(
  date: Date,
  locale: string = 'en-US'
): string {
  return new Date(date).toLocaleDateString(locale) +
    ' ' +
    new Date(date).toLocaleTimeString(locale);
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();
}

export function truncate(str: string, length: number): string {
  return str.length > length ? str.substring(0, length) + '...' : str;
}

export async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isValidUUID(uuid: string): boolean {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

export function paginate<T>(
  items: T[],
  page: number,
  pageSize: number
): {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const total = items.length;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    items: items.slice(start, end),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export function generateRandomString(length: number = 32): string {
  const characters =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}
