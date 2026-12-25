import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { map } from 'rxjs';
import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { Authorization } from '@common/decorators/authorizer.decorator';
import {
  CreateInvoiceDisputeRequestDto,
  CreateInvoiceFeedbackRequestDto,
  PublicInvoiceResponseDto,
  PublicPaymentLinkResponseDto,
} from '@common/interfaces/gateway/invoice';
import { ResponseDto } from '@common/interfaces/gateway/response.interface';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import {
  CreateInvoiceDisputeTcpRequest,
  CreateInvoiceFeedbackTcpRequest,
  PublicInvoiceTcpResponse,
  PublicPaymentLinkTcpResponse,
} from '@common/interfaces/tcp/invoice';

@ApiTags('Public Invoice')
@Controller('public/invoice')
export class PublicInvoiceController {
  constructor(@Inject(TCP_SERVICES.INVOICE_SERVICE) private readonly invoiceClient: TcpClient) {}

  @Get(':lookupToken')
  @ApiOkResponse({ type: ResponseDto<PublicInvoiceResponseDto> })
  @ApiOperation({ summary: 'Look up an issued invoice publicly by lookup token' })
  @Authorization({ secured: false })
  getByLookupToken(@Param('lookupToken') lookupToken: string) {
    return this.invoiceClient
      .send<PublicInvoiceTcpResponse, string>(TCP_REQUEST_MESSAGE.INVOICE.GET_BY_LOOKUP_TOKEN, lookupToken)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Post(':lookupToken/pay')
  @ApiOkResponse({ type: ResponseDto<PublicPaymentLinkResponseDto> })
  @ApiOperation({ summary: 'Generate or refresh a Stripe payment link for an unpaid invoice' })
  @Authorization({ secured: false })
  createPaymentLink(@Param('lookupToken') lookupToken: string) {
    return this.invoiceClient
      .send<PublicPaymentLinkTcpResponse, string>(TCP_REQUEST_MESSAGE.INVOICE.CREATE_PUBLIC_PAYMENT_LINK, lookupToken)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Post(':lookupToken/dispute')
  @ApiOkResponse({ type: ResponseDto<PublicInvoiceResponseDto> })
  @ApiOperation({ summary: 'Report an invoice error or dispute without logging in' })
  @Authorization({ secured: false })
  createDispute(@Param('lookupToken') lookupToken: string, @Body() body: CreateInvoiceDisputeRequestDto) {
    return this.invoiceClient
      .send<PublicInvoiceTcpResponse, CreateInvoiceDisputeTcpRequest>(TCP_REQUEST_MESSAGE.INVOICE.CREATE_DISPUTE, {
        lookupToken,
        data: body,
      })
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Post(':lookupToken/feedback')
  @ApiOkResponse({ type: ResponseDto<PublicInvoiceResponseDto> })
  @ApiOperation({ summary: 'Submit a 1-5 star rating and comment for an invoice' })
  @Authorization({ secured: false })
  createFeedback(@Param('lookupToken') lookupToken: string, @Body() body: CreateInvoiceFeedbackRequestDto) {
    return this.invoiceClient
      .send<PublicInvoiceTcpResponse, CreateInvoiceFeedbackTcpRequest>(TCP_REQUEST_MESSAGE.INVOICE.CREATE_FEEDBACK, {
        lookupToken,
        data: body,
      })
      .pipe(map((data) => new ResponseDto(data)));
  }
}
