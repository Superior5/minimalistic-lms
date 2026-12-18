import {
  inject,
  type InjectionKey,
  type ComputedRef,
  useAttrs,
  type InputHTMLAttributes,
} from 'vue'
import './control.css'
export type Size = 'sm' | 'md' | 'lg'
export type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
export const fieldKey: InjectionKey<
  ComputedRef<{ id: string; required: boolean; invalid: boolean; description: string }>
> = Symbol('field')

export function useControl() {
  const field = inject(fieldKey, null)
  const attrs = useAttrs() as InputHTMLAttributes
  return (invalid?: boolean) => {
    const info = field?.value
    const description = [attrs['aria-describedby'], info?.description].filter(Boolean).join(' ')
    return {
      ...attrs,
      id: info?.id ?? attrs.id,
      required: info?.required || attrs.required,
      'aria-invalid': info?.invalid || invalid || attrs['aria-invalid'],
      'aria-describedby': description || undefined,
    }
  }
}
