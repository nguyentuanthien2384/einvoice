import { Prop, Schema } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BaseSchema, createSchema } from './base.schema';
import { DISPUTE_STATUS, INVOICE_STATUS } from '@common/constants/enum/invoice.enum';
import { ObjectId } from 'mongodb';

export class Client {
  @Prop({ type: String })
  name: string;

  @Prop({ type: String })
  email: string;

  @Prop({ type: String })
  address: string;

  @Prop({ type: String, required: false })
  taxCode?: string;
}

export class Item {
  @Prop({ type: String })
  productId: string;

  @Prop({ type: String })
  name: string;

  @Prop({ type: Number })
  quantity: number;

  @Prop({ type: Number })
  unitPrice: number;

  @Prop({ type: Number })
  vatRate: number;

  @Prop({ type: Number })
  total: number;
}

export class InvoiceDispute {
  @Prop({ type: String, required: true })
  reason: string;

  @Prop({ type: String, required: false })
  description?: string;

  @Prop({ type: String, required: false })
  reporterEmail?: string;

  @Prop({ type: String, enum: DISPUTE_STATUS, default: DISPUTE_STATUS.OPEN })
  status: DISPUTE_STATUS;

  @Prop({ type: String, required: false })
  resolutionNote?: string;

  @Prop({ type: Date, required: true })
  createdAt: Date;

  @Prop({ type: Date, required: false })
  resolvedAt?: Date;
}

export class InvoiceFeedback {
  @Prop({ type: Number, required: true, min: 1, max: 5 })
  rating: number;

  @Prop({ type: String, required: false })
  comment?: string;

  @Prop({ type: String, required: false })
  reviewerName?: string;

  @Prop({ type: Date, required: true })
  createdAt: Date;
}

@Schema({
  collection: 'invoice',
})
export class Invoice extends BaseSchema {
  @Prop({ type: String, unique: true, sparse: true })
  invoiceNumber?: string;

  @Prop({ type: String, unique: true, sparse: true })
  lookupToken?: string;

  @Prop({ type: Client })
  client: Client;

  @Prop({ type: Number })
  totalAmount: number;

  @Prop({ type: Number })
  vatAmount: number;

  @Prop({ type: String, enum: INVOICE_STATUS, default: INVOICE_STATUS.CREATED })
  status: INVOICE_STATUS;

  @Prop({ type: [Item] })
  items: Item[];

  @Prop({ type: Date, required: false })
  dueDate?: Date;

  @Prop({ type: String, required: false })
  notes?: string;

  @Prop({ type: Date, required: false })
  paidAt?: Date;

  @Prop({ type: ObjectId, required: false, ref: 'User' })
  supervisorId?: ObjectId;

  @Prop({ type: String, required: false })
  fileUrl?: string;

  @Prop({ type: String, required: false })
  receiptUrl?: string;

  @Prop({ type: String, required: false })
  paymentLink?: string;

  @Prop({ type: String, required: false, select: false })
  checkoutSessionId?: string;

  @Prop({ type: InvoiceDispute, required: false })
  dispute?: InvoiceDispute;

  @Prop({ type: InvoiceFeedback, required: false })
  feedback?: InvoiceFeedback;
}

export const InvoiceSchema = createSchema(Invoice);

export const InvoiceModelName = Invoice.name;
export const InvoiceDestination = {
  name: InvoiceModelName,
  schema: InvoiceSchema,
};

export type InvoiceModel = Model<Invoice>;
