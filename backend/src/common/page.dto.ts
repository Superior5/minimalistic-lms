import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min, Max } from 'class-validator';
export class PageQuery {
  @ApiPropertyOptional({
    type: 'integer',
    default: 1,
    minimum: 1,
    maximum: 2147483647,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  page = 1;
  @ApiPropertyOptional({
    type: 'integer',
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
export function pagination({ page, limit }: PageQuery) {
  return { skip: (page - 1) * limit, take: limit };
}
export function result<T>(
  { page, limit }: PageQuery,
  items: T[],
  total: number,
) {
  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}
