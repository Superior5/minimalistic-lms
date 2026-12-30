import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import type { Request } from 'express';
import { PayloadTooLargeException } from '@nestjs/common';
import { byteRange, FileStore } from './file-store';
import { fileFormat } from './file-types';

describe('private material storage', () => {
  let root: string;
  let store: FileStore;
  const original = process.env;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'hikma-store-'));
    process.env = {
      ...original,
      LMS_FILE_ROOT: root,
      LMS_UPLOAD_SOURCE_MIB: '1',
    };
    store = new FileStore();
  });
  afterEach(async () => {
    process.env = original;
    await rm(root, { recursive: true, force: true });
  });
  function request(chunks: Buffer[]) {
    return Object.assign(Readable.from(chunks), {
      headers: {},
      complete: true,
      is: () => true,
    }) as unknown as Request;
  }
  it('streams chunks in order and accepts a signature split between chunks', async () => {
    const chunks = [
      Buffer.from('%PD'),
      Buffer.from('F-1.7'),
      Buffer.alloc(100000, 1),
      Buffer.alloc(100000, 2),
    ];
    const file = await store.receive(request(chunks), 'lesson.pdf', (info) =>
      Promise.resolve(info),
    );
    expect(await readFile(join(root, file.id))).toEqual(Buffer.concat(chunks));
  });
  it('enforces the actual byte count without Content-Length and removes partial files', async () => {
    await expect(
      store.receive(
        request([Buffer.alloc(1048576, 65), Buffer.from('x')]),
        'large.go',
        () => Promise.resolve(),
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(await readdir(root)).toEqual([]);
  });
  it('removes bytes after failed metadata insertion', async () => {
    await expect(
      store.receive(request([Buffer.from('data')]), 'lesson.js', () =>
        Promise.reject(new Error('rollback')),
      ),
    ).rejects.toThrow('rollback');
    expect(await readdir(root)).toEqual([]);
  });
});

describe('media delivery', () => {
  it('supports suffixes, open ends and bounded reads', () => {
    expect(byteRange('bytes=-4', 10)).toEqual({ start: 6, end: 9 });
    expect(byteRange('bytes=4-', 10)).toEqual({ start: 4, end: 9 });
    expect(byteRange('bytes=4-15', 10)).toEqual({ start: 4, end: 9 });
    for (const range of [
      'bytes=-0',
      'bytes=10-',
      'bytes=1-0',
      'bytes=-',
      'bytes=0-1,4-5',
    ])
      expect(byteRange(range, 10)).toBeNull();
  });
  it('checks supported media headers and keeps code download-only', () => {
    expect(fileFormat('example.MP4').check(Buffer.from('1234ftyp'))).toBe(true);
    expect(fileFormat('a.png').check(Buffer.from('<html>'))).toBe(false);
    expect(fileFormat('a.mp3').check(Buffer.from('ID3'))).toBe(true);
    expect(fileFormat('index.html').mediaType).toBe('application/octet-stream');
  });
});
