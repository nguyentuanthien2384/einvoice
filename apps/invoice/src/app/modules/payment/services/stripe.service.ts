import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { CreateCheckoutSessionRequest } from '@common/interfaces/common';

@Injectable()
export class StripeService {
  private stripe: Stripe;

  constructor(private configService: ConfigService) {
    this.stripe = new Stripe(configService.get('STRIPE_CONFIG.SECRET_KEY'), {
      apiVersion: '2025-10-29.clover',
    });
  }

  async expireCheckoutSession(sessionId: string) {
    try {
      await this.stripe.checkout.sessions.expire(sessionId);
    } catch (error) {
      const session = await this.stripe.checkout.sessions.retrieve(sessionId);
      if (session.status === 'expired') return;
      if (session.status === 'complete') throw new ConflictException('Checkout has already completed');
      throw error;
    }
  }

  async createCheckoutSession(params: CreateCheckoutSessionRequest) {
    const returnUrl = (key: string) => {
      const url = new URL(this.configService.get<string>(key));
      if (params.lookupToken) url.searchParams.set('token', params.lookupToken);
      return url.toString();
    };
    const session = await this.stripe.checkout.sessions.create({
      payment_method_types: ['card', 'amazon_pay', 'alipay'],
      mode: 'payment',
      success_url: returnUrl('STRIPE_CONFIG.SUCCESS_URL'),
      cancel_url: returnUrl('STRIPE_CONFIG.CANCEL_URL'),
      line_items: params.lineItems.map((item) => ({
        price_data: {
          currency: 'usd',
          product_data: {
            name: item.name,
          },
          unit_amount: Math.round(item.price * 100),
        },
        quantity: item.quantity,
      })),
      customer_email: params.clientEmail,
      metadata: {
        invoiceId: params.invoiceId,
      },
    });

    return {
      url: session.url,
      sessionId: session.id,
    };
  }
}
