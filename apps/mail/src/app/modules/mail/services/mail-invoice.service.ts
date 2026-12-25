import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { firstValueFrom, map } from 'rxjs';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { InvoiceTcpResponse } from '@common/interfaces/tcp/invoice';
import { InvoiceDisputedPayload, InvoicePaidPayload, InvoiceSentPayload } from '@common/interfaces/queue/invoice';
import { MailTemplateService } from '../../mail-template/services/mail-template.service';
import { MailService } from './mail.service';

@Injectable()
export class MailInvoiceService {
  private readonly logger = new Logger(MailInvoiceService.name);

  constructor(
    @Inject(TCP_SERVICES.INVOICE_SERVICE) private readonly invoiceClient: TcpClient,
    private readonly mailTemplateService: MailTemplateService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  async sendInvoice(payload: InvoiceSentPayload) {
    const invoice = await this.getInvoiceById(payload.id);
    const senderName = this.configService.get<string>('MAIL_CONFIG.SENDER_NAME') || 'E-Invoice App';
    const lookupUrl = this.buildLookupUrl(invoice.lookupToken);
    const html = await this.mailTemplateService.render('invoice', {
      clientName: invoice.client.name,
      senderName,
      invoiceCode: invoice.invoiceNumber || `#${invoice.id}`,
      paymentLink: payload.paymentLink,
      lookupUrl,
    });

    try {
      await this.mailService.sendMail({
        html,
        subject: `Invoice ${invoice.invoiceNumber || `#${invoice.id}`}`,
        to: invoice.client.email,
        attachments: [{ filename: `invoice-${invoice.invoiceNumber || invoice.id}.pdf`, path: invoice.fileUrl }],
      });
    } catch (error) {
      this.logger.error(`Failed to send invoice email for invoice ${invoice.id}`, error);
    }
  }

  async sendInvoicePaidReceipt(payload: InvoicePaidPayload) {
    const invoice = await this.getInvoiceById(payload.id);
    const senderName = this.configService.get<string>('MAIL_CONFIG.SENDER_NAME') || 'E-Invoice App';
    const invoiceCode = invoice.invoiceNumber || `#${invoice.id}`;
    const lookupUrl = this.buildLookupUrl(invoice.lookupToken);
    const html = await this.mailTemplateService.render('invoice-paid', {
      clientName: invoice.client.name,
      senderName,
      invoiceCode,
      totalAmount: invoice.totalAmount,
      paidAt: invoice.paidAt,
      lookupUrl,
    });

    const attachmentPath = invoice.receiptUrl || invoice.fileUrl;

    try {
      await this.mailService.sendMail({
        html,
        subject: `Payment Receipt ${invoiceCode}`,
        to: invoice.client.email,
        attachments: attachmentPath ? [{ filename: `receipt-${invoiceCode}.pdf`, path: attachmentPath }] : undefined,
      });
    } catch (error) {
      this.logger.error(`Failed to send receipt email for invoice ${invoice.id}`, error);
    }
  }

  async sendInvoiceDisputedNotification(payload: InvoiceDisputedPayload) {
    const recipientEmail = this.configService.get<string>('MAIL_CONFIG.SENDER_EMAIL');
    if (!recipientEmail) {
      this.logger.warn(`Skipping dispute email for invoice ${payload.id}: MAIL_CONFIG.SENDER_EMAIL is not configured`);
      return;
    }

    const invoice = await this.getInvoiceById(payload.id);
    const senderName = this.configService.get<string>('MAIL_CONFIG.SENDER_NAME') || 'E-Invoice App';
    const invoiceCode = invoice.invoiceNumber || `#${invoice.id}`;
    const lookupUrl = this.buildLookupUrl(invoice.lookupToken);
    const html = await this.mailTemplateService.render('invoice-disputed', {
      invoiceCode,
      clientName: invoice.client.name,
      clientEmail: invoice.client.email,
      reporterEmail: payload.reporterEmail || invoice.client.email,
      reason: payload.reason,
      description: payload.description,
      lookupUrl,
      senderName,
    });

    try {
      await this.mailService.sendMail({
        html,
        subject: `[Dispute] Báo sai sót hóa đơn ${invoiceCode}`,
        to: recipientEmail,
      });
    } catch (error) {
      this.logger.error(`Failed to send dispute email for invoice ${invoice.id}`, error);
    }
  }

  private buildLookupUrl(lookupToken?: string): string | undefined {
    if (!lookupToken) {
      return undefined;
    }

    const baseUrl = (
      this.configService.get<string>('APP_CONFIG.PUBLIC_INVOICE_BASE_URL') ||
      'http://localhost:3300/api/v1/public/invoice'
    ).replace(/\/+$/, '');

    return `${baseUrl}/${lookupToken}`;
  }

  private getInvoiceById(id: string) {
    return firstValueFrom(
      this.invoiceClient
        .send<InvoiceTcpResponse, string>(TCP_REQUEST_MESSAGE.INVOICE.GET_BY_ID, id)
        .pipe(map((data) => data.data)),
    );
  }
}
