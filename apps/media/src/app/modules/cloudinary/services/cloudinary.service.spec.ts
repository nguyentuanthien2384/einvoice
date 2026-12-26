import { BadGatewayException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { PassThrough } from 'node:stream';
import { CloudinaryService } from './cloudinary.service';

jest.mock('cloudinary', () => ({
  v2: { config: jest.fn(), uploader: { upload_stream: jest.fn() } },
}));

describe('CloudinaryService', () => {
  const service = new CloudinaryService(new ConfigService());
  const upload = cloudinary.uploader.upload_stream as jest.Mock;

  afterEach(() => jest.restoreAllMocks());

  function respondWith(error: unknown, result?: unknown) {
    upload.mockImplementationOnce((_options, callback) => {
      const stream = new PassThrough();
      stream.once('finish', () => callback(error, result));
      return stream;
    });
  }

  it('returns only the secure URL and keeps the provider response out of logs', async () => {
    const log = jest.spyOn(Logger, 'log').mockImplementation(() => undefined);
    const secure_url = 'https://example.com/test.pdf';
    respondWith(null, { secure_url, api_key: 'test-key', signature: 'test-signature' });

    await expect(service.uploadFile(Buffer.from('pdf'), 'invoice-test')).resolves.toBe(secure_url);
    expect(log).not.toHaveBeenCalled();
  });

  it('rejects a provider error without exposing the response', async () => {
    const log = jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
    respondWith(new Error('private provider details'));
    await expect(service.uploadFile(Buffer.from('pdf'), 'invoice-test')).rejects.toThrow('Cloudinary upload failed');
    expect(log).not.toHaveBeenCalled();
  });

  it('rejects incomplete responses without a secure URL', async () => {
    respondWith(null, {});
    await expect(service.uploadFile(Buffer.from('pdf'), 'invoice-test')).rejects.toThrow(BadGatewayException);
  });

  it('handles upload stream failures', async () => {
    upload.mockImplementationOnce(() => {
      const stream = new PassThrough();
      stream.once('pipe', () => stream.destroy(new Error('stream failed')));
      return stream;
    });
    await expect(service.uploadFile(Buffer.from('pdf'), 'invoice-test')).rejects.toThrow(BadGatewayException);
  });
});
