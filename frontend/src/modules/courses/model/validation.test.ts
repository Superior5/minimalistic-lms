import { describe, expect, it } from 'vitest'
import {
  courseFormPayload,
  subjectFormPayload,
  validateCourseForm,
  validateSubjectForm,
} from './validation'

const SUBJECT_ID = '11111111-1111-4111-8111-111111111111'

describe('subject form validation', () => {
  it('requires a name and checks lengths', () => {
    expect(validateSubjectForm({ name: '', code: '', description: '' })).toEqual({
      name: 'Введите название предмета',
    })
    expect(
      validateSubjectForm({
        name: 'A'.repeat(256),
        code: 'B'.repeat(51),
        description: 'C'.repeat(5001),
      }),
    ).toEqual({
      name: 'Не более 255 символов',
      code: 'Не более 50 символов',
      description: 'Не более 5000 символов',
    })
  })

  it('trims fields and converts empty optional values to null', () => {
    expect(
      subjectFormPayload({
        name: '  Математика  ',
        code: ' math ',
        description: '  ',
      }),
    ).toEqual({ name: 'Математика', code: 'math', description: null })
  })
})

describe('course form validation', () => {
  const valid = {
    subjectId: SUBJECT_ID,
    title: 'Алгебра',
    description: '',
    coverId: '',
    color: '',
  }

  it('requires a valid subject and title', () => {
    expect(
      validateCourseForm({
        subjectId: '',
        title: '',
        description: '',
        coverId: '',
        color: '',
      }),
    ).toEqual({
      subjectId: 'Выберите предмет',
      title: 'Введите название курса',
    })
    expect(validateCourseForm({ ...valid, subjectId: 'not-a-uuid' })).toEqual({
      subjectId: 'Выберите предмет из списка',
    })
  })

  it('checks maximum lengths and builds a trimmed payload', () => {
    expect(
      validateCourseForm({
        ...valid,
        title: 'A'.repeat(256),
        description: 'B'.repeat(5001),
        coverId: 'C'.repeat(101),
        color: 'D'.repeat(51),
      }),
    ).toEqual({
      title: 'Не более 255 символов',
      description: 'Не более 5000 символов',
      coverId: 'Не более 100 символов',
      color: 'Не более 50 символов',
    })
    expect(
      courseFormPayload({
        subjectId: SUBJECT_ID,
        title: '  Алгебра  ',
        description: '  Курс ',
        coverId: ' cover-algorithms-grid ',
        color: '',
      }),
    ).toEqual({
      subjectId: SUBJECT_ID,
      title: 'Алгебра',
      description: 'Курс',
      coverId: 'cover-algorithms-grid',
      color: null,
    })
  })
})
