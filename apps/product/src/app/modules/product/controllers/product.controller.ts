import { Controller, UseInterceptors } from '@nestjs/common';
import { TcpLoggingInterceptor } from '@common/interceptors/tcpLogging.interceptor';
import { ProductService } from '../services/product.service';
import { MessagePattern } from '@nestjs/microservices';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { CreateProductTcpRequest, ProductTcpResponse, UpdateProductTcpRequest } from '@common/interfaces/tcp/product';
import { Response } from '@common/interfaces/tcp/common/response.interface';
import { RequestParams } from '@common/decorators/request-param.decorator';
import { HTTP_MESSAGE } from '@common/constants/enum/http-message.enum';

@Controller()
@UseInterceptors(TcpLoggingInterceptor)
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @MessagePattern(TCP_REQUEST_MESSAGE.PRODUCT.CREATE)
  async create(@RequestParams() body: CreateProductTcpRequest): Promise<Response<ProductTcpResponse>> {
    const result = await this.productService.create(body);
    return Response.success<ProductTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.PRODUCT.GET_LIST)
  async getList(): Promise<Response<ProductTcpResponse[]>> {
    const result = await this.productService.getList();
    return Response.success<ProductTcpResponse[]>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.PRODUCT.GET_BY_ID)
  async getById(@RequestParams() id: number): Promise<Response<ProductTcpResponse>> {
    const result = await this.productService.getById(Number(id));
    return Response.success<ProductTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.PRODUCT.GET_BY_IDS)
  async getByIds(@RequestParams() ids: number[]): Promise<Response<ProductTcpResponse[]>> {
    const result = await this.productService.getByIds(ids.map((id) => Number(id)));
    return Response.success<ProductTcpResponse[]>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.PRODUCT.UPDATE_BY_ID)
  async update(@RequestParams() params: UpdateProductTcpRequest): Promise<Response<ProductTcpResponse>> {
    const result = await this.productService.update(Number(params.id), params.data);
    return Response.success<ProductTcpResponse>(result);
  }

  @MessagePattern(TCP_REQUEST_MESSAGE.PRODUCT.DELETE_BY_ID)
  async delete(@RequestParams() id: number): Promise<Response<string>> {
    await this.productService.delete(Number(id));
    return Response.success<string>(HTTP_MESSAGE.DELETED);
  }
}
