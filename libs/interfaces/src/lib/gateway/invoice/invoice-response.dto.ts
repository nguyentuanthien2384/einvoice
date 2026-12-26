import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BaseResponseDto } from '../common/base-response.dto';
import { DISPUTE_STATUS, INVOICE_STATUS } from '@common/constants/enum/invoice.enum';

class ClientResponseDto {
  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  address: string;

  @ApiPropertyOptional()
  taxCode?: string;
}

class ItemResponseDto {
  @ApiProperty({ type: String })
  productId: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  quantity: number;

  @ApiProperty()
  unitPrice: number;

  @ApiProperty()
  vatRate: number;

  @ApiProperty()
  total: number;
}

export class InvoiceDisputeResponseDto {
  @ApiProperty()
  reason: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional()
  reporterEmail?: string;

  @ApiProperty({ type: String, enum: DISPUTE_STATUS })
  status: DISPUTE_STATUS;

  @ApiPropertyOptional()
  resolutionNote?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional()
  resolvedAt?: Date;
}

export class InvoiceFeedbackResponseDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  rating: number;

  @ApiPropertyOptional()
  comment?: string;

  @ApiPropertyOptional()
  reviewerName?: string;

  @ApiProperty()
  createdAt: Date;
}

export class InvoiceResponseDto extends BaseResponseDto {
  @ApiPropertyOptional()
  invoiceNumber?: string;

  @ApiPropertyOptional()
  lookupToken?: string;

  @ApiProperty({ type: ClientResponseDto })
  client: ClientResponseDto;

  @ApiProperty()
  totalAmount: number;

  @ApiProperty()
  vatAmount: number;

  @ApiProperty({ type: String, enum: INVOICE_STATUS })
  status: INVOICE_STATUS;

  @ApiProperty({ type: [ItemResponseDto] })
  items: ItemResponseDto[];

  @ApiPropertyOptional()
  dueDate?: Date;

  @ApiPropertyOptional()
  notes?: string;

  @ApiPropertyOptional()
  paidAt?: Date;

  @ApiPropertyOptional({ type: String })
  supervisorId?: string;

  @ApiPropertyOptional()
  fileUrl?: string;

  @ApiPropertyOptional()
  receiptUrl?: string;

  @ApiPropertyOptional()
  paymentLink?: string;

  @ApiPropertyOptional({ type: InvoiceDisputeResponseDto })
  dispute?: InvoiceDisputeResponseDto;

  @ApiPropertyOptional({ type: InvoiceFeedbackResponseDto })
  feedback?: InvoiceFeedbackResponseDto;
}

export class PublicInvoiceResponseDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional()
  invoiceNumber?: string;

  @ApiPropertyOptional()
  lookupToken?: string;

  @ApiProperty({ type: ClientResponseDto })
  client: ClientResponseDto;

  @ApiProperty()
  totalAmount: number;

  @ApiProperty()
  vatAmount: number;

  @ApiProperty({ type: String, enum: INVOICE_STATUS })
  status: INVOICE_STATUS;

  @ApiProperty({ type: [ItemResponseDto] })
  items: ItemResponseDto[];

  @ApiPropertyOptional()
  dueDate?: Date;

  @ApiPropertyOptional()
  notes?: string;

  @ApiPropertyOptional()
  paidAt?: Date;

  @ApiPropertyOptional()
  fileUrl?: string;

  @ApiPropertyOptional()
  receiptUrl?: string;

  @ApiPropertyOptional()
  paymentLink?: string;

  @ApiPropertyOptional({ type: InvoiceDisputeResponseDto })
  dispute?: InvoiceDisputeResponseDto;

  @ApiPropertyOptional({ type: InvoiceFeedbackResponseDto })
  feedback?: InvoiceFeedbackResponseDto;

  @ApiPropertyOptional()
  createdAt?: Date;
}

export class PublicPaymentLinkResponseDto {
  @ApiProperty()
  paymentLink: string;
}

export class InvoiceFeedbackItemResponseDto {
  @ApiProperty()
  invoiceId: string;

  @ApiPropertyOptional()
  invoiceNumber?: string;

  @ApiProperty()
  clientName: string;

  @ApiProperty()
  clientEmail: string;

  @ApiProperty({ minimum: 1, maximum: 5 })
  rating: number;

  @ApiPropertyOptional()
  comment?: string;

  @ApiPropertyOptional()
  reviewerName?: string;

  @ApiProperty()
  createdAt: Date;
}

export class InvoiceFeedbackListResponseDto {
  @ApiProperty({ type: [InvoiceFeedbackItemResponseDto] })
  items: InvoiceFeedbackItemResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  averageRating: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}

export class InvoiceStatusCountResponseDto {
  @ApiProperty()
  created: number;

  @ApiProperty()
  sent: number;

  @ApiProperty()
  paid: number;

  @ApiProperty()
  overdue: number;

  @ApiProperty()
  cancelled: number;
}

export class InvoiceSummaryResponseDto {
  @ApiProperty()
  totalInvoices: number;

  @ApiProperty()
  totalRevenue: number;

  @ApiProperty()
  pendingAmount: number;

  @ApiProperty()
  overdueAmount: number;

  @ApiProperty({ type: InvoiceStatusCountResponseDto })
  statusCounts: InvoiceStatusCountResponseDto;

  @ApiProperty()
  openDisputes: number;

  @ApiProperty()
  totalFeedbacks: number;

  @ApiProperty()
  averageRating: number;
}

export class InvoiceListResponseDto {
  @ApiProperty({ type: [InvoiceResponseDto] })
  items: InvoiceResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}
