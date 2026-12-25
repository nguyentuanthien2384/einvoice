import { Invoice } from '@common/schemas/invoice.schema';

export type InvoiceTcpResponse = Invoice;

export type InvoiceListTcpResponse = {
  items: Invoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
