import { describe, expect, it, vi } from 'vitest';
import { DevStorageController } from '../../src/modules/storage/dev-storage.controller';
import { StorageService } from '../../src/modules/storage/storage.service';

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function createStorageService() {
  return new StorageService({
    get: (key: string) => {
      if (key === 'DEV_STORAGE_TOKEN_SECRET') return 'dev-storage-secret-test';
      return undefined;
    },
  } as any);
}

function createMockResponse() {
  const headers = new Map<string, string>();
  let sentBody: unknown;
  const res = {
    setHeader: vi.fn((name: string, value: string) => {
      headers.set(name.toLowerCase(), value);
    }),
    send: vi.fn((body: unknown) => {
      sentBody = body;
      return res;
    }),
  };
  return {
    res: res as any,
    headers,
    getSentBody: () => sentBody,
  };
}

describe('DevStorageController', () => {
  it('serves images inline with detected Content-Type when filename is omitted (including extensionless keys)', async () => {
    const storage = createStorageService();
    const key = 'pending-sources/abc123token';
    vi.spyOn(storage, 'getObjectBuffer').mockResolvedValue(PNG_BYTES);

    const signedUrl = new URL(await storage.presignDownload(key, 3600));
    const expires = signedUrl.searchParams.get('expires')!;
    const sig = signedUrl.searchParams.get('sig')!;

    const controller = new DevStorageController(storage);
    const { res, headers, getSentBody } = createMockResponse();

    await controller.getDevStorageFile(
      encodeURIComponent(key),
      expires,
      sig,
      '',
      res,
    );

    expect(headers.get('content-type')).toBe('image/png');
    expect(headers.get('content-disposition')).toBe('inline');
    expect(getSentBody()).toEqual(PNG_BYTES);
  });

  it('sets attachment Content-Disposition when filename query param is provided', async () => {
    const storage = createStorageService();
    const key = 'sources/nb-1/photo.png';
    vi.spyOn(storage, 'getObjectBuffer').mockResolvedValue(PNG_BYTES);

    const signedUrl = new URL(
      await storage.presignDownload(key, 300, 'photo.png'),
    );
    const expires = signedUrl.searchParams.get('expires')!;
    const sig = signedUrl.searchParams.get('sig')!;
    const filename = signedUrl.searchParams.get('filename')!;

    const controller = new DevStorageController(storage);
    const { res, headers } = createMockResponse();

    await controller.getDevStorageFile(
      encodeURIComponent(key),
      expires,
      sig,
      filename,
      res,
    );

    expect(headers.get('content-type')).toBe('image/png');
    expect(headers.get('content-disposition')).toBe(
      'attachment; filename="photo.png"',
    );
  });
});
