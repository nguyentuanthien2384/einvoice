import { ProductService } from './product.service';
import { ProductRepository } from '../repositories/product.repository';
import { Test, TestingModule } from '@nestjs/testing';
import { CreateProductTcpRequest } from '@common/interfaces/tcp/product';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('ProductService', () => {
  let service: ProductService;
  let repository: ProductRepository;

  const mockProductRepository = {
    exists: jest.fn(),
    existsExcludingId: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    findByIds: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductService,
        {
          provide: ProductRepository,
          useValue: mockProductRepository,
        },
      ],
    }).compile();

    service = module.get<ProductService>(ProductService);
    repository = module.get<ProductRepository>(ProductRepository);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto: CreateProductTcpRequest = {
      sku: 'SKU-001',
      name: 'Test Product',
      description: 'Test Description',
      price: 100,
      unit: 'pcs',
      vatRate: 10,
    };

    it('should create a product successfully when it does not exist', async () => {
      mockProductRepository.exists.mockResolvedValue(false);
      mockProductRepository.create.mockResolvedValue({
        id: 1,
        ...createDto,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.create(createDto);

      expect(repository.exists).toHaveBeenCalledWith(createDto.sku, createDto.name);
      expect(repository.create).toHaveBeenCalledWith(createDto);
      expect(result).toEqual({
        id: 1,
        ...createDto,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });

    it('should throw BadRequestException when product already exists', async () => {
      mockProductRepository.exists.mockResolvedValue(true);

      await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
      expect(repository.exists).toHaveBeenCalledWith(createDto.sku, createDto.name);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('getList', () => {
    it('should return an array of products', async () => {
      const mockProducts = [
        {
          id: 1,
          sku: 'SKU-1',
          name: 'P1',
          price: 100,
          unit: 'pcs',
          vatRate: 10,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 2,
          sku: 'SKU-2',
          name: 'P2',
          price: 200,
          unit: 'box',
          vatRate: 8,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      mockProductRepository.findAll.mockResolvedValue(mockProducts);

      const result = await service.getList();

      expect(repository.findAll).toHaveBeenCalled();
      expect(result).toEqual(mockProducts);
    });
  });

  describe('getById', () => {
    it('should return a product when found', async () => {
      const mockProduct = { id: 1, sku: 'SKU-1', name: 'P1', price: 100, unit: 'pcs', vatRate: 10 };
      mockProductRepository.findById.mockResolvedValue(mockProduct);

      const result = await service.getById(1);

      expect(repository.findById).toHaveBeenCalledWith(1);
      expect(result).toEqual(mockProduct);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockProductRepository.findById.mockResolvedValue(null);

      await expect(service.getById(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('getByIds', () => {
    it('should return products matching the given ids', async () => {
      const mockProducts = [
        { id: 1, sku: 'SKU-1' },
        { id: 2, sku: 'SKU-2' },
      ];
      mockProductRepository.findByIds.mockResolvedValue(mockProducts);

      const result = await service.getByIds([1, 2]);

      expect(repository.findByIds).toHaveBeenCalledWith([1, 2]);
      expect(result).toEqual(mockProducts);
    });
  });

  describe('update', () => {
    const existing = { id: 1, sku: 'SKU-1', name: 'P1', price: 100, unit: 'pcs', vatRate: 10 };

    it('should update product when valid', async () => {
      const updated = { ...existing, price: 150 };
      mockProductRepository.findById.mockResolvedValue(existing);
      mockProductRepository.existsExcludingId.mockResolvedValue(false);
      mockProductRepository.update.mockResolvedValue(updated);

      const result = await service.update(1, { price: 150 });

      expect(repository.existsExcludingId).toHaveBeenCalledWith(1, undefined, undefined);
      expect(repository.update).toHaveBeenCalledWith(1, { price: 150 });
      expect(result).toEqual(updated);
    });

    it('should throw NotFoundException when updating missing product', async () => {
      mockProductRepository.findById.mockResolvedValue(null);

      await expect(service.update(999, { price: 150 })).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when sku or name conflicts with another product', async () => {
      mockProductRepository.findById.mockResolvedValue(existing);
      mockProductRepository.existsExcludingId.mockResolvedValue(true);

      await expect(service.update(1, { sku: 'SKU-2' })).rejects.toThrow(BadRequestException);
      expect(repository.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should delete product when found', async () => {
      mockProductRepository.findById.mockResolvedValue({ id: 1 });
      mockProductRepository.remove.mockResolvedValue(undefined);

      await service.delete(1);

      expect(repository.remove).toHaveBeenCalledWith(1);
    });

    it('should throw NotFoundException when deleting missing product', async () => {
      mockProductRepository.findById.mockResolvedValue(null);

      await expect(service.delete(999)).rejects.toThrow(NotFoundException);
      expect(repository.remove).not.toHaveBeenCalled();
    });
  });
});
