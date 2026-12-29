import type { OfferingView } from '../api/coursesApi'

export type OfferingActionId = 'details' | 'edit' | 'activate' | 'complete' | 'archive' | 'reopen'

export interface OfferingActionDescriptor {
  id: OfferingActionId
  label: string
  disabled?: boolean
  danger?: boolean
  separatorBefore?: boolean
}

export interface OfferingActionOptions {
  courseActive: boolean
  periodOpen: boolean
}

export function offeringActions(
  offering: OfferingView,
  options: OfferingActionOptions,
): readonly OfferingActionDescriptor[] {
  const items: OfferingActionDescriptor[] = [{ id: 'details', label: 'Открыть' }]
  items.push({
    id: 'edit',
    label: 'Редактировать',
    disabled: !options.periodOpen || offering.status === 'ARCHIVED',
  })
  if (offering.status === 'DRAFT')
    items.push({
      id: 'activate',
      label: 'Открыть поток',
      separatorBefore: true,
      disabled: !options.periodOpen || !options.courseActive,
    })
  if (offering.status === 'ACTIVE')
    items.push({
      id: 'complete',
      label: 'Завершить',
      separatorBefore: true,
      disabled: !options.periodOpen,
    })
  if (offering.status === 'COMPLETED')
    items.push({
      id: 'reopen',
      label: 'Возобновить',
      separatorBefore: true,
      disabled: !options.periodOpen || !options.courseActive,
    })
  if (offering.status === 'DRAFT' || offering.status === 'COMPLETED')
    items.push({
      id: 'archive',
      label: 'Архивировать',
      danger: true,
      disabled: !options.periodOpen,
    })
  return items
}
