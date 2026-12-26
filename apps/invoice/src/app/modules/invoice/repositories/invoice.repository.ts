import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery } from 'mongoose';
import { ObjectId } from 'mongodb';
import { Invoice, InvoiceModel, InvoiceModelName } from '@common/schemas/invoice.schema';
import { DISPUTE_STATUS, INVOICE_STATUS } from '@common/constants/enum/invoice.enum';
import {
  GetInvoiceFeedbacksTcpRequest,
  GetInvoicesTcpRequest,
  InvoiceFeedbackItemTcpResponse,
  InvoiceFeedbackListTcpResponse,
  InvoiceSummaryTcpResponse,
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

  async getCheckoutSessionId(id: string, paymentLink: string) {
    const invoice = await this.invoiceModel.findOne({ _id: id, paymentLink }).select('checkoutSessionId').lean();
    return invoice?.checkoutSessionId;
  }

  updateById(id: string, data: Partial<Invoice>, condition: FilterQuery<Invoice> = {}) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    const closed = data.status === INVOICE_STATUS.PAID || data.status === INVOICE_STATUS.CANCELLED;
    return this.invoiceModel.findOneAndUpdate(
      { ...condition, _id: id },
      { $set: data, ...(closed && { $unset: { paymentLink: 1, checkoutSessionId: 1 } }) },
      { new: true },
    );
  }

  deleteById(id: string) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return this.invoiceModel.findOneAndDelete({ _id: id, status: INVOICE_STATUS.CREATED });
  }

  async getNextInvoiceNumber(): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `INV-${year}${month}-`;

    const counters = this.invoiceModel.db.db.collection<{ _id: string; seq: number }>('invoice_counters');
    const key = { _id: prefix };
    const increment = { $inc: { seq: 1 } };
    let counter = await counters.findOneAndUpdate(key, increment, { returnDocument: 'after' });
    if (!counter) {
      // Initialize each month once, including invoices issued before counters were introduced.
      const latest = await this.invoiceModel
        .findOne({ invoiceNumber: new RegExp(`^${prefix}[0-9]+$`) })
        .collation({ locale: 'en', numericOrdering: true })
        .sort({ invoiceNumber: -1 })
        .select({ invoiceNumber: 1 })
        .lean();
      const seq = latest ? Number(latest.invoiceNumber.slice(prefix.length)) : 0;
      await counters.updateOne(key, { $setOnInsert: { seq } }, { upsert: true });
      counter = await counters.findOneAndUpdate(key, increment, { returnDocument: 'after' });
    }
    return `${prefix}${String(counter.seq).padStart(4, '0')}`;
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
        .sort({ 'feedback.createdAt': -1, _id: -1 })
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

  async getSummary(): Promise<InvoiceSummaryTcpResponse> {
    const [statusStats, openDisputes, feedbackStats] = await Promise.all([
      this.invoiceModel.aggregate<{ _id: INVOICE_STATUS; count: number; amount: number }>([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            amount: { $sum: '$totalAmount' },
          },
        },
      ]),
      this.invoiceModel.countDocuments({ 'dispute.status': DISPUTE_STATUS.OPEN }),
      this.invoiceModel.aggregate<{ _id: null; count: number; avg: number }>([
        { $match: { feedback: { $exists: true, $ne: null } } },
        { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: '$feedback.rating' } } },
      ]),
    ]);

    const statusCounts = {
      created: 0,
      sent: 0,
      paid: 0,
      overdue: 0,
      cancelled: 0,
    };
    const amountByStatus: Partial<Record<INVOICE_STATUS, number>> = {};

    for (const row of statusStats) {
      if (row._id in statusCounts) {
        statusCounts[row._id] = row.count;
      }
      amountByStatus[row._id] = row.amount || 0;
    }

    const totalInvoices =
      statusCounts.created + statusCounts.sent + statusCounts.paid + statusCounts.overdue + statusCounts.cancelled;
    const totalRevenue = Number((amountByStatus[INVOICE_STATUS.PAID] || 0).toFixed(2));
    const overdueAmount = Number((amountByStatus[INVOICE_STATUS.OVERDUE] || 0).toFixed(2));
    const pendingAmount = Number(((amountByStatus[INVOICE_STATUS.SENT] || 0) + overdueAmount).toFixed(2));
    const totalFeedbacks = feedbackStats[0]?.count || 0;
    const averageRating = feedbackStats[0]?.avg ? Number(feedbackStats[0].avg.toFixed(2)) : 0;

    return {
      totalInvoices,
      totalRevenue,
      pendingAmount,
      overdueAmount,
      statusCounts,
      openDisputes,
      totalFeedbacks,
      averageRating,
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
        const end = new Date(query.toDate);
        if (/^\d{4}-\d{2}-\d{2}$/.test(query.toDate)) {
          end.setUTCHours(23, 59, 59, 999);
        }
        createdAt.$lte = end;
      }
      filter.createdAt = createdAt;
    }

    const [items, total] = await Promise.all([
      this.invoiceModel
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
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
