import { CreateCheckoutSessionRequest } from '@common/interfaces/common';
import { CreateInvoiceTcpRequest } from '@common/interfaces/tcp/invoice';
import { Invoice, Item } from '@common/schemas/invoice.schema';

export const calculateInvoiceTotals = (items: Item[]) => {
  const vatAmount = Number(
    items.reduce((acc, item) => acc + item.unitPrice * item.quantity * (item.vatRate / 100), 0).toFixed(2),
  );
  const totalAmount = Number(items.reduce((acc, item) => acc + item.total, 0).toFixed(2));

  return { vatAmount, totalAmount };
};

export const invoiceRequestMapping = (data: CreateInvoiceTcpRequest): Partial<Invoice> => {
  const items = data.items as Item[];
  const { vatAmount, totalAmount } = calculateInvoiceTotals(items);

  return {
    ...data,
    items,
    dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
    totalAmount,
    vatAmount,
  };
};

export const createCheckoutSessionMapping = (invoice: Invoice): CreateCheckoutSessionRequest => {
  return {
    invoiceId: invoice.id,
    clientEmail: invoice.client.email,
    lineItems: invoice.items.map((item) => ({
      name: item.quantity > 1 ? `${item.name} (x${item.quantity})` : item.name,
      price: item.total,
      quantity: 1,
    })),
  };
};
