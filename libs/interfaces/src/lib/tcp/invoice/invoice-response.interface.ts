import { Invoice } from '@common/schemas/invoice.schema';

export type InvoiceTcpResponse = Invoice;

export type PublicInvoiceTcpResponse = Omit<Invoice, 'supervisorId' | '_id' | 'checkoutSessionId'>;

export type PublicPaymentLinkTcpResponse = {
  paymentLink: string;
};

export type InvoiceFeedbackItemTcpResponse = {
  invoiceId: string;
  invoiceNumber?: string;
  clientName: string;
  clientEmail: string;
  rating: number;
  comment?: string;
  reviewerName?: string;
  createdAt: Date;
};

export type InvoiceFeedbackListTcpResponse = {
  items: InvoiceFeedbackItemTcpResponse[];
  total: number;
  averageRating: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type InvoiceStatusCountTcpResponse = {
  created: number;
  sent: number;
  paid: number;
  overdue: number;
  cancelled: number;
};

export type InvoiceSummaryTcpResponse = {
  totalInvoices: number;
  totalRevenue: number;
  pendingAmount: number;
  overdueAmount: number;
  statusCounts: InvoiceStatusCountTcpResponse;
  openDisputes: number;
  totalFeedbacks: number;
  averageRating: number;
};

export type InvoiceListTcpResponse = {
  items: Invoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
