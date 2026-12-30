import { EntityManager, In } from 'typeorm';
import { fail } from '../../common/domain';
import { elements, type DocumentBody } from '../document/elements';
import { CourseResource, FileVersion } from './files.entity';
import type { FileView } from './files.dto';

export function fileView({
  id,
  fileId,
  name,
  version,
  bytes,
  mediaType,
  category,
  createdAt,
}: FileVersion): FileView {
  return { id, fileId, name, version, bytes, mediaType, category, createdAt };
}

export async function lessonFiles(
  m: EntityManager,
  courseId: string,
  document: DocumentBody,
) {
  const ids = new Set<string>();
  const blocks = elements(document);
  for (const block of blocks) {
    const media = ['image', 'audio', 'video', 'file', 'pdf'].includes(
      block.type,
    );
    if (media !== !!block.fileVersionId) fail(400, 'INVALID_MEDIA_BLOCK');
    if (block.fileVersionId) ids.add(block.fileVersionId);
    if ((block.type === 'embed') !== !!block.url) fail(400, 'INVALID_EMBED');
  }
  if (!ids.size) return [];
  const links = await m.find(CourseResource, {
    where: { courseId, versionId: In([...ids]) },
    relations: { version: true },
  });
  if (links.length !== ids.size) fail(404, 'COURSE_FILE_NOT_FOUND');
  const versions = new Map(links.map((l) => [l.versionId, l.version]));
  for (const block of blocks) {
    if (!block.fileVersionId || block.type === 'file') continue;
    const version = versions.get(block.fileVersionId)!;
    if (
      block.type === 'pdf'
        ? version.mediaType !== 'application/pdf'
        : version.category !== block.type.toUpperCase()
    )
      fail(400, 'MEDIA_TYPE_MISMATCH');
  }
  return [...ids].map((id) => fileView(versions.get(id)!));
}
