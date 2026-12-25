import { Product } from '@common/entities/product.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, Not, Repository } from 'typeorm';

@Injectable()
export class ProductRepository {
  constructor(@InjectRepository(Product) private readonly repo: Repository<Product>) {}

  async create(data: Partial<Product>): Promise<Product> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findAll(): Promise<Product[]> {
    return this.repo.find();
  }

  async findById(id: number): Promise<Product | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findByIds(ids: number[]): Promise<Product[]> {
    if (!ids.length) {
      return [];
    }

    return this.repo.findBy({ id: In(ids) });
  }

  async update(id: number, data: Partial<Product>): Promise<Product | null> {
    await this.repo.update(id, data);
    return this.findById(id);
  }

  async remove(id: number): Promise<void> {
    await this.repo.delete(id);
  }

  async exists(sku: string, name: string): Promise<boolean> {
    const result = await this.repo.findOne({
      where: [{ sku }, { name }],
    });
    return !!result;
  }

  async existsExcludingId(id: number, sku?: string, name?: string): Promise<boolean> {
    const where: FindOptionsWhere<Product>[] = [];
    if (sku) {
      where.push({ id: Not(id), sku });
    }
    if (name) {
      where.push({ id: Not(id), name });
    }
    if (!where.length) {
      return false;
    }

    const result = await this.repo.findOne({ where });
    return !!result;
  }
}
