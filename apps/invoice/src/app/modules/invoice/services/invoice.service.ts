import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { InvoiceRepository } from '../repositories/invoice.repository';
import {
  CreateInvoiceTcpRequest,
  GetInvoiceFeedbacksTcpRequest,
  GetInvoicesTcpRequest,
  PublicInvoiceTcpResponse,
  SendInvoiceTcpReq,
} from '@common/interfaces/tcp/invoice';
import {
  CreateInvoiceDisputeRequestDto,
  CreateInvoiceFeedbackRequestDto,
  ResolveInvoiceDisputeRequestDto,
  UpdateInvoiceRequestDto,
} from '@common/interfaces/gateway/invoice';
import { calculateInvoiceTotals, createCheckoutSessionMapping } from '../mappers';
import { DISPUTE_STATUS, INVOICE_STATUS } from '@common/constants/enum/invoice.enum';
import { ERROR_CODE } from '@common/constants/enum/error-code.enum';
import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import { Invoice, InvoiceDispute, InvoiceFeedback, Item } from '@common/schemas/invoice.schema';
import { firstValueFrom, map } from 'rxjs';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { ObjectId } from 'mongodb';
import { UploadFileTcpReq } from '@common/interfaces/tcp/media';
import { ProductTcpResponse } from '@common/interfaces/tcp/product';
import { PaymentService } from '../../payment/services/payment.service';
import { KafkaService } from '@common/kafka/kafka.service';
import { InvoiceDisputedPayload, InvoicePaidPayload, InvoiceSentPayload } from '@common/interfaces/queue/invoice';

@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(
    private readonly invoiceRepository: InvoiceRepository,
    @Inject(TCP_SERVICES.PRODUCT_SERVICE) private readonly productClient: TcpClient,
    @Inject(TCP_SERVICES.PDF_GENERATOR_SERVICE) private readonly pdfGeneratorClient: TcpClient,
    @Inject(TCP_SERVICES.MEDIA_SERVICE) private readonly mediaClient: TcpClient,
    private readonly paymentService: PaymentService,
    private readonly kafkaClient: KafkaService,
  ) {}

  async create(params: CreateInvoiceTcpRequest) {
    const items = await this.resolveItemsFromProducts(params.items);
    const { vatAmount, totalAmount } = calculateInvoiceTotals(items);
    const invoiceNumber = await this.invoiceRepository.getNextInvoiceNumber();
    const lookupToken = randomBytes(24).toString('hex');

    return this.invoiceRepository.create({
      invoiceNumber,
      lookupToken,
      client: params.client,
      items,
      vatAmount,
      totalAmount,
      dueDate: params.dueDate ? new Date(params.dueDate) : undefined,
      notes: params.notes,
    });
  }

  async getAll(query: GetInvoicesTcpRequest) {
    await this.invoiceRepository.markOverdueInvoices();
    return this.invoiceRepository.findAll(query);
  }

  async getById(id: string) {
    const invoice = await this.invoiceRepository.getById(id);
    if (!invoice) {
      throw new NotFoundException(ERROR_CODE.INVOICE_NOT_FOUND);
    }

    if (invoice.status === INVOICE_STATUS.SENT && invoice.dueDate && invoice.dueDate < new Date()) {
      return this.invoiceRepository.updateById(id, { status: INVOICE_STATUS.OVERDUE });
    }

    return invoice;
  }

  async updateById(id: string, data: UpdateInvoiceRequestDto) {
    const invoice = await this.getById(id);

    if (invoice.status !== INVOICE_STATUS.CREATED) {
      throw new BadRequestException(ERROR_CODE.INVOICE_CAN_NOT_BE_UPDATED);
    }

    const updateData: Partial<Invoice> = {};

    if (data.client) {
      updateData.client = data.client;
    }

    if (data.notes !== undefined) {
      updateData.notes = data.notes;
    }

    if (data.dueDate !== undefined) {
      updateData.dueDate = new Date(data.dueDate);
    }

    if (data.items) {
      const items = await this.resolveItemsFromProducts(data.items);
      const { vatAmount, totalAmount } = calculateInvoiceTotals(items);
      updateData.items = items;
      updateData.vatAmount = vatAmount;
      updateData.totalAmount = totalAmount;
    }

    return this.invoiceRepository.updateById(id, updateData);
  }

  async cancelById(id: string) {
    const invoice = await this.getById(id);

    if (invoice.status === INVOICE_STATUS.PAID || invoice.status === INVOICE_STATUS.CANCELLED) {
      throw new BadRequestException(ERROR_CODE.INVOICE_CAN_NOT_BE_CANCELLED);
    }

    return this.invoiceRepository.updateById(id, { status: INVOICE_STATUS.CANCELLED });
  }

  async deleteById(id: string) {
    const invoice = await this.getById(id);

    if (invoice.status !== INVOICE_STATUS.CREATED) {
      throw new BadRequestException(ERROR_CODE.INVOICE_CAN_NOT_BE_DELETED);
    }

    await this.invoiceRepository.deleteById(id);
  }

  async sendById(params: SendInvoiceTcpReq) {
    const { invoiceId, userId } = params;

    let invoice = await this.getById(invoiceId);

    if (invoice.status !== INVOICE_STATUS.CREATED) {
      throw new BadRequestException(ERROR_CODE.INVOICE_CAN_NOT_BE_SENT);
    }

    if (!invoice.lookupToken) {
      invoice = await this.invoiceRepository.updateById(invoiceId, {
        lookupToken: randomBytes(24).toString('hex'),
      });
    }

    const pdfBase64 = await this.generatorInvoicePdf(invoice);

    const fileUrl = await this.uploadFile({ fileBase64: pdfBase64, fileName: `invoice-${invoiceId}` });

    const checkoutData = await this.paymentService.createCheckoutSession(createCheckoutSessionMapping(invoice));

    await this.invoiceRepository.updateById(invoiceId, {
      status: INVOICE_STATUS.SENT,
      supervisorId: new ObjectId(userId),
      fileUrl,
      paymentLink: checkoutData.url,
    });

    this.kafkaClient.emit<InvoiceSentPayload>('invoice-sent', {
      id: invoiceId,
      paymentLink: checkoutData.url,
    });
  }

  async getByLookupToken(lookupToken: string): Promise<PublicInvoiceTcpResponse> {
    const invoice = await this.findPublicInvoiceByToken(lookupToken);
    return this.toPublicInvoice(invoice);
  }

  async createPublicPaymentLink(lookupToken: string): Promise<{ paymentLink: string }> {
    const invoice = await this.findPublicInvoiceByToken(lookupToken);

    if (invoice.status !== INVOICE_STATUS.SENT && invoice.status !== INVOICE_STATUS.OVERDUE) {
      throw new BadRequestException(ERROR_CODE.INVOICE_CAN_NOT_BE_PAID);
    }

    const checkoutData = await this.paymentService.createCheckoutSession(createCheckoutSessionMapping(invoice));
    await this.invoiceRepository.updateById(invoice.id, {
      paymentLink: checkoutData.url,
    });

    return { paymentLink: checkoutData.url };
  }

  async createDispute(lookupToken: string, data: CreateInvoiceDisputeRequestDto): Promise<PublicInvoiceTcpResponse> {
    const invoice = await this.findPublicInvoiceByToken(lookupToken);

    if (invoice.status === INVOICE_STATUS.CREATED || invoice.status === INVOICE_STATUS.CANCELLED) {
      throw new BadRequestException(ERROR_CODE.INVOICE_CAN_NOT_BE_DISPUTED);
    }

    if (invoice.dispute?.status === DISPUTE_STATUS.OPEN) {
      throw new BadRequestException(ERROR_CODE.INVOICE_DISPUTE_ALREADY_EXISTS);
    }

    const dispute: InvoiceDispute = {
      reason: data.reason.trim(),
      description: data.description?.trim(),
      reporterEmail: data.reporterEmail || invoice.client.email,
      status: DISPUTE_STATUS.OPEN,
      createdAt: new Date(),
    };

    const updated = await this.invoiceRepository.updateById(invoice.id, { dispute });

    this.kafkaClient.emit<InvoiceDisputedPayload>('invoice-disputed', {
      id: invoice.id,
      reason: dispute.reason,
      description: dispute.description,
      reporterEmail: dispute.reporterEmail,
    });

    return this.toPublicInvoice(updated);
  }

  async resolveDispute(id: string, data: ResolveInvoiceDisputeRequestDto): Promise<Invoice> {
    const invoice = await this.getById(id);

    if (!invoice.dispute) {
      throw new NotFoundException(ERROR_CODE.INVOICE_DISPUTE_NOT_FOUND);
    }

    const updatedDispute: InvoiceDispute = {
      reason: invoice.dispute.reason,
      description: invoice.dispute.description,
      reporterEmail: invoice.dispute.reporterEmail,
      createdAt: invoice.dispute.createdAt,
      status: data.status,
      resolutionNote: data.resolutionNote?.trim(),
      resolvedAt: new Date(),
    };

    return this.invoiceRepository.updateById(id, { dispute: updatedDispute });
  }

  async createFeedback(lookupToken: string, data: CreateInvoiceFeedbackRequestDto): Promise<PublicInvoiceTcpResponse> {
    const invoice = await this.findPublicInvoiceByToken(lookupToken);

    if (invoice.status === INVOICE_STATUS.CREATED || invoice.status === INVOICE_STATUS.CANCELLED) {
      throw new BadRequestException(ERROR_CODE.INVOICE_CAN_NOT_BE_RATED);
    }

    if (invoice.feedback) {
      throw new BadRequestException(ERROR_CODE.INVOICE_FEEDBACK_ALREADY_EXISTS);
    }

    const feedback: InvoiceFeedback = {
      rating: data.rating,
      comment: data.comment?.trim(),
      reviewerName: data.reviewerName?.trim() || invoice.client.name,
      createdAt: new Date(),
    };

    const updated = await this.invoiceRepository.updateById(invoice.id, { feedback });
    return this.toPublicInvoice(updated);
  }

  getFeedbacks(query: GetInvoiceFeedbacksTcpRequest) {
    return this.invoiceRepository.findFeedbacks(query);
  }

  private async findPublicInvoiceByToken(lookupToken: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.getByLookupToken(lookupToken);
    if (!invoice || invoice.status === INVOICE_STATUS.CREATED) {
      throw new NotFoundException(ERROR_CODE.INVOICE_NOT_FOUND);
    }

    if (invoice.status === INVOICE_STATUS.SENT && invoice.dueDate && invoice.dueDate < new Date()) {
      return this.invoiceRepository.updateById(invoice.id, { status: INVOICE_STATUS.OVERDUE });
    }

    return invoice;
  }

  private toPublicInvoice(invoice: Invoice): PublicInvoiceTcpResponse {
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      lookupToken: invoice.lookupToken,
      client: invoice.client,
      totalAmount: invoice.totalAmount,
      vatAmount: invoice.vatAmount,
      status: invoice.status,
      items: invoice.items,
      dueDate: invoice.dueDate,
      notes: invoice.notes,
      paidAt: invoice.paidAt,
      fileUrl: invoice.fileUrl,
      receiptUrl: invoice.receiptUrl,
      paymentLink: invoice.paymentLink,
      dispute: invoice.dispute,
      feedback: invoice.feedback,
      createdAt: invoice.createdAt,
      updatedAt: invoice.updatedAt,
    };
  }

  private async resolveItemsFromProducts(rawItems: CreateInvoiceTcpRequest['items']): Promise<Item[]> {
    const parsedIds = rawItems.map((item) => Number(item.productId));
    if (parsedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
      throw new BadRequestException(ERROR_CODE.PRODUCT_NOT_FOUND);
    }

    const uniqueIds = Array.from(new Set(parsedIds));
    const products = await this.getProductsByIds(uniqueIds);
    const productMap = new Map<number, ProductTcpResponse>(products.map((product) => [product.id, product]));

    return rawItems.map((item, idx) => {
      const product = productMap.get(parsedIds[idx]);
      if (!product) {
        throw new NotFoundException(ERROR_CODE.PRODUCT_NOT_FOUND);
      }

      const unitPrice = product.price;
      const vatRate = product.vatRate;
      const subtotal = unitPrice * item.quantity;
      const vat = Number((subtotal * (vatRate / 100)).toFixed(2));
      const total = Number((subtotal + vat).toFixed(2));

      return {
        productId: String(product.id),
        name: product.name,
        quantity: item.quantity,
        unitPrice,
        vatRate,
        total,
      };
    });
  }

  getProductsByIds(ids: number[]) {
    return firstValueFrom(
      this.productClient
        .send<ProductTcpResponse[], number[]>(TCP_REQUEST_MESSAGE.PRODUCT.GET_BY_IDS, ids)
        .pipe(map((data) => data.data || [])),
    );
  }

  generatorInvoicePdf(data: Invoice) {
    return firstValueFrom(
      this.pdfGeneratorClient
        .send<string, Invoice>(TCP_REQUEST_MESSAGE.PDF_GENERATOR.CREATE_INVOICE_PDF, data)
        .pipe(map((data) => data.data)),
    );
  }

  uploadFile(data: UploadFileTcpReq) {
    return firstValueFrom(
      this.mediaClient
        .send<string, UploadFileTcpReq>(TCP_REQUEST_MESSAGE.MEDIA.UPLOAD_FILE, data)
        .pipe(map((data) => data.data)),
    );
  }

  async updateInvoicePaid(invoiceId: string) {
    const invoice = await this.getById(invoiceId);
    if (invoice.status === INVOICE_STATUS.PAID) {
      return invoice;
    }

    let paidInvoice = await this.invoiceRepository.updateById(invoiceId, {
      status: INVOICE_STATUS.PAID,
      paidAt: new Date(),
    });

    try {
      const receiptBase64 = await this.generatorInvoicePdf(paidInvoice);
      const receiptUrl = await this.uploadFile({
        fileBase64: receiptBase64,
        fileName: `receipt-${invoiceId}`,
      });
      paidInvoice = await this.invoiceRepository.updateById(invoiceId, { receiptUrl });
    } catch (error) {
      this.logger.warn(`Failed to generate/upload receipt PDF for invoice ${invoiceId}`, error);
    }

    this.kafkaClient.emit<InvoicePaidPayload>('invoice-paid', {
      id: invoiceId,
    });

    return paidInvoice;
  }
}
