import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import { InvoicePaidTcpRequest } from '@common/interfaces/tcp/invoice';
import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom, map } from 'rxjs';
import Stripe from 'stripe';

@Injectable()
export class StripeWebhookService {
  private readonly logger = new Logger(StripeWebhookService.name);
  private stripe: Stripe;

  constructor(
    private configService: ConfigService,
    @Inject(TCP_SERVICES.INVOICE_SERVICE) private readonly invoiceClient: TcpClient,
  ) {
    this.stripe = new Stripe(configService.get('STRIPE_CONFIG.SECRET_KEY'), {
      apiVersion: '2025-10-29.clover',
    });
  }

  async processWebhook(params: { signature: string; rawBody: Buffer }) {
    const { rawBody, signature } = params;

    const event = this.verifyWebhookSignature(rawBody, signature);

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;

        if (session.payment_status === 'paid' && session.metadata?.invoiceId) {
          this.logger.log(`Payment received for invoice ${session.metadata.invoiceId}`);
          await this.updateInvoicePaid({
            invoiceId: session.metadata.invoiceId,
            amountCents: session.amount_total,
            currency: session.currency,
          });
        }

        break;
      }

      default:
        this.logger.log(`Unhandled event type ${event.type}`);
    }
  }

  verifyWebhookSignature(body: Buffer, signature: string) {
    try {
      return this.stripe.webhooks.constructEvent(
        body,
        signature,
        this.configService.get('STRIPE_CONFIG.WEBHOOK_SECRET'),
      );
    } catch {
      throw new BadRequestException('Invalid Stripe webhook');
    }
  }

  updateInvoicePaid(params: InvoicePaidTcpRequest) {
    return firstValueFrom(
      this.invoiceClient
        .send<string, InvoicePaidTcpRequest>(TCP_REQUEST_MESSAGE.INVOICE.UPDATE_INVOICE_PAID, params)
        .pipe(map((data) => data.data)),
    );
  }
}
