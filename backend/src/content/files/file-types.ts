import { extname } from 'node:path';
import { fail } from '../../common/domain';

const limits = {
  IMAGE: 20,
  DOCUMENT: 100,
  SOURCE: 10,
  ARCHIVE: 250,
  AUDIO: 250,
  VIDEO: 2048,
};
export type FileCategory = keyof typeof limits;
export const categories = Object.keys(limits) as FileCategory[];

export function uploadLimit(category: FileCategory) {
  const key = 'LMS_UPLOAD_' + category + '_MIB';
  const mib = Number(process.env[key] || limits[category]);
  if (!Number.isSafeInteger(mib * 1048576) || mib <= 0)
    throw new Error('Invalid ' + key);
  return mib * 1048576;
}

type Format = [FileCategory, string, (head: Buffer) => boolean];
const starts =
  (signature: string, offset = 0) =>
  (head: Buffer) =>
    head.subarray(offset, offset + signature.length).toString('latin1') ===
    signature;
const jpeg: Format = ['IMAGE', 'image/jpeg', starts('\xff\xd8\xff')];
const zip = starts('PK\x03\x04');
const formats = new Map<string, Format>([
  ['jpg', jpeg],
  ['jpeg', jpeg],
  ['png', ['IMAGE', 'image/png', starts('\x89PNG\r\n\x1a\n')]],
  [
    'gif',
    ['IMAGE', 'image/gif', (b) => starts('GIF89a')(b) || starts('GIF87a')(b)],
  ],
  [
    'webp',
    ['IMAGE', 'image/webp', (b) => starts('RIFF')(b) && starts('WEBP', 8)(b)],
  ],
  ['pdf', ['DOCUMENT', 'application/pdf', starts('%PDF-')]],
  [
    'zip',
    ['ARCHIVE', 'application/zip', (b) => zip(b) || starts('PK\x05\x06')(b)],
  ],
  [
    '7z',
    ['ARCHIVE', 'application/x-7z-compressed', starts('7z\xbc\xaf\x27\x1c')],
  ],
  ['gz', ['ARCHIVE', 'application/gzip', starts('\x1f\x8b')]],
  [
    'mp3',
    [
      'AUDIO',
      'audio/mpeg',
      (b) => starts('ID3')(b) || (b[0] === 255 && (b[1] & 224) === 224),
    ],
  ],
  [
    'wav',
    ['AUDIO', 'audio/wav', (b) => starts('RIFF')(b) && starts('WAVE', 8)(b)],
  ],
  ['ogg', ['AUDIO', 'audio/ogg', starts('OggS')]],
  ['m4a', ['AUDIO', 'audio/mp4', starts('ftyp', 4)]],
  ['mp4', ['VIDEO', 'video/mp4', starts('ftyp', 4)]],
  ['webm', ['VIDEO', 'video/webm', starts('\x1a\x45\xdf\xa3')]],
]);
for (const ext of ['docx', 'pptx', 'xlsx', 'odt', 'ods', 'odp'])
  formats.set(ext, ['DOCUMENT', 'application/octet-stream', zip]);
for (const ext of 'txt md csv json ts js jsx tsx sql html css vue py go java c cpp h cs php rs sh xml yaml yml'.split(
  ' ',
))
  formats.set(ext, [
    'SOURCE',
    'application/octet-stream',
    (b) => !b.includes(0),
  ]);
export function fileFormat(name: string) {
  const format =
    formats.get(extname(name).slice(1).toLowerCase()) ??
    fail(400, 'UNSUPPORTED_FILE_TYPE');
  const [category, mediaType, check] = format;
  return { category, mediaType, check };
}
