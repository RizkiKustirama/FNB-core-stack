// Dynamic Receipt Template Configuration with Generic Fallback
// Each tenant stores its own receipt identity & paper size in the `tenants` table.

export interface ReceiptTemplateConfig {
  storeName: string;
  tagline?: string;
  address: string;
  phone: string;
  footerMessage: string;
  footerSubMessage?: string;
  socialMedia?: string;
  paperWidth: number; // 32 for 58mm thermal, 42 for 80mm thermal
}

export const DEFAULT_RECEIPT_CONFIG: ReceiptTemplateConfig = {
  storeName: 'EZ Kasir',
  tagline: '',
  address: '',
  phone: '',
  footerMessage: 'Terima kasih atas kunjungan Anda!',
  footerSubMessage: 'Simpan nota ini sebagai bukti pembayaran.',
  socialMedia: '',
  paperWidth: 32,
};

export interface TenantSettingsPayload {
  name?: string | null;
  tagline?: string | null;
  address?: string | null;
  phone?: string | null;
  footerMessage?: string | null;
  footerSubMessage?: string | null;
  socialMedia?: string | null;
  paperWidth?: number | null;
}

export function tenantSettingsToReceiptConfig(
  settings?: TenantSettingsPayload | null
): ReceiptTemplateConfig {
  if (!settings) return DEFAULT_RECEIPT_CONFIG;

  return {
    storeName: settings.name?.trim() || DEFAULT_RECEIPT_CONFIG.storeName,
    tagline: settings.tagline?.trim() || '',
    address: settings.address?.trim() || '',
    phone: settings.phone?.trim() || '',
    footerMessage: settings.footerMessage?.trim() || DEFAULT_RECEIPT_CONFIG.footerMessage,
    footerSubMessage: settings.footerSubMessage?.trim() || '',
    socialMedia: settings.socialMedia?.trim() || '',
    paperWidth: settings.paperWidth === 42 ? 42 : 32,
  };
}

/**
 * Word-wrapping helper to split long text (like addresses) into lines
 * that fit within paperWidth without breaking words in the middle.
 */
export function wrapReceiptText(text: string, maxWidth = 32): string[] {
  if (!text) return [];
  const trimmed = text.trim();
  if (!trimmed) return [];

  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if (!currentLine) {
      currentLine = word;
    } else if ((currentLine + ' ' + word).length <= maxWidth) {
      currentLine = currentLine + ' ' + word;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}
