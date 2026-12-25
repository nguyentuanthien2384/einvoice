import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery } from 'mongoose';
import { ObjectId } from 'mongodb';
import { Invoice, InvoiceModel, InvoiceModelName } from '@common/schemas/invoice.schema';
import { INVOICE_STATUS } from '@common/constants/enum/invoice.enum';
import {
  GetInvoiceFeedbacksTcpRequest,
  GetInvoicesTcpRequest,
  InvoiceFeedbackItemTcpResponse,
  InvoiceFeedbackListTcpResponse,
} from '@common/interfaces/tcp/invoice';

@Injectable()
export class InvoiceRepository {
  constructor(@InjectModel(InvoiceModelName) private readonly invoiceModel: InvoiceModel) {}

  create(data: Partial<Invoice>) {
    return this.invoiceModel.create({
      ...data,
      status: INVOICE_STATUS.CREATED,
    });
  }

  getById(id: string) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return this.invoiceModel.findById(id);
  }

  getByLookupToken(lookupToken: string) {
    if (!lookupToken?.trim()) {
      return null;
    }

    return this.invoiceModel.findOne({ lookupToken: lookupToken.trim() });
  }

  updateById(id: string, data: Partial<Invoice>) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return this.invoiceModel.findByIdAndUpdate(id, data, { new: true });
  }

  deleteById(id: string) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return this.invoiceModel.findByIdAndDelete(id);
  }

  async getNextInvoiceNumber(): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `INV-${year}${month}-`;

    const latest = await this.invoiceModel
      .findOne({ invoiceNumber: new RegExp(`^${prefix}`) })
      .sort({ invoiceNumber: -1 })
      .select({ invoiceNumber: 1 })
      .lean();

    const lastSeq = latest?.invoiceNumber ? Number(latest.invoiceNumber.slice(prefix.length)) || 0 : 0;
    return `${prefix}${String(lastSeq + 1).padStart(4, '0')}`;
  }

  markOverdueInvoices() {
    return this.invoiceModel.updateMany(
      {
        status: INVOICE_STATUS.SENT,
        dueDate: { $lt: new Date() },
      },
      {
        status: INVOICE_STATUS.OVERDUE,
      },
    );
  }

  async findFeedbacks(query: GetInvoiceFeedbacksTcpRequest): Promise<InvoiceFeedbackListTcpResponse> {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 10));
    const filter: FilterQuery<Invoice> = {
      feedback: { $exists: true, $ne: null },
    };

    const [docs, total, stats] = await Promise.all([
      this.invoiceModel
        .find(filter)
        .sort({ 'feedback.createdAt': -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      this.invoiceModel.countDocuments(filter),
      this.invoiceModel.aggregate<{ _id: null; averageRating: number }>([
        { $match: filter },
        { $group: { _id: null, averageRating: { $avg: '$feedback.rating' } } },
      ]),
    ]);

    const items: InvoiceFeedbackItemTcpResponse[] = docs.map((doc) => ({
      invoiceId: doc.id,
      invoiceNumber: doc.invoiceNumber,
      clientName: doc.client?.name,
      clientEmail: doc.client?.email,
      rating: doc.feedback.rating,
      comment: doc.feedback.comment,
      reviewerName: doc.feedback.reviewerName || doc.client?.name,
      createdAt: doc.feedback.createdAt,
    }));

    const averageRating = stats.length > 0 ? Number((stats[0].averageRating || 0).toFixed(2)) : 0;

    return {
      items,
      total,
      averageRating,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findAll(query: GetInvoicesTcpRequest) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 10));
    const filter: FilterQuery<Invoice> = {};

    if (query?.status) {
      filter.status = query.status;
    }

    if (query?.search?.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { invoiceNumber: regex },
        { 'client.name': regex },
        { 'client.email': regex },
        { 'client.taxCode': regex },
      ];
    }

    if (query?.fromDate || query?.toDate) {
      const createdAt: Record<string, Date> = {};
      if (query.fromDate) {
        createdAt.$gte = new Date(query.fromDate);
      }
      if (query.toDate) {
        createdAt.$lte = new Date(query.toDate);
      }
      filter.createdAt = createdAt;
    }

    const [items, total] = await Promise.all([
      this.invoiceModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      this.invoiceModel.countDocuments(filter),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
