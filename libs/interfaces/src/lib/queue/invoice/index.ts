export type InvoiceSentPayload = {
  id: string;
  paymentLink: string;
};

export type InvoicePaidPayload = {
  id: string;
};

export type InvoiceDisputedPayload = {
  id: string;
  reason: string;
  description?: string;
  reporterEmail?: string;
};
