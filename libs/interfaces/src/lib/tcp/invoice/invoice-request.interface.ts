import {
  CreateInvoiceDisputeRequestDto,
  CreateInvoiceFeedbackRequestDto,
  CreateInvoiceRequestDto,
  GetInvoiceFeedbacksQueryDto,
  GetInvoicesQueryDto,
  ResolveInvoiceDisputeRequestDto,
  UpdateInvoiceRequestDto,
} from '../../gateway/invoice';

export type CreateInvoiceTcpRequest = CreateInvoiceRequestDto;

export type UpdateInvoiceTcpRequest = {
  id: string;
  data: UpdateInvoiceRequestDto;
};

export type GetInvoicesTcpRequest = GetInvoicesQueryDto;

export type SendInvoiceTcpReq = {
  invoiceId: string;
  userId: string;
};

export type InvoicePaidTcpRequest = {
  invoiceId: string;
  amountCents: number;
  currency: string;
};

export type CreateInvoiceDisputeTcpRequest = {
  lookupToken: string;
  data: CreateInvoiceDisputeRequestDto;
};

export type ResolveInvoiceDisputeTcpRequest = {
  id: string;
  data: ResolveInvoiceDisputeRequestDto;
};

export type CreateInvoiceFeedbackTcpRequest = {
  lookupToken: string;
  data: CreateInvoiceFeedbackRequestDto;
};

export type GetInvoiceFeedbacksTcpRequest = GetInvoiceFeedbacksQueryDto;
