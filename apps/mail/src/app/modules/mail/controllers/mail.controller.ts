import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { InvoiceDisputedPayload, InvoicePaidPayload, InvoiceSentPayload } from '@common/interfaces/queue/invoice';
import { MailInvoiceService } from '../services/mail-invoice.service';

@Controller()
export class MailController {
  constructor(private readonly mailInvoiceService: MailInvoiceService) {}

  @EventPattern('invoice-sent')
  async invoiceSentEvent(@Payload() payload: InvoiceSentPayload) {
    await this.mailInvoiceService.sendInvoice(payload);
  }

  @EventPattern('invoice-paid')
  async invoicePaidEvent(@Payload() payload: InvoicePaidPayload) {
    await this.mailInvoiceService.sendInvoicePaidReceipt(payload);
  }

  @EventPattern('invoice-disputed')
  async invoiceDisputedEvent(@Payload() payload: InvoiceDisputedPayload) {
    await this.mailInvoiceService.sendInvoiceDisputedNotification(payload);
  }
}
