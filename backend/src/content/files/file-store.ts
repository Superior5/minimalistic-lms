import {
  Injectable,
  PayloadTooLargeException,
  StreamableFile,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, open, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Request, Response } from 'express';
import { fail } from '../../common/domain';
import { categories, fileFormat, uploadLimit } from './file-types';
import type { FileVersion } from './files.entity';
import type { FileView } from './files.dto';

export function byteRange(range: string | undefined, size: number) {
  if (!range) return { start: 0, end: size - 1 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end =
    match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end && start < size ? { start, end } : null;
}

@Injectable()
export class FileStore {
  private readonly root = resolve(
    process.env.LMS_FILE_ROOT || 'storage/materials',
  );
  constructor() {
    for (const category of categories) uploadLimit(category);
  }

  async receive<T>(
    req: Request,
    name: string,
    commit: (
      info: Pick<
        FileVersion,
        'id' | 'name' | 'bytes' | 'category' | 'mediaType'
      >,
    ) => Promise<T>,
  ) {
    if (!req.is('application/octet-stream') || req.headers['content-encoding'])
      throw new UnsupportedMediaTypeException();
    const { category, mediaType, check } = fileFormat(name);
    const limit = uploadLimit(category);
    if (Number(req.headers['content-length']) > limit)
      throw new PayloadTooLargeException();
    const id = randomUUID();
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const path = join(this.root, id);
    const file = await open(path, 'wx', 0o600);
    try {
      let bytes = 0;
      const head = Buffer.alloc(64);
      try {
        for await (const data of req.iterator({ destroyOnReturn: false })) {
          const chunk = data as Buffer;
          if (bytes + chunk.length > limit)
            throw new PayloadTooLargeException();
          if (bytes < head.length) chunk.copy(head, bytes);
          await file.writeFile(chunk);
          bytes += chunk.length;
        }
        if (!bytes || !req.complete || !check(head.subarray(0, bytes)))
          fail(400, 'INVALID_FILE_CONTENT');
        await file.sync();
      } finally {
        await file.close();
      }
      return await commit({ id, name, bytes, category, mediaType });
    } catch (error) {
      req.resume();
      await unlink(path);
      throw error;
    }
  }

  async send(version: FileView, req: Request, res: Response, inline: boolean) {
    const { id, name, mediaType, bytes } = version;
    const range = byteRange(req.headers.range, bytes);
    res.set({
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
    });
    if (!range) {
      res.status(416).set('Content-Range', 'bytes */' + bytes);
      return new StreamableFile(Buffer.alloc(0));
    }
    const handle = await open(join(this.root, id), 'r').catch(
      (e: NodeJS.ErrnoException) => {
        if (e.code === 'ENOENT') fail(404, 'FILE_NOT_FOUND');
        throw e;
      },
    );
    if (req.headers.range)
      res
        .status(206)
        .set(
          'Content-Range',
          'bytes ' + range.start + '-' + range.end + '/' + bytes,
        );
    const disposition =
      inline &&
      (mediaType === 'application/pdf' ||
        /^(audio|video|image)\//.test(mediaType))
        ? 'inline'
        : 'attachment';
    const encoded = encodeURIComponent(name).replace(
      /['()*]/g,
      (c) => '%' + c.charCodeAt(0).toString(16),
    );
    return new StreamableFile(handle.createReadStream(range), {
      type: mediaType,
      length: range.end - range.start + 1,
      disposition: disposition + "; filename*=UTF-8''" + encoded,
    });
  }
}
