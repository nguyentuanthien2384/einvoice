import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { ResponseDto } from '@common/interfaces/gateway/response.interface';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import { Body, Controller, Delete, Get, Inject, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateProductRequestDto,
  ProductResponseDto,
  UpdateProductRequestDto,
} from '@common/interfaces/gateway/product';
import { CreateProductTcpRequest, ProductTcpResponse, UpdateProductTcpRequest } from '@common/interfaces/tcp/product';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { Authorization } from '@common/decorators/authorizer.decorator';
import { Permissions } from '@common/decorators/permission.decorator';
import { PERMISSION } from '@common/constants/enum/role.enum';
import { map } from 'rxjs';

@ApiTags('Product')
@ApiBearerAuth()
@Controller('product')
export class ProductController {
  constructor(@Inject(TCP_SERVICES.PRODUCT_SERVICE) private readonly productClient: TcpClient) {}

  @Post()
  @ApiOkResponse({ type: ResponseDto<ProductResponseDto> })
  @ApiOperation({ summary: 'Create a new product' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.PRODUCT_CREATE])
  create(@Body() body: CreateProductRequestDto) {
    return this.productClient
      .send<ProductTcpResponse, CreateProductTcpRequest>(TCP_REQUEST_MESSAGE.PRODUCT.CREATE, body)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get()
  @ApiOkResponse({ type: ResponseDto<ProductResponseDto[]> })
  @ApiOperation({ summary: 'Get list products' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.PRODUCT_GET_ALL])
  getList() {
    return this.productClient
      .send<ProductTcpResponse[]>(TCP_REQUEST_MESSAGE.PRODUCT.GET_LIST)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get(':id')
  @ApiOkResponse({ type: ResponseDto<ProductResponseDto> })
  @ApiOperation({ summary: 'Get product by id' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.PRODUCT_GET_BY_ID])
  getById(@Param('id', ParseIntPipe) id: number) {
    return this.productClient
      .send<ProductTcpResponse, number>(TCP_REQUEST_MESSAGE.PRODUCT.GET_BY_ID, id)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Patch(':id')
  @ApiOkResponse({ type: ResponseDto<ProductResponseDto> })
  @ApiOperation({ summary: 'Update product by id' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.PRODUCT_UPDATE])
  update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateProductRequestDto) {
    return this.productClient
      .send<ProductTcpResponse, UpdateProductTcpRequest>(TCP_REQUEST_MESSAGE.PRODUCT.UPDATE_BY_ID, {
        id,
        data: body,
      })
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Delete(':id')
  @ApiOkResponse({ type: ResponseDto<string> })
  @ApiOperation({ summary: 'Delete product by id' })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.PRODUCT_DELETE])
  delete(@Param('id', ParseIntPipe) id: number) {
    return this.productClient
      .send<string, number>(TCP_REQUEST_MESSAGE.PRODUCT.DELETE_BY_ID, id)
      .pipe(map((data) => new ResponseDto(data)));
  }
}
