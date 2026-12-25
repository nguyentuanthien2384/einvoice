import { CreateInvoiceRequestDto, GetInvoicesQueryDto, UpdateInvoiceRequestDto } from '../../gateway/invoice';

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
