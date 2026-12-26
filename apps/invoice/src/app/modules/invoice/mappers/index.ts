import { CreateCheckoutSessionRequest } from '@common/interfaces/common';
import { CreateInvoiceTcpRequest } from '@common/interfaces/tcp/invoice';
import { Invoice, Item } from '@common/schemas/invoice.schema';
import { lineAmounts } from '@common/utils/invoice-amount';

export const calculateInvoiceTotals = (items: Item[]) => {
  let vat = 0;
  let total = 0;
  for (const item of items) {
    const amounts = lineAmounts(item.unitPrice, item.quantity, item.vatRate);
    vat += amounts.vatCents;
    total += amounts.totalCents;
  }
  return { vatAmount: vat / 100, totalAmount: total / 100 };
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
    lookupToken: invoice.lookupToken,
    clientEmail: invoice.client.email,
    lineItems: invoice.items.map((item) => ({
      name: item.quantity > 1 ? `${item.name} (x${item.quantity})` : item.name,
      price: item.total,
      quantity: 1,
    })),
  };
};
