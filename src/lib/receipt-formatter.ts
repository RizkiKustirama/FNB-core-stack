// Helper for Plain Text Receipt Formatting (WhatsApp Share & Preview)
// Supports dynamic per-tenant paperWidth (32 chars for 58mm, 42 chars for 80mm)

import {
  DEFAULT_RECEIPT_CONFIG,
  ReceiptTemplateConfig,
  wrapReceiptText,
} from './receipt-config';

interface ReceiptOrderItem {
  product?: { name?: string | null } | null;
  levelName?: string | null;
  qty: number;
  price: number | string;
  subtotal: number | string;
  note?: string | null;
}

interface ReceiptOrder {
  orderNumber?: string;
  createdAt?: string | Date;
  cashier?: { name?: string | null } | null;
  paymentMethod?: string;
  totalAmount?: number | string;
  cashReceived?: number | string | null;
  changeAmount?: number | string | null;
  items?: ReceiptOrderItem[];
}

export function formatPlainTextReceipt(
  order: ReceiptOrder,
  config: ReceiptTemplateConfig = DEFAULT_RECEIPT_CONFIG
): string {
  const paperWidth = config.paperWidth || 32;

  const padTwoColumn = (left: string, right: string) => {
    const spaceCount = paperWidth - left.length - right.length;
    if (spaceCount < 1) {
      const maxLeft = Math.max(1, paperWidth - right.length - 1);
      return left.substring(0, maxLeft) + ' ' + right;
    }
    return left + ' '.repeat(spaceCount) + right;
  };

  const center = (text: string) => {
    if (text.length >= paperWidth) return text.substring(0, paperWidth);
    const leftPad = Math.floor((paperWidth - text.length) / 2);
    return ' '.repeat(leftPad) + text;
  };

  const orderDate = new Date(order.createdAt || Date.now());
  const dateFormatted =
    orderDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ' ' +
    orderDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  const lines: string[] = [];

  // Header
  lines.push('='.repeat(paperWidth));
  wrapReceiptText(config.storeName, paperWidth).forEach((line) => {
    lines.push(center(line));
  });
  if (config.tagline?.trim()) {
    wrapReceiptText(config.tagline, paperWidth).forEach((line) => {
      lines.push(center(line));
    });
  }
  if (config.address?.trim()) {
    wrapReceiptText(config.address, paperWidth).forEach((addrLine) => {
      lines.push(center(addrLine));
    });
  }
  if (config.phone?.trim()) {
    lines.push(center(`Telp: ${config.phone.trim()}`));
  }
  lines.push('='.repeat(paperWidth));

  // Metadata
  lines.push(`No.   : ${order.orderNumber || '-'}`);
  lines.push(`Tgl   : ${dateFormatted}`);
  lines.push(`Kasir : ${order.cashier?.name || 'Kasir POS'}`);
  lines.push(`Metode: ${order.paymentMethod || 'CASH'}`);
  lines.push('-'.repeat(paperWidth));

  // Items
  if (order.items && Array.isArray(order.items)) {
    order.items.forEach((item) => {
      const levelSuffix = item.levelName ? ` (${item.levelName})` : '';
      const fullName = (item.product?.name || 'Menu') + levelSuffix;
      lines.push(fullName);

      const qtyStr = `  ${item.qty} x ${Number(item.price).toLocaleString('id-ID')}`;
      const subtotalStr = `Rp ${Number(item.subtotal).toLocaleString('id-ID')}`;
      lines.push(padTwoColumn(qtyStr, subtotalStr));

      if (item.note) {
        lines.push(`  * Note: ${item.note}`);
      }
    });
  }

  // Summary
  lines.push('-'.repeat(paperWidth));
  const totalStr = `Rp ${Number(order.totalAmount || 0).toLocaleString('id-ID')}`;
  lines.push(padTwoColumn('TOTAL:', totalStr));

  if (order.paymentMethod === 'CASH') {
    const cashStr = `Rp ${Number(order.cashReceived || order.totalAmount || 0).toLocaleString('id-ID')}`;
    const changeStr = `Rp ${Number(order.changeAmount || 0).toLocaleString('id-ID')}`;
    lines.push(padTwoColumn('Bayar (Tunai):', cashStr));
    lines.push(padTwoColumn('Kembalian:', changeStr));
  }

  // Footer
  lines.push('='.repeat(paperWidth));
  wrapReceiptText(config.footerMessage, paperWidth).forEach((line) => {
    lines.push(center(line));
  });
  if (config.footerSubMessage?.trim()) {
    wrapReceiptText(config.footerSubMessage, paperWidth).forEach((line) => {
      lines.push(center(line));
    });
  }
  if (config.socialMedia?.trim()) {
    wrapReceiptText(config.socialMedia, paperWidth).forEach((line) => {
      lines.push(center(line));
    });
  }
  lines.push('='.repeat(paperWidth));

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(
  order: ReceiptOrder,
  customerPhone = '',
  config: ReceiptTemplateConfig = DEFAULT_RECEIPT_CONFIG
): string {
  const receiptText = formatPlainTextReceipt(order, config);
  const intro = `*NOTA PEMBAYARAN - ${config.storeName.toUpperCase()}*\n\n\`\`\`\n${receiptText}\n\`\`\`\n\n_${config.footerMessage}_`;
  const encoded = encodeURIComponent(intro);

  if (customerPhone.trim()) {
    let cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '62' + cleanPhone.slice(1);
    }
    return `https://wa.me/${cleanPhone}?text=${encoded}`;
  }

  return `https://wa.me/?text=${encoded}`;
}
