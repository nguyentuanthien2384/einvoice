import { IsNumber, IsOptional, IsString } from 'class-validator';

export class AppConfiguration {
  @IsNumber()
  PORT: number;

  @IsString()
  @IsOptional()
  PUBLIC_INVOICE_BASE_URL: string;

  constructor() {
    this.PORT = process.env['PORT'] ? Number(process.env['PORT']) : 3300;
    this.PUBLIC_INVOICE_BASE_URL = (process.env['PUBLIC_INVOICE_BASE_URL'] || 'http://localhost:4200/lookup').replace(
      /\/+$/,
      '',
    );
  }
}
