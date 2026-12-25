import axios from 'axios';
import { getAccessToken } from '../support/auth.helper';
import {
  CreateInvoiceRequestDto,
  InvoiceFeedbackListResponseDto,
  InvoiceListResponseDto,
  InvoiceResponseDto,
  PublicInvoiceResponseDto,
  PublicPaymentLinkResponseDto,
} from '@common/interfaces/gateway/invoice';
import { LoginResponseDto } from '@common/interfaces/gateway/authorizer';
import { ProductResponseDto } from '@common/interfaces/gateway/product';

describe('E-Invoice Full API E2E (HTTP)', () => {
  let accessToken: string;
  let refreshToken: string;
  let userEmail: string;
  let createdProductId: number;

  beforeAll(async () => {
    const authData = await getAccessToken();
    accessToken = authData.accessToken;
    refreshToken = authData.refreshToken;
    userEmail = authData.user.email;
  }, 20000);

  it('should enforce auth and RBAC, return profile, and refresh token', async () => {
    await expect(axios.get('/product')).rejects.toMatchObject({ response: { status: 401 } });

    const meRes = await axios.get<{ data: { email: string; permissions: string[] } }>('/user/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(meRes.status).toBe(200);
    expect(meRes.data.data.email).toBe(userEmail);
    expect(meRes.data.data.permissions).toContain('invoice.create');
    expect(meRes.data.data.permissions).not.toContain('user.create');

    await expect(
      axios.post(
        '/user',
        {
          firstName: 'Evil',
          lastName: 'Admin',
          email: `evil${Date.now()}@example.com`,
          password: 'Password@123',
          roles: ['68a3f2f1b3e811435a8ad004'],
        },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      ),
    ).rejects.toMatchObject({ response: { status: 403 } });

    const refreshRes = await axios.post<{ data: LoginResponseDto }>('/authorizer/refresh', { refreshToken });
    expect(refreshRes.status).toBe(201);
    expect(refreshRes.data.data.accessToken).toBeTruthy();
    accessToken = refreshRes.data.data.accessToken;
    refreshToken = refreshRes.data.data.refreshToken;
  }, 15000);

  it('should support product CRUD endpoints', async () => {
    const unique = Date.now();
    const createRes = await axios.post<{ data: ProductResponseDto }>(
      '/product',
      {
        sku: `E2E-SKU-${unique}`,
        name: `E2E Product ${unique}`,
        description: 'End-to-end test product',
        price: 100,
        unit: 'pcs',
        vatRate: 10,
      },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect(createRes.status).toBe(201);
    createdProductId = createRes.data.data.id;

    const listRes = await axios.get<{ data: ProductResponseDto[] }>('/product', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(listRes.status).toBe(200);
    expect(listRes.data.data.some((p) => p.id === createdProductId)).toBe(true);

    const detailRes = await axios.get<{ data: ProductResponseDto }>(`/product/${createdProductId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(detailRes.status).toBe(200);
    expect(detailRes.data.data.price).toBe(100);

    const updateRes = await axios.patch<{ data: ProductResponseDto }>(
      `/product/${createdProductId}`,
      { price: 120 },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect(updateRes.status).toBe(200);
    expect(updateRes.data.data.price).toBe(120);
  }, 15000);

  it('should create invoice with server-side calculation, filter, update, send, cancel, and delete', async () => {
    const authHeaders = { Authorization: `Bearer ${accessToken}` };
    const createPayload: CreateInvoiceRequestDto = {
      client: {
        name: 'Client A',
        email: 'vebacod587@lawior.com',
        address: '123 St',
        taxCode: '0312345678',
      },
      items: [
        {
          productId: String(createdProductId),
          quantity: 2,
          // Client sends forged values — server must ignore and compute from product price=120, vatRate=10%
          unitPrice: 1,
          vatRate: 0,
          total: 2,
        },
      ],
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      notes: 'Initial note',
    };

    const createRes = await axios.post<{ data: InvoiceResponseDto }>('/invoice', createPayload, {
      headers: authHeaders,
    });
    expect(createRes.status).toBe(201);
    const invoice = createRes.data.data;
    expect(invoice.invoiceNumber).toMatch(/^INV-\d{6}-\d{4}$/);
    expect(invoice.lookupToken).toMatch(/^[a-f0-9]{48}$/);
    expect(invoice.vatAmount).toBe(24);
    expect(invoice.totalAmount).toBe(264);
    expect(invoice.client.taxCode).toBe('0312345678');

    // Draft invoice must NOT be exposed publicly
    await expect(axios.get(`/public/invoice/${invoice.lookupToken}`)).rejects.toMatchObject({
      response: { status: 404 },
    });

    const listRes = await axios.get<{ data: InvoiceListResponseDto }>('/invoice?status=created&page=1&limit=10', {
      headers: authHeaders,
    });
    expect(listRes.status).toBe(200);
    expect(listRes.data.data.items.some((item) => item.id === invoice.id)).toBe(true);

    const detailRes = await axios.get<{ data: InvoiceResponseDto }>(`/invoice/${invoice.id}`, {
      headers: authHeaders,
    });
    expect(detailRes.status).toBe(200);
    expect(detailRes.data.data.invoiceNumber).toBe(invoice.invoiceNumber);

    const updateRes = await axios.patch<{ data: InvoiceResponseDto }>(
      `/invoice/${invoice.id}`,
      { notes: 'Updated draft note' },
      { headers: authHeaders },
    );
    expect(updateRes.status).toBe(200);
    expect(updateRes.data.data.notes).toBe('Updated draft note');

    const sendRes = await axios.post(`/invoice/${invoice.id}/send`, {}, { headers: authHeaders });
    expect(sendRes.status).toBe(201);

    const afterSendRes = await axios.get<{ data: InvoiceResponseDto }>(`/invoice/${invoice.id}`, {
      headers: authHeaders,
    });
    expect(afterSendRes.data.data.status).toBe('sent');
    expect(afterSendRes.data.data.fileUrl).toBeTruthy();
    expect(afterSendRes.data.data.paymentLink).toBeTruthy();

    // Public lookup portal (no Authorization header)
    const publicRes = await axios.get<{ data: PublicInvoiceResponseDto }>(`/public/invoice/${invoice.lookupToken}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.data.data.invoiceNumber).toBe(invoice.invoiceNumber);
    expect(publicRes.data.data.fileUrl).toBeTruthy();
    expect(publicRes.data.data.paymentLink).toBeTruthy();
    expect((publicRes.data.data as unknown as Record<string, unknown>).supervisorId).toBeUndefined();

    // Refresh public Stripe payment link
    const payRes = await axios.post<{ data: PublicPaymentLinkResponseDto }>(
      `/public/invoice/${invoice.lookupToken}/pay`,
      {},
    );
    expect(payRes.status).toBe(201);
    expect(payRes.data.data.paymentLink).toContain('checkout.stripe.com');

    // Public dispute reporting & internal resolution
    const disputeRes = await axios.post<{ data: PublicInvoiceResponseDto }>(
      `/public/invoice/${invoice.lookupToken}/dispute`,
      {
        reason: 'Sai mã số thuế',
        description: 'Vui lòng cập nhật lại mã số thuế trên hóa đơn',
      },
    );
    expect(disputeRes.status).toBe(201);
    expect(disputeRes.data.data.dispute?.status).toBe('open');

    await expect(
      axios.post(`/public/invoice/${invoice.lookupToken}/dispute`, { reason: 'Trùng lặp' }),
    ).rejects.toMatchObject({ response: { status: 400 } });

    const resolveRes = await axios.patch<{ data: InvoiceResponseDto }>(
      `/invoice/${invoice.id}/dispute/resolve`,
      { status: 'resolved', resolutionNote: 'Đã xác nhận và điều chỉnh' },
      { headers: authHeaders },
    );
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.data.data.dispute?.status).toBe('resolved');
    expect(resolveRes.data.data.dispute?.resolutionNote).toBe('Đã xác nhận và điều chỉnh');

    // Public feedback & internal feedback summary
    const feedbackRes = await axios.post<{ data: PublicInvoiceResponseDto }>(
      `/public/invoice/${invoice.lookupToken}/feedback`,
      { rating: 5, comment: 'Dịch vụ nhanh chóng' },
    );
    expect(feedbackRes.status).toBe(201);
    expect(feedbackRes.data.data.feedback?.rating).toBe(5);

    await expect(axios.post(`/public/invoice/${invoice.lookupToken}/feedback`, { rating: 4 })).rejects.toMatchObject({
      response: { status: 400 },
    });

    const feedbackListRes = await axios.get<{ data: InvoiceFeedbackListResponseDto }>('/invoice/feedbacks', {
      headers: authHeaders,
    });
    expect(feedbackListRes.status).toBe(200);
    expect(feedbackListRes.data.data.items.some((item) => item.invoiceId === invoice.id)).toBe(true);
    expect(feedbackListRes.data.data.averageRating).toBeGreaterThan(0);

    // Draft cancel flow
    const cancelDraftRes = await axios.post<{ data: InvoiceResponseDto }>('/invoice', createPayload, {
      headers: authHeaders,
    });
    const cancelRes = await axios.post<{ data: InvoiceResponseDto }>(
      `/invoice/${cancelDraftRes.data.data.id}/cancel`,
      {},
      { headers: authHeaders },
    );
    expect(cancelRes.status).toBe(201);
    expect(cancelRes.data.data.status).toBe('cancelled');

    // Draft delete flow
    const deleteDraftRes = await axios.post<{ data: InvoiceResponseDto }>('/invoice', createPayload, {
      headers: authHeaders,
    });
    const deleteRes = await axios.delete(`/invoice/${deleteDraftRes.data.data.id}`, {
      headers: authHeaders,
    });
    expect(deleteRes.status).toBe(200);
    await expect(axios.get(`/invoice/${deleteDraftRes.data.data.id}`, { headers: authHeaders })).rejects.toMatchObject({
      response: { status: 404 },
    });
  }, 30000);
});
