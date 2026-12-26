import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { of, throwError } from 'rxjs';
import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { DISPUTE_STATUS, INVOICE_STATUS } from '@common/constants/enum/invoice.enum';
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
    getByLookupToken: jest.fn(),
    getCheckoutSessionId: jest.fn(),
    updateById: jest.fn(),
    deleteById: jest.fn(),
    getNextInvoiceNumber: jest.fn(),
    markOverdueInvoices: jest.fn(),
    findAll: jest.fn(),
    findFeedbacks: jest.fn(),
    getSummary: jest.fn(),
  };

  const mockProductClient = { send: jest.fn() };
  const mockPdfClient = { send: jest.fn() };
  const mockMediaClient = { send: jest.fn() };
  const mockPaymentService = { createCheckoutSession: jest.fn(), expireCheckoutSession: jest.fn() };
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
    jest.resetAllMocks();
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
          lookupToken: expect.stringMatching(/^[a-f0-9]{48}$/),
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
      expect(result.lookupToken).toMatch(/^[a-f0-9]{48}$/);
    });

    it('rounds VAT per line and reconciles the invoice total to the cent', async () => {
      mockProductClient.send.mockReturnValue(of({ data: [{ id: 1, name: 'Test', price: 0.05, vatRate: 10 }] }));
      mockInvoiceRepository.create.mockImplementation((data) => data);
      const item = { productId: '1', quantity: 1 };
      const invoice = await service.create({
        client: { name: 'Acme', email: 'acme@example.com', address: '123 St' },
        items: [item, item],
      });
      expect(invoice).toMatchObject({ vatAmount: 0.02, totalAmount: 0.12, items: [{ total: 0.06 }, { total: 0.06 }] });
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

      expect(mockInvoiceRepository.updateById).toHaveBeenCalledWith(
        'inv-1',
        { notes: 'Updated' },
        { status: INVOICE_STATUS.CREATED },
      );
      expect(result.notes).toBe('Updated');
    });

    it('should reject updating a SENT invoice', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({ id: 'inv-1', status: INVOICE_STATUS.SENT });

      await expect(service.updateById('inv-1', { notes: 'Updated' })).rejects.toThrow(BadRequestException);
    });
  });

  describe('cancelById', () => {
    it('expires the active checkout before cancelling a sent invoice', async () => {
      const invoice = { id: 'inv-1', status: INVOICE_STATUS.SENT, paymentLink: 'https://stripe.example/pay' };
      mockInvoiceRepository.getById.mockResolvedValue(invoice);
      mockInvoiceRepository.getCheckoutSessionId.mockResolvedValue('cs_qa');
      mockInvoiceRepository.updateById.mockResolvedValue({ status: INVOICE_STATUS.CANCELLED });
      await service.cancelById(invoice.id);
      expect(mockPaymentService.expireCheckoutSession).toHaveBeenCalledWith('cs_qa');
    });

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
    const payment = { invoiceId: 'inv-1', amountCents: 1100, currency: 'usd' };

    it.each([INVOICE_STATUS.CREATED, INVOICE_STATUS.CANCELLED])('ignores payments for %s invoices', async (status) => {
      mockInvoiceRepository.getById.mockResolvedValue({ status, totalAmount: 11 });
      await service.updateInvoicePaid(payment);
      expect(mockInvoiceRepository.updateById).not.toHaveBeenCalled();
      expect(mockKafkaClient.emit).not.toHaveBeenCalled();
    });

    it.each([{ currency: 'eur' }, { amountCents: 100 }])('rejects mismatched checkout totals %j', async (mismatch) => {
      mockInvoiceRepository.getById.mockResolvedValue({ status: INVOICE_STATUS.SENT, totalAmount: 11 });
      await service.updateInvoicePaid({ ...payment, ...mismatch });
      expect(mockInvoiceRepository.updateById).not.toHaveBeenCalled();
    });

    it('does not issue a second receipt when another worker won the update', async () => {
      mockInvoiceRepository.getById
        .mockResolvedValueOnce({ status: INVOICE_STATUS.OVERDUE, totalAmount: 11 })
        .mockResolvedValueOnce({ status: INVOICE_STATUS.PAID });
      mockInvoiceRepository.updateById.mockResolvedValue(null);
      await service.updateInvoicePaid(payment);
      expect(mockPdfClient.send).not.toHaveBeenCalled();
      expect(mockKafkaClient.emit).not.toHaveBeenCalled();
    });

    it('should mark invoice PAID, generate/upload receipt PDF, and emit invoice-paid event', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({
        id: 'inv-1',
        status: INVOICE_STATUS.SENT,
        totalAmount: 11,
        items: [],
      });
      const paidDoc = { id: 'inv-1', status: INVOICE_STATUS.PAID, paidAt: new Date(), items: [] };
      const finalDoc = { ...paidDoc, receiptUrl: 'https://cloudinary.example/receipt-inv-1.pdf' };

      mockInvoiceRepository.updateById.mockResolvedValueOnce(paidDoc).mockResolvedValueOnce(finalDoc);
      mockPdfClient.send.mockReturnValue(of({ data: 'base64-pdf' }));
      mockMediaClient.send.mockReturnValue(of({ data: finalDoc.receiptUrl }));

      const result = await service.updateInvoicePaid(payment);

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

      const result = await service.updateInvoicePaid(payment);

      expect(result).toEqual(alreadyPaid);
      expect(mockInvoiceRepository.updateById).not.toHaveBeenCalled();
      expect(mockKafkaClient.emit).not.toHaveBeenCalled();
    });
  });

  describe('getByLookupToken', () => {
    it('should return a sanitized public invoice without supervisorId', async () => {
      mockInvoiceRepository.getByLookupToken.mockResolvedValue({
        id: 'inv-1',
        invoiceNumber: 'INV-202612-0001',
        lookupToken: 'abc123',
        supervisorId: 'secret-user-id',
        client: { name: 'Acme', email: 'acme@example.com', address: '123 St' },
        items: [],
        vatAmount: 10,
        totalAmount: 110,
        status: INVOICE_STATUS.SENT,
      });

      const result = await service.getByLookupToken('abc123');

      expect(result.invoiceNumber).toBe('INV-202612-0001');
      expect('supervisorId' in result).toBe(false);
    });

    it('should throw NotFoundException for CREATED draft invoices', async () => {
      mockInvoiceRepository.getByLookupToken.mockResolvedValue({
        id: 'inv-1',
        lookupToken: 'draft-token',
        status: INVOICE_STATUS.CREATED,
      });

      await expect(service.getByLookupToken('draft-token')).rejects.toThrow(NotFoundException);
    });
  });

  describe('sendById', () => {
    const request = { invoiceId: 'inv-1', userId: '68a3f2f1b3e811435a8ad111' };
    const draft = {
      id: request.invoiceId,
      status: INVOICE_STATUS.CREATED,
      lookupToken: 'test-token',
      client: { email: 'buyer@example.com' },
      items: [{ name: 'Test', quantity: 1, total: 0.5 }],
      totalAmount: 0.5,
    };

    it.each([0, 0.1, 0.49])('rejects USD %s before contacting Stripe or uploading a PDF', async (totalAmount) => {
      mockInvoiceRepository.getById.mockResolvedValue({ ...draft, totalAmount });
      await expect(service.sendById(request)).rejects.toThrow(BadRequestException);
      expect(mockPaymentService.createCheckoutSession).not.toHaveBeenCalled();
      expect(mockPdfClient.send).not.toHaveBeenCalled();
      expect(mockMediaClient.send).not.toHaveBeenCalled();
      expect(mockKafkaClient.emit).not.toHaveBeenCalled();
    });

    it('does not upload a PDF if Checkout creation fails', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({ ...draft });
      mockPaymentService.createCheckoutSession.mockRejectedValue(new Error('Stripe offline'));
      await expect(service.sendById(request)).rejects.toThrow('Stripe offline');
      expect(mockMediaClient.send).not.toHaveBeenCalled();
      expect(mockInvoiceRepository.updateById).not.toHaveBeenCalled();
    });

    it('expires the new checkout if the PDF upload fails and does not notify the customer', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({ ...draft });
      mockPaymentService.createCheckoutSession.mockResolvedValue({ url: 'https://stripe.example', sessionId: 'cs_qa' });
      mockPdfClient.send.mockReturnValue(of({ data: 'pdf' }));
      mockMediaClient.send.mockReturnValue(throwError(() => new Error('Upload failed')));
      await expect(service.sendById(request)).rejects.toThrow('Upload failed');
      expect(mockPaymentService.expireCheckoutSession).toHaveBeenCalledWith('cs_qa');
      expect(mockInvoiceRepository.updateById).not.toHaveBeenCalled();
      expect(mockKafkaClient.emit).not.toHaveBeenCalled();
    });
  });

  describe('createPublicPaymentLink', () => {
    it('keeps the previous link when Stripe cannot create a replacement', async () => {
      mockInvoiceRepository.getByLookupToken.mockResolvedValue({
        id: 'inv-1',
        status: INVOICE_STATUS.SENT,
        paymentLink: 'https://stripe.example/old',
        totalAmount: 10,
        client: { email: 'buyer@example.com' },
        items: [{ name: 'Test', quantity: 1, total: 10 }],
      });
      mockPaymentService.createCheckoutSession.mockRejectedValue(new Error('Stripe offline'));
      await expect(service.createPublicPaymentLink('token')).rejects.toThrow('Stripe offline');
      expect(mockPaymentService.expireCheckoutSession).not.toHaveBeenCalled();
      expect(mockInvoiceRepository.updateById).not.toHaveBeenCalled();
    });

    it('should regenerate and save payment link for SENT invoices', async () => {
      mockInvoiceRepository.getByLookupToken.mockResolvedValue({
        id: 'inv-1',
        lookupToken: 'abc123',
        status: INVOICE_STATUS.SENT,
        totalAmount: 110,
        client: { name: 'Acme', email: 'acme@example.com', address: '123 St' },
        items: [{ productId: '1', name: 'Laptop', quantity: 1, unitPrice: 100, vatRate: 10, total: 110 }],
      });
      mockPaymentService.createCheckoutSession.mockResolvedValue({
        url: 'https://stripe.example/pay/123',
        sessionId: 'cs_1',
      });
      mockInvoiceRepository.updateById.mockResolvedValue({});

      const result = await service.createPublicPaymentLink('abc123');

      expect(result).toEqual({ paymentLink: 'https://stripe.example/pay/123' });
      expect(mockInvoiceRepository.updateById).toHaveBeenCalledWith(
        'inv-1',
        { paymentLink: 'https://stripe.example/pay/123', checkoutSessionId: 'cs_1' },
        { status: { $in: [INVOICE_STATUS.SENT, INVOICE_STATUS.OVERDUE] }, paymentLink: null },
      );
    });

    it('should reject generating a payment link for PAID invoices', async () => {
      mockInvoiceRepository.getByLookupToken.mockResolvedValue({
        id: 'inv-1',
        lookupToken: 'abc123',
        status: INVOICE_STATUS.PAID,
      });

      await expect(service.createPublicPaymentLink('abc123')).rejects.toThrow(BadRequestException);
    });
  });

  describe('createDispute & resolveDispute', () => {
    it('should save an OPEN dispute and emit invoice-disputed event', async () => {
      const invoice = {
        id: 'inv-1',
        lookupToken: 'abc123',
        status: INVOICE_STATUS.SENT,
        client: { name: 'Acme', email: 'acme@example.com', address: '123 St' },
        items: [],
      };
      mockInvoiceRepository.getByLookupToken.mockResolvedValue(invoice);
      mockInvoiceRepository.updateById.mockImplementation(async (_id, data) => ({
        ...invoice,
        ...data,
        supervisorId: 'secret-id',
      }));

      const result = await service.createDispute('abc123', {
        reason: 'Wrong tax code',
        description: 'Should be 0312345679',
      });

      expect(result.dispute?.status).toBe(DISPUTE_STATUS.OPEN);
      expect(result.dispute?.reporterEmail).toBe('acme@example.com');
      expect('supervisorId' in result).toBe(false);
      expect(mockKafkaClient.emit).toHaveBeenCalledWith('invoice-disputed', {
        id: 'inv-1',
        reason: 'Wrong tax code',
        description: 'Should be 0312345679',
        reporterEmail: 'acme@example.com',
      });
    });

    it('should reject duplicate OPEN disputes and CANCELLED invoices', async () => {
      mockInvoiceRepository.getByLookupToken.mockResolvedValueOnce({
        id: 'inv-1',
        lookupToken: 'abc123',
        status: INVOICE_STATUS.SENT,
        dispute: { status: DISPUTE_STATUS.OPEN, reason: 'Existing', createdAt: new Date() },
      });

      await expect(service.createDispute('abc123', { reason: 'Duplicate' })).rejects.toThrow(BadRequestException);

      mockInvoiceRepository.getByLookupToken.mockResolvedValueOnce({
        id: 'inv-2',
        lookupToken: 'cancel123',
        status: INVOICE_STATUS.CANCELLED,
      });

      await expect(service.createDispute('cancel123', { reason: 'Cancelled' })).rejects.toThrow(BadRequestException);
    });

    it('should resolve an existing dispute with resolutionNote and resolvedAt', async () => {
      const createdAt = new Date('2026-12-01T00:00:00.000Z');
      mockInvoiceRepository.getById.mockResolvedValue({
        id: 'inv-1',
        status: INVOICE_STATUS.SENT,
        dispute: {
          reason: 'Wrong tax code',
          description: 'Fix please',
          reporterEmail: 'acme@example.com',
          status: DISPUTE_STATUS.OPEN,
          createdAt,
        },
      });
      mockInvoiceRepository.updateById.mockImplementation(async (_id, data) => ({
        id: 'inv-1',
        status: INVOICE_STATUS.SENT,
        ...data,
      }));

      const result = await service.resolveDispute('inv-1', {
        status: DISPUTE_STATUS.RESOLVED,
        resolutionNote: 'Reissued with corrected tax code',
      });

      expect(result.dispute?.status).toBe(DISPUTE_STATUS.RESOLVED);
      expect(result.dispute?.resolutionNote).toBe('Reissued with corrected tax code');
      expect(result.dispute?.resolvedAt).toBeInstanceOf(Date);
      expect(result.dispute?.createdAt).toBe(createdAt);
    });

    it('should throw NotFoundException when resolving a missing dispute', async () => {
      mockInvoiceRepository.getById.mockResolvedValue({
        id: 'inv-1',
        status: INVOICE_STATUS.SENT,
      });

      await expect(service.resolveDispute('inv-1', { status: DISPUTE_STATUS.REJECTED })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('createFeedback & getFeedbacks', () => {
    it('should save feedback for a SENT invoice and omit supervisorId', async () => {
      const invoice = {
        id: 'inv-1',
        lookupToken: 'abc123',
        status: INVOICE_STATUS.SENT,
        client: { name: 'Acme', email: 'acme@example.com', address: '123 St' },
        items: [],
      };
      mockInvoiceRepository.getByLookupToken.mockResolvedValue(invoice);
      mockInvoiceRepository.updateById.mockImplementation(async (_id, data) => ({
        ...invoice,
        ...data,
        supervisorId: 'secret-id',
      }));

      const result = await service.createFeedback('abc123', {
        rating: 5,
        comment: 'Great service',
      });

      expect(result.feedback?.rating).toBe(5);
      expect(result.feedback?.reviewerName).toBe('Acme');
      expect('supervisorId' in result).toBe(false);
    });

    it('should reject duplicate feedback and CANCELLED invoices', async () => {
      mockInvoiceRepository.getByLookupToken.mockResolvedValueOnce({
        id: 'inv-1',
        lookupToken: 'abc123',
        status: INVOICE_STATUS.PAID,
        feedback: { rating: 4, createdAt: new Date() },
      });

      await expect(service.createFeedback('abc123', { rating: 5 })).rejects.toThrow(BadRequestException);

      mockInvoiceRepository.getByLookupToken.mockResolvedValueOnce({
        id: 'inv-2',
        lookupToken: 'cancel123',
        status: INVOICE_STATUS.CANCELLED,
      });

      await expect(service.createFeedback('cancel123', { rating: 5 })).rejects.toThrow(BadRequestException);
    });

    it('should delegate getFeedbacks to repository', async () => {
      const expected = { items: [], total: 0, averageRating: 0, page: 1, limit: 10, totalPages: 0 };
      mockInvoiceRepository.findFeedbacks.mockResolvedValue(expected);

      const result = await service.getFeedbacks({ page: 1, limit: 10 });

      expect(mockInvoiceRepository.findFeedbacks).toHaveBeenCalledWith({ page: 1, limit: 10 });
      expect(result).toEqual(expected);
    });
  });

  describe('getSummary', () => {
    it('should mark overdue invoices and return repository summary', async () => {
      const expected = {
        totalInvoices: 5,
        totalRevenue: 1200,
        pendingAmount: 450,
        overdueAmount: 150,
        statusCounts: { created: 1, sent: 1, paid: 2, overdue: 1, cancelled: 0 },
        openDisputes: 1,
        totalFeedbacks: 2,
        averageRating: 4.5,
      };
      mockInvoiceRepository.markOverdueInvoices.mockResolvedValue({});
      mockInvoiceRepository.getSummary.mockResolvedValue(expected);

      const result = await service.getSummary();

      expect(mockInvoiceRepository.markOverdueInvoices).toHaveBeenCalledTimes(1);
      expect(mockInvoiceRepository.getSummary).toHaveBeenCalledTimes(1);
      expect(result).toEqual(expected);
    });
  });
});
