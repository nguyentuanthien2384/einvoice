export interface ApiResponse<T> {
  code?: string;
  statusCode?: number;
  data: T;
  message?: string | string[];
  error?: string;
}

export type InvoiceStatus = 'created' | 'sent' | 'paid' | 'overdue' | 'cancelled';
export type DisputeStatus = 'open' | 'resolved' | 'rejected';

export interface UserProfile {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  permissions?: string[];
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description?: string | null;
  unit: string;
  price: number;
  vatRate: number;
}

export interface InvoiceClient {
  name: string;
  email: string;
  address: string;
  taxCode?: string;
}

export interface InvoiceItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  total: number;
}

export interface InvoiceDispute {
  reason: string;
  description?: string;
  reporterEmail?: string;
  status: DisputeStatus;
  resolutionNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface InvoiceFeedback {
  rating: number;
  comment?: string;
  reviewerName?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  lookupToken?: string;
  client: InvoiceClient;
  items: InvoiceItem[];
  vatAmount: number;
  totalAmount: number;
  status: InvoiceStatus;
  dueDate?: string;
  notes?: string;
  paidAt?: string;
  fileUrl?: string;
  receiptUrl?: string;
  paymentLink?: string;
  dispute?: InvoiceDispute;
  feedback?: InvoiceFeedback;
  createdAt?: string;
}

export type PublicInvoice = Invoice;

export interface InvoiceList {
  items: Invoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InvoiceStatusCount {
  created: number;
  sent: number;
  paid: number;
  overdue: number;
  cancelled: number;
}

export interface InvoiceSummary {
  totalInvoices: number;
  totalRevenue: number;
  pendingAmount: number;
  overdueAmount: number;
  statusCounts: InvoiceStatusCount;
  openDisputes: number;
  totalFeedbacks: number;
  averageRating: number;
}

export interface InvoiceFeedbackItem {
  invoiceId: string;
  invoiceNumber?: string;
  clientName: string;
  clientEmail: string;
  rating: number;
  comment?: string;
  reviewerName?: string;
  createdAt: string;
}

export interface InvoiceFeedbackList {
  items: InvoiceFeedbackItem[];
  total: number;
  averageRating: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ToastMessage {
  text: string;
  type: 'success' | 'error' | 'info';
}
