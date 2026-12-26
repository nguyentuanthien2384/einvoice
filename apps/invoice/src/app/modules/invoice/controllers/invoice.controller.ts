import { Controller, UseInterceptors } from '@nestjs/common';
import { InvoiceService } from '../services/invoice.service';
import { MessagePattern } from '@nestjs/microservices';
import { TcpLoggingInterceptor } from '@common/interceptors/tcpLogging.interceptor';
import { TcpServerTracingInterceptor } from '@common/interceptors/tracing-server.interceptor';
import { Response } from '@common/interfaces/tcp/common/response.interface';
import { RequestParams } from '@common/decorators/request-param.decorator';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import {
  CreateInvoiceDisputeTcpRequest,
  CreateInvoiceFeedbackTcpRequest,
  CreateInvoiceTcpRequest,
  GetInvoiceFeedbacksTcpRequest,
  GetInvoicesTcpRequest,
  InvoiceFeedbackListTcpResponse,
  InvoiceListTcpResponse,
  InvoicePaidTcpRequest,
  InvoiceSummaryTcpResponse,
  InvoiceTcpResponse,
  PublicInvoiceTcpResponse,
  PublicPaymentLinkTcpResponse,
  ResolveInvoiceDisputeTcpRequest,
  SendInvoiceTcpReq,
  UpdateInvoiceTcpRequest,
} from '@common/interfaces/tcp/invoice';
import { HTTP_MESSAGE } from '@common/constants/enum/http-message.enum';

@Controller()
@UseInterceptors(TcpServerTracingInterceptor, TcpLoggingInterceptor)
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.CREATE)
  async create(@RequestParams() params: CreateInvoiceTcpRequest): Promise<Response<InvoiceTcpResponse>> {
    const result = await this.invoiceService.create(params);

    return Response.success<InvoiceTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.GET_ALL)
  async getAll(@RequestParams() query: GetInvoicesTcpRequest): Promise<Response<InvoiceListTcpResponse>> {
    const result = await this.invoiceService.getAll(query);

    return Response.success<InvoiceListTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.GET_FEEDBACKS)
  async getFeedbacks(
    @RequestParams() query: GetInvoiceFeedbacksTcpRequest,
  ): Promise<Response<InvoiceFeedbackListTcpResponse>> {
    const result = await this.invoiceService.getFeedbacks(query);

    return Response.success<InvoiceFeedbackListTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.GET_SUMMARY)
  async getSummary(): Promise<Response<InvoiceSummaryTcpResponse>> {
    const result = await this.invoiceService.getSummary();

    return Response.success<InvoiceSummaryTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.GET_BY_LOOKUP_TOKEN)
  async getByLookupToken(@RequestParams() lookupToken: string): Promise<Response<PublicInvoiceTcpResponse>> {
    const result = await this.invoiceService.getByLookupToken(lookupToken);

    return Response.success<PublicInvoiceTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.CREATE_PUBLIC_PAYMENT_LINK)
  async createPublicPaymentLink(@RequestParams() lookupToken: string): Promise<Response<PublicPaymentLinkTcpResponse>> {
    const result = await this.invoiceService.createPublicPaymentLink(lookupToken);

    return Response.success<PublicPaymentLinkTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.CREATE_DISPUTE)
  async createDispute(
    @RequestParams() params: CreateInvoiceDisputeTcpRequest,
  ): Promise<Response<PublicInvoiceTcpResponse>> {
    const result = await this.invoiceService.createDispute(params.lookupToken, params.data);

    return Response.success<PublicInvoiceTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.RESOLVE_DISPUTE)
  async resolveDispute(
    @RequestParams() params: ResolveInvoiceDisputeTcpRequest,
  ): Promise<Response<InvoiceTcpResponse>> {
    const result = await this.invoiceService.resolveDispute(params.id, params.data);

    return Response.success<InvoiceTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.CREATE_FEEDBACK)
  async createFeedback(
    @RequestParams() params: CreateInvoiceFeedbackTcpRequest,
  ): Promise<Response<PublicInvoiceTcpResponse>> {
    const result = await this.invoiceService.createFeedback(params.lookupToken, params.data);

    return Response.success<PublicInvoiceTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.UPDATE_BY_ID)
  async updateById(@RequestParams() params: UpdateInvoiceTcpRequest): Promise<Response<InvoiceTcpResponse>> {
    const result = await this.invoiceService.updateById(params.id, params.data);

    return Response.success<InvoiceTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.DELETE_BY_ID)
  async deleteById(@RequestParams() invoiceId: string): Promise<Response<string>> {
    await this.invoiceService.deleteById(invoiceId);

    return Response.success<string>(HTTP_MESSAGE.DELETED);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.CANCEL_BY_ID)
  async cancelById(@RequestParams() invoiceId: string): Promise<Response<InvoiceTcpResponse>> {
    const result = await this.invoiceService.cancelById(invoiceId);

    return Response.success<InvoiceTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.SEND)
  async sendById(@RequestParams() params: SendInvoiceTcpReq): Promise<Response<string>> {
    await this.invoiceService.sendById(params);
    return Response.success<string>(HTTP_MESSAGE.OK);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.UPDATE_INVOICE_PAID)
  async updateInvoicePaid(@RequestParams() payment: InvoicePaidTcpRequest): Promise<Response<string>> {
    await this.invoiceService.updateInvoicePaid(payment);
    return Response.success<string>(HTTP_MESSAGE.UPDATED);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.INVOICE.GET_BY_ID)
  async getInvoiceById(@RequestParams() invoiceId: string) {
    const invoice = await this.invoiceService.getById(invoiceId);
    return Response.success<InvoiceTcpResponse>(invoice);
  }
}
