import { prisma } from '@/lib/prisma';

const DEFAULT_TIMEZONE = 'Asia/Jakarta';

export interface UpdateTenantSettingsInput {
  name?: string;
  tagline?: string | null;
  address?: string;
  phone?: string;
  footerMessage?: string;
  footerSubMessage?: string | null;
  socialMedia?: string | null;
  paperWidth?: number;
  timezone?: string;
}

function resolveValidTimezone(timezone?: string | null): string {
  const tz = timezone?.trim() || DEFAULT_TIMEZONE;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function getTimezoneOffsetMs(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second')
  );
  const epochSecondsMs = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - epochSecondsMs;
}

function zonedDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string
): Date {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  const offset1 = getTimezoneOffsetMs(utcGuess, timeZone);
  const adjusted = new Date(utcGuess.getTime() - offset1);
  const offset2 = getTimezoneOffsetMs(adjusted, timeZone);
  if (offset1 !== offset2) {
    return new Date(utcGuess.getTime() - offset2);
  }
  return adjusted;
}

/**
 * Return YYYYMMDD date key based on tenant timezone (default: Asia/Jakarta).
 */
export function getTenantDateKey(timezone: string = DEFAULT_TIMEZONE, date: Date = new Date()): string {
  const tz = resolveValidTimezone(timezone);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  // en-CA produces YYYY-MM-DD
  return formatter.format(date).replace(/-/g, '');
}

/**
 * Convert YYYY-MM-DD startDate / endDate strings into exact UTC Date boundaries
 * corresponding to 00:00:00.000 - 23:59:59.999 in the tenant's timezone.
 */
export function getTenantDayRange(
  startDate?: string,
  endDate?: string,
  timezone: string = DEFAULT_TIMEZONE
): { gte?: Date; lte?: Date } | undefined {
  if (!startDate && !endDate) return undefined;

  const tz = resolveValidTimezone(timezone);
  const range: { gte?: Date; lte?: Date } = {};

  if (startDate) {
    const [y, m, d] = startDate.slice(0, 10).split('-').map(Number);
    if (y && m && d) {
      range.gte = zonedDateTimeToUtc(y, m, d, 0, 0, 0, 0, tz);
    }
  }

  const effectiveEnd = endDate || startDate;
  if (effectiveEnd) {
    const [y, m, d] = effectiveEnd.slice(0, 10).split('-').map(Number);
    if (y && m && d) {
      range.lte = zonedDateTimeToUtc(y, m, d, 23, 59, 59, 999, tz);
    }
  }

  return range.gte || range.lte ? range : undefined;
}

export async function getTenantTimezone(tenantId: string): Promise<string> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return resolveValidTimezone(tenant?.timezone);
}

export async function getTenantSettings(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      id: true,
      slug: true,
      name: true,
      tagline: true,
      address: true,
      phone: true,
      footerMessage: true,
      footerSubMessage: true,
      socialMedia: true,
      paperWidth: true,
      timezone: true,
      status: true,
      activeUntil: true,
    },
  });

  if (!tenant) {
    throw new Error('Data resto tidak ditemukan.');
  }

  return tenant;
}

export async function updateTenantSettings(tenantId: string, data: UpdateTenantSettingsInput) {
  const updateData: {
    name?: string;
    tagline?: string | null;
    address?: string;
    phone?: string;
    footerMessage?: string;
    footerSubMessage?: string | null;
    socialMedia?: string | null;
    paperWidth?: number;
    timezone?: string;
  } = {};

  if (data.name !== undefined) {
    const trimmed = data.name.trim();
    if (!trimmed) throw new Error('Nama resto tidak boleh kosong.');
    updateData.name = trimmed;
  }
  if (data.tagline !== undefined) {
    updateData.tagline = data.tagline ? data.tagline.trim() : null;
  }
  if (data.address !== undefined) {
    updateData.address = data.address.trim();
  }
  if (data.phone !== undefined) {
    updateData.phone = data.phone.trim();
  }
  if (data.footerMessage !== undefined) {
    const trimmed = data.footerMessage.trim();
    updateData.footerMessage = trimmed || 'Terima kasih atas kunjungan Anda!';
  }
  if (data.footerSubMessage !== undefined) {
    updateData.footerSubMessage = data.footerSubMessage ? data.footerSubMessage.trim() : null;
  }
  if (data.socialMedia !== undefined) {
    updateData.socialMedia = data.socialMedia ? data.socialMedia.trim() : null;
  }
  if (data.paperWidth !== undefined) {
    const pw = Number(data.paperWidth);
    if (pw !== 32 && pw !== 42) {
      throw new Error('Ukuran kertas thermal hanya mendukung 58mm (32 karakter) atau 80mm (42 karakter).');
    }
    updateData.paperWidth = pw;
  }
  if (data.timezone !== undefined) {
    updateData.timezone = resolveValidTimezone(data.timezone);
  }

  return await prisma.tenant.update({
    where: { id: tenantId },
    data: updateData,
    select: {
      id: true,
      slug: true,
      name: true,
      tagline: true,
      address: true,
      phone: true,
      footerMessage: true,
      footerSubMessage: true,
      socialMedia: true,
      paperWidth: true,
      timezone: true,
      status: true,
      activeUntil: true,
    },
  });
}
