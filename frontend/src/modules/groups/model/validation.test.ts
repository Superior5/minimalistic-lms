import { describe, expect, it } from 'vitest'
import { validateGroupForm, validateStateForm } from './validation'

const validFields = {
  code: 'ИВТ-24-1',
  name: 'Информатика 24',
  description: '',
  admissionYear: '2024',
  academicYearId: '11111111-1111-4111-8111-111111111111',
  studyYear: '1',
}

describe('group form validation', () => {
  it('requires core fields and the initial state on create', () => {
    expect(
      validateGroupForm(
        {
          code: '',
          name: '',
          description: '',
          admissionYear: '',
          academicYearId: '',
          studyYear: '',
        },
        { create: true },
      ),
    ).toEqual({
      code: 'Введите код группы',
      name: 'Введите название группы',
      admissionYear: 'Укажите год целым числом',
      academicYearId: 'Выберите учебный год',
      studyYear: 'Укажите целое число',
    })
  })

  it('checks lengths and numeric bounds', () => {
    const errors = validateGroupForm(
      {
        ...validFields,
        code: 'A'.repeat(51),
        name: 'B'.repeat(256),
        description: 'C'.repeat(5001),
        admissionYear: '2201',
        studyYear: '0',
      },
      { create: true },
    )
    expect(errors).toEqual({
      code: 'Не более 50 символов',
      name: 'Не более 255 символов',
      description: 'Не более 5000 символов',
      admissionYear: 'Год поступления: от 1900 до 2200',
      studyYear: 'Курс должен быть от 1 до 32767',
    })
  })

  it('does not require the initial state when editing a group', () => {
    expect(
      validateGroupForm({ ...validFields, academicYearId: '', studyYear: '' }, { create: false }),
    ).toEqual({})
  })
})

describe('group year form validation', () => {
  it('validates create and edit payloads', () => {
    expect(validateStateForm({ academicYearId: '', studyYear: '' }, { create: true })).toEqual({
      academicYearId: 'Выберите учебный год',
      studyYear: 'Укажите целое число',
    })
    expect(validateStateForm({ academicYearId: '', studyYear: '2' }, { create: false })).toEqual({})
  })
})
