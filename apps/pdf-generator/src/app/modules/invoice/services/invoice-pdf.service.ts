import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import path from 'path';
import QRCode from 'qrcode';
import { PdfService } from '../../pdf/services/pdf.service';
import { Invoice } from '@common/schemas/invoice.schema';

@Injectable()
export class InvoicePdfService {
  constructor(private readonly pdfService: PdfService, private readonly configService: ConfigService) {}

  async generateInvoicePdf(invoice: Invoice): Promise<Uint8Array<ArrayBufferLike>> {
    const templatePath = path.join(__dirname, 'templates', 'invoice.template.ejs');
    const subtotal = invoice.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

    const baseUrl = (
      this.configService.get<string>('APP_CONFIG.PUBLIC_INVOICE_BASE_URL') ||
      'http://localhost:3300/api/v1/public/invoice'
    ).replace(/\/+$/, '');
    const lookupUrl = invoice.lookupToken ? `${baseUrl}/${invoice.lookupToken}` : undefined;
    const qrCodeDataUrl = lookupUrl ? await QRCode.toDataURL(lookupUrl, { width: 120, margin: 1 }) : undefined;

    const data = {
      invoiceNumber: invoice.invoiceNumber || `#${invoice.id}`,
      client: invoice.client,
      status: invoice.status,
      items: invoice.items,
      vatAmount: invoice.vatAmount,
      totalAmount: invoice.totalAmount,
      subtotal,
      dueDate: invoice.dueDate,
      paidAt: invoice.paidAt,
      notes: invoice.notes,
      lookupUrl,
      qrCodeDataUrl,
    };

    return this.pdfService.generatePdfFromEjs(templatePath, data);
  }
}
