import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { of } from 'rxjs';
import Stripe from 'stripe';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { StripeWebhookService } from './stripe-webhook.service';

describe('StripeWebhookService', () => {
  const secret = 'whsec_local_test';
  const stripe = new Stripe('sk_test_local');
  const config = new ConfigService({ STRIPE_CONFIG: { SECRET_KEY: 'sk_test_local', WEBHOOK_SECRET: secret } });
  const client = { send: jest.fn(), emit: jest.fn() };
  const service = new StripeWebhookService(config, client);

  function event(type: string, status: string) {
    const payload = JSON.stringify({
      type,
      data: { object: { payment_status: status, amount_total: 1250, currency: 'usd', metadata: { invoiceId: 'inv' } } },
    });
    return { rawBody: Buffer.from(payload), signature: stripe.webhooks.generateTestHeaderString({ payload, secret }) };
  }

  beforeEach(() => {
    client.send.mockReset().mockReturnValue(of({ data: 'OK' }));
  });

  it('maps invalid webhook signatures to a client error', async () => {
    await expect(service.processWebhook({ rawBody: Buffer.from('{}'), signature: '' })).rejects.toThrow(
      BadRequestException,
    );
    expect(client.send).not.toHaveBeenCalled();
  });

  it('waits for payment confirmation when Checkout completes unpaid', async () => {
    await service.processWebhook(event('checkout.session.completed', 'unpaid'));
    expect(client.send).not.toHaveBeenCalled();
  });

  it.each(['checkout.session.completed', 'checkout.session.async_payment_succeeded'])(
    'forwards the paid amount and currency for %s',
    async (type) => {
      await service.processWebhook(event(type, 'paid'));
      expect(client.send).toHaveBeenCalledWith(TCP_REQUEST_MESSAGE.INVOICE.UPDATE_INVOICE_PAID, {
        invoiceId: 'inv',
        currency: 'usd',
        amountCents: 1250,
      });
    },
  );
});
