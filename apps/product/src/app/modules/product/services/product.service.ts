import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ProductRepository } from '../repositories/product.repository';
import { CreateProductTcpRequest } from '@common/interfaces/tcp/product';
import { UpdateProductRequestDto } from '@common/interfaces/gateway/product';
import { ERROR_CODE } from '@common/constants/enum/error-code.enum';

@Injectable()
export class ProductService {
  constructor(private readonly productRepository: ProductRepository) {}

  async create(data: CreateProductTcpRequest) {
    const { sku, name } = data;

    const exists = await this.productRepository.exists(sku, name);
    if (exists) {
      throw new BadRequestException(ERROR_CODE.PRODUCT_ALREADY_EXISTS);
    }

    return this.productRepository.create(data);
  }

  getList() {
    return this.productRepository.findAll();
  }

  async getById(id: number) {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new NotFoundException(ERROR_CODE.PRODUCT_NOT_FOUND);
    }

    return product;
  }

  getByIds(ids: number[]) {
    return this.productRepository.findByIds(ids);
  }

  async update(id: number, data: UpdateProductRequestDto) {
    await this.getById(id);

    const exists = await this.productRepository.existsExcludingId(id, data.sku, data.name);
    if (exists) {
      throw new BadRequestException(ERROR_CODE.PRODUCT_ALREADY_EXISTS);
    }

    return this.productRepository.update(id, data);
  }

  async delete(id: number) {
    await this.getById(id);
    await this.productRepository.remove(id);
  }
}
