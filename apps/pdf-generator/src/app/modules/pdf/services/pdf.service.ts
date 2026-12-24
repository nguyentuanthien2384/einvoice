import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import path from 'path';
import fs from 'fs';
import ejs from 'ejs';
import puppeteer from 'puppeteer';

@Injectable()
export class PdfService {
  private readonly logger = new Logger(PdfService.name);

  renderEjsTemplate(templatePath: string, data: any): Promise<string> {
    const fullPath = path.resolve(templatePath);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException(`Template not found: ${fullPath}`);
    }

    return ejs.renderFile(fullPath, data);
  }

  private resolveExecutablePath(): string | undefined {
    if (process.env['PUPPETEER_EXECUTABLE_PATH'] && fs.existsSync(process.env['PUPPETEER_EXECUTABLE_PATH'])) {
      return process.env['PUPPETEER_EXECUTABLE_PATH'];
    }

    try {
      const bundledPath = puppeteer.executablePath();
      if (bundledPath && fs.existsSync(bundledPath)) {
        return bundledPath;
      }
    } catch {
      // Fall back to system browsers below
    }

    const candidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
    ];

    return candidates.find((candidate) => fs.existsSync(candidate));
  }

  async generatePdfFromHtml(html: string): Promise<Uint8Array<ArrayBufferLike>> {
    const executablePath = this.resolveExecutablePath();
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      ...(executablePath ? { executablePath } : {}),
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
    });

    await browser.close();
    return pdfBuffer;
  }

  async generatePdfFromEjs(templatePath: string, data: any) {
    const html = await this.renderEjsTemplate(templatePath, data);

    return this.generatePdfFromHtml(html);
  }
}
