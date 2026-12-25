import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { of } from 'rxjs';
import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { INVOICE_STATUS } from '@common/constants/enum/invoice.enum';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { KafkaService } from '@common/kafka/kafka.service';
import { PaymentService } from '../../payment/services/payment.service';
import { InvoiceRepository } from '../repositories/invoice.repository';
import { InvoiceService } from './invoice.service';

describe('InvoiceService', () => {
  let service: InvoiceService;

  const mockInvoiceRepository = {
    create: jest.fn(),
    getById: jest.fn(),
    updateById: jest.fn(),
    deleteById: jest.fn(),
    getNextInvoiceNumber: jest.fn(),
    markOverdueInvoices: jest.fn(),
    findAll: jest.fn(),
  };

  const mockProductClient = { send: jest.fn() };
  const mockPdfClient = { send: jest.fn() };
  const mockMediaClient = { send: jest.fn() };
  const mockPaymentService = { createCheckoutSession: jest.fn() };
  const mockKafkaClient = { emit: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceService,
        { provide: InvoiceRepository, useValue: mockInvoiceRepository },
        { provide: TCP_SERVICES.PRODUCT_SERVICE, useValue: mockProductClient },
        { provide: TCP_SERVICES.PDF_GENERATOR_SERVICE, useValue: mockPdfClient },
        { provide: TCP_SERVICES.MEDIA_SERVICE, useValue: mockMediaClient },
        { provide: PaymentService, useValue: mockPaymentService },
        { provide: KafkaService, useValue: mockKafkaClient },
      ],
    }).compile();

    service = module.get<InvoiceService>(InvoiceService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should lookup products, compute VAT and total server-side, and assign invoiceNumber', async () => {
      mockProductClient.send.mockReturnValue(
        of({ data: [{ id: 1, name: 'Laptop', price: 1000, vatRate: 10, sku: 'LAP-1', unit: 'pcs' }] }),
      );
      mockInvoiceRepository.getNextInvoiceNumber.mockResolvedValue('INV-202612-0001');
      mockInvoiceRepository.create.mockImplementation(async (payload) => ({
        id: '68a3f2f1b3e811435a8ad111',
        status: INVOICE_STATUS.CREATED,
        ...payload,
      }));

      const result = await service.create({
        client: { name: 'Acme', email: 'acme@example.com', address: '123 St', taxCode: '0312345678' },
        items: [{ productId: '1', quantity: 2, unitPrice: 1, vatRate: 0, total: 2 }],
        dueDate: '2026-12-31T00:00:00.000Z',
        notes: 'Net 30',
      });

      expect(mockProductClient.send).toHaveBeenCalledWith(TCP_REQUEST_MESSAGE.PRODUCT.GET_BY_IDS, [1]);
      expect(mockInvoiceRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          invoiceNumber: 'INV-202612-0001',
          vatAmount: 200,
          totalAmount: 2200,
          items: [
            {
              productId: '1',
              name: 'Laptop',
              quantity: 2,
              unitPrice: 1000,
              vatRate: 10,
              total: 2200,
            },
          ],
          notes: 'Net 30',
        }),
      );
      expect(result.invoiceNumber).toBe('INV-202612-0001');
    });

    it('should throw NotFoundException when a product does not exist', async () => {
      mockProductClient.send.mockReturnValue(of({ data: [] }));

      await expect(
        service.create({
          client: { name: 'Acme', email: 'acme@example.com', address: '123 St' },
          items: [{ productId: '999', quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockInvoiceRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('updateById', () => {
    it('should update a CREATED invoice', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({ id: 'inv-1', status: INVOICE_STATUS.CREATED });
      mockInvoiceRepository.updateById.mockResolvedValue({
        id: 'inv-1',
        status: INVOICE_STATUS.CREATED,
        notes: 'Updated',
      });

      const result = await service.updateById('inv-1', { notes: 'Updated' });

      expect(mockInvoiceRepository.updateById).toHaveBeenCalledWith('inv-1', { notes: 'Updated' });
      expect(result.notes).toBe('Updated');
    });

    it('should reject updating a SENT invoice', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({ id: 'inv-1', status: INVOICE_STATUS.SENT });

      await expect(service.updateById('inv-1', { notes: 'Updated' })).rejects.toThrow(BadRequestException);
    });
  });

  describe('cancelById', () => {
    it('should reject cancelling a PAID invoice', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({ id: 'inv-1', status: INVOICE_STATUS.PAID });

      await expect(service.cancelById('inv-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('deleteById', () => {
    it('should reject deleting a SENT invoice', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({ id: 'inv-1', status: INVOICE_STATUS.SENT });

      await expect(service.deleteById('inv-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateInvoicePaid', () => {
    it('should mark invoice PAID, generate/upload receipt PDF, and emit invoice-paid event', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({
        id: 'inv-1',
        status: INVOICE_STATUS.SENT,
        items: [],
      });
      const paidDoc = { id: 'inv-1', status: INVOICE_STATUS.PAID, paidAt: new Date(), items: [] };
      const finalDoc = { ...paidDoc, receiptUrl: 'https://cloudinary.example/receipt-inv-1.pdf' };

      mockInvoiceRepository.updateById.mockResolvedValueOnce(paidDoc).mockResolvedValueOnce(finalDoc);
      mockPdfClient.send.mockReturnValue(of({ data: 'base64-pdf' }));
      mockMediaClient.send.mockReturnValue(of({ data: finalDoc.receiptUrl }));

      const result = await service.updateInvoicePaid('inv-1');

      expect(mockPdfClient.send).toHaveBeenCalledWith(TCP_REQUEST_MESSAGE.PDF_GENERATOR.CREATE_INVOICE_PDF, paidDoc);
      expect(mockMediaClient.send).toHaveBeenCalledWith(TCP_REQUEST_MESSAGE.MEDIA.UPLOAD_FILE, {
        fileBase64: 'base64-pdf',
        fileName: 'receipt-inv-1',
      });
      expect(mockKafkaClient.emit).toHaveBeenCalledWith('invoice-paid', { id: 'inv-1' });
      expect(result.receiptUrl).toBe(finalDoc.receiptUrl);
    });

    it('should be idempotent when invoice is already PAID', async () => {
      const alreadyPaid = { id: 'inv-1', status: INVOICE_STATUS.PAID };
      mockInvoiceRepository.getById.mockResolvedValue(alreadyPaid);

      const result = await service.updateInvoicePaid('inv-1');

      expect(result).toEqual(alreadyPaid);
      expect(mockInvoiceRepository.updateById).not.toHaveBeenCalled();
      expect(mockKafkaClient.emit).not.toHaveBeenCalled();
    });
  });
});
