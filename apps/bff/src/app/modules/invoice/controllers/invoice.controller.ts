import { Body, Controller, Delete, Get, Inject, Logger, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateInvoiceRequestDto,
  GetInvoiceFeedbacksQueryDto,
  GetInvoicesQueryDto,
  InvoiceFeedbackListResponseDto,
  InvoiceListResponseDto,
  InvoiceResponseDto,
  InvoiceSummaryResponseDto,
  ResolveInvoiceDisputeRequestDto,
  UpdateInvoiceRequestDto,
} from '@common/interfaces/gateway/invoice';
import { ResponseDto } from '@common/interfaces/gateway/response.interface';
import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import {
  CreateInvoiceTcpRequest,
  GetInvoiceFeedbacksTcpRequest,
  GetInvoicesTcpRequest,
  InvoiceFeedbackListTcpResponse,
  InvoiceListTcpResponse,
  InvoiceSummaryTcpResponse,
  InvoiceTcpResponse,
  ResolveInvoiceDisputeTcpRequest,
  SendInvoiceTcpReq,
  UpdateInvoiceTcpRequest,
} from '@common/interfaces/tcp/invoice';
import { map } from 'rxjs';
import { Authorization } from '@common/decorators/authorizer.decorator';
import { UserData } from '@common/decorators/userData.decorator';
import { AuthorizedMetadata } from '@common/interfaces/tcp/authorizer';
import { Permissions } from '@common/decorators/permission.decorator';
import { PERMISSION } from '@common/constants/enum/role.enum';

@ApiTags('Invoice')
@ApiBearerAuth()
@Controller('invoice')
export class InvoiceController {
  constructor(@Inject(TCP_SERVICES.INVOICE_SERVICE) private readonly invoiceClient: TcpClient) {}

  @Post()
  @ApiOkResponse({ type: ResponseDto<InvoiceResponseDto> })
  @ApiOperation({ summary: 'Create a new invoice' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_CREATE])
  create(@Body() body: CreateInvoiceRequestDto, @UserData() userData: AuthorizedMetadata) {
    Logger.debug('User data', userData);

    return this.invoiceClient
      .send<InvoiceTcpResponse, CreateInvoiceTcpRequest>(TCP_REQUEST_MESSAGE.INVOICE.CREATE, body)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get()
  @ApiOkResponse({ type: ResponseDto<InvoiceListResponseDto> })
  @ApiOperation({ summary: 'Get invoices with pagination and filters' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_GET_ALL])
  getAll(@Query() query: GetInvoicesQueryDto) {
    return this.invoiceClient
      .send<InvoiceListTcpResponse, GetInvoicesTcpRequest>(TCP_REQUEST_MESSAGE.INVOICE.GET_ALL, query)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get('summary')
  @ApiOkResponse({ type: ResponseDto<InvoiceSummaryResponseDto> })
  @ApiOperation({ summary: 'Get invoice dashboard summary statistics' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_GET_ALL])
  getSummary() {
    return this.invoiceClient
      .send<InvoiceSummaryTcpResponse>(TCP_REQUEST_MESSAGE.INVOICE.GET_SUMMARY)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get('feedbacks')
  @ApiOkResponse({ type: ResponseDto<InvoiceFeedbackListResponseDto> })
  @ApiOperation({ summary: 'Get paginated customer feedbacks and average rating' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_GET_ALL])
  getFeedbacks(@Query() query: GetInvoiceFeedbacksQueryDto) {
    return this.invoiceClient
      .send<InvoiceFeedbackListTcpResponse, GetInvoiceFeedbacksTcpRequest>(
        TCP_REQUEST_MESSAGE.INVOICE.GET_FEEDBACKS,
        query,
      )
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get(':id')
  @ApiOkResponse({ type: ResponseDto<InvoiceResponseDto> })
  @ApiOperation({ summary: 'Get invoice detail by id' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_GET_BY_ID])
  getById(@Param('id') id: string) {
    return this.invoiceClient
      .send<InvoiceTcpResponse, string>(TCP_REQUEST_MESSAGE.INVOICE.GET_BY_ID, id)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Patch(':id/dispute/resolve')
  @ApiOkResponse({ type: ResponseDto<InvoiceResponseDto> })
  @ApiOperation({ summary: 'Resolve or reject an invoice dispute' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_UPDATE])
  resolveDispute(@Param('id') id: string, @Body() body: ResolveInvoiceDisputeRequestDto) {
    return this.invoiceClient
      .send<InvoiceTcpResponse, ResolveInvoiceDisputeTcpRequest>(TCP_REQUEST_MESSAGE.INVOICE.RESOLVE_DISPUTE, {
        id,
        data: body,
      })
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Patch(':id')
  @ApiOkResponse({ type: ResponseDto<InvoiceResponseDto> })
  @ApiOperation({ summary: 'Update a draft invoice by id' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_UPDATE])
  updateById(@Param('id') id: string, @Body() body: UpdateInvoiceRequestDto) {
    return this.invoiceClient
      .send<InvoiceTcpResponse, UpdateInvoiceTcpRequest>(TCP_REQUEST_MESSAGE.INVOICE.UPDATE_BY_ID, {
        id,
        data: body,
      })
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Delete(':id')
  @ApiOkResponse({ type: ResponseDto<string> })
  @ApiOperation({ summary: 'Delete a draft invoice by id' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_DELETE])
  deleteById(@Param('id') id: string) {
    return this.invoiceClient
      .send<string, string>(TCP_REQUEST_MESSAGE.INVOICE.DELETE_BY_ID, id)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Post(':id/cancel')
  @ApiOkResponse({ type: ResponseDto<InvoiceResponseDto> })
  @ApiOperation({ summary: 'Cancel an unpaid invoice by id' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_UPDATE])
  cancel(@Param('id') id: string) {
    return this.invoiceClient
      .send<InvoiceTcpResponse, string>(TCP_REQUEST_MESSAGE.INVOICE.CANCEL_BY_ID, id)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Post(':id/send')
  @ApiOkResponse({ type: ResponseDto<string> })
  @ApiOperation({
    summary: 'Send invoice by id',
  })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.INVOICE_SEND])
  send(@Param('id') id: string, @UserData() userData: AuthorizedMetadata) {
    return this.invoiceClient
      .send<string, SendInvoiceTcpReq>(TCP_REQUEST_MESSAGE.INVOICE.SEND, { invoiceId: id, userId: userData.userId })
      .pipe(map((data) => new ResponseDto(data)));
  }
}
