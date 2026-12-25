import { ConfigService } from '@nestjs/config';
import { INVOICE_STATUS } from '@common/constants/enum/invoice.enum';
import { Invoice } from '@common/schemas/invoice.schema';
import { PdfService } from '../../pdf/services/pdf.service';
import { InvoicePdfService } from './invoice-pdf.service';

describe('InvoicePdfService', () => {
  it('should generate a QR code data URL and lookupUrl when lookupToken is present', async () => {
    const mockPdfService = {
      generatePdfFromEjs: jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
    } as unknown as PdfService;
    const mockConfigService = {
      get: jest.fn().mockReturnValue('http://localhost:3300/api/v1/public/invoice/'),
    } as unknown as ConfigService;

    const service = new InvoicePdfService(mockPdfService, mockConfigService);
    const invoice = {
      id: 'inv-1',
      invoiceNumber: 'INV-202612-0001',
      lookupToken: 'token123',
      client: { name: 'Acme', email: 'acme@example.com', address: '123 St' },
      status: INVOICE_STATUS.SENT,
      items: [{ productId: '1', name: 'Laptop', quantity: 1, unitPrice: 100, vatRate: 10, total: 110 }],
      vatAmount: 10,
      totalAmount: 110,
    } as unknown as Invoice;

    await service.generateInvoicePdf(invoice);

    expect(mockPdfService.generatePdfFromEjs).toHaveBeenCalledWith(
      expect.stringContaining('invoice.template.ejs'),
      expect.objectContaining({
        lookupUrl: 'http://localhost:3300/api/v1/public/invoice/token123',
        qrCodeDataUrl: expect.stringMatching(/^data:image\/png;base64,/),
      }),
    );
  });
});
