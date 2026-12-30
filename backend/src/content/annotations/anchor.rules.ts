import { fail } from '../../common/domain';
import { elements, type DocumentBody } from '../document/elements';
import type { AnchorDto } from './annotations.dto';

export function anchor(dto: AnchorDto, document: DocumentBody) {
  const blockId = dto.blockId.toLowerCase();
  const block =
    elements(document).find((b) => b.id === blockId) ??
    fail(400, 'INVALID_BLOCK');
  const { start, end } = dto;
  const { text } = block;
  if (start === undefined && end === undefined)
    return { blockId, start: null, end: null };
  if (
    start === undefined ||
    end === undefined ||
    text === undefined ||
    start >= end ||
    end > text.length ||
    block.fileVersionId ||
    block.type === 'embed' ||
    [start, end].some((i) => /[\uDC00-\uDFFF]/.test(text.charAt(i)))
  )
    fail(400, 'INVALID_SELECTION');
  return { blockId, start, end };
}
