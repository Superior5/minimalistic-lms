import { describe, expect, it } from 'vitest'
import {
  courseFormPayload,
  offeringFormPayload,
  subjectFormPayload,
  validateCourseForm,
  validateOfferingForm,
  validateSubjectForm,
} from './validation'

const SUBJECT_ID = '11111111-1111-4111-8111-111111111111'
const TERM_ID = '22222222-2222-4222-8222-222222222222'

describe('subject form validation', () => {
  it('requires a name and checks lengths', () => {
    expect(validateSubjectForm({ name: '', code: '', description: '' })).toEqual({
      name: 'Введите название дисциплины',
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
      subjectId: 'Выберите дисциплину',
      title: 'Введите название курса',
    })
    expect(validateCourseForm({ ...valid, subjectId: 'not-a-uuid' })).toEqual({
      subjectId: 'Выберите дисциплину из списка',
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

describe('offering form validation', () => {
  const valid = {
    academicTermId: TERM_ID,
    title: '',
    code: '',
    academicHours: '',
    credits: '',
    assessmentTypes: ['EXAM'] as const,
  }

  it('requires an open term on create and validates numeric bounds', () => {
    expect(
      validateOfferingForm(
        {
          academicTermId: '',
          title: 'A'.repeat(256),
          code: 'B'.repeat(51),
          academicHours: '5001',
          credits: '0.001',
          assessmentTypes: [],
        },
        { create: true },
      ),
    ).toEqual({
      academicTermId: 'Выберите семестр',
      title: 'Не более 255 символов',
      code: 'Не более 50 символов',
      academicHours: 'Укажите целое число от 1 до 5000',
      credits: 'Укажите число от 0,01 до 100 (не более 2 знаков после запятой)',
    })
    expect(
      validateOfferingForm(
        {
          ...valid,
          academicTermId: '',
          academicHours: '0',
          credits: '100,01',
          assessmentTypes: [...valid.assessmentTypes],
        },
        { create: true },
      ),
    ).toEqual({
      academicTermId: 'Выберите семестр',
      academicHours: 'Укажите целое число от 1 до 5000',
      credits: 'Укажите число от 0,01 до 100 (не более 2 знаков после запятой)',
    })
    expect(
      validateOfferingForm(
        { ...valid, academicTermId: '', assessmentTypes: [...valid.assessmentTypes] },
        { create: false },
      ),
    ).toEqual({})
  })

  it('builds trimmed payloads and parses Russian decimals', () => {
    const create = offeringFormPayload(
      {
        academicTermId: TERM_ID,
        title: '  Осенний поток ',
        code: ' alg-1 ',
        academicHours: ' 72 ',
        credits: ' 4,5 ',
        assessmentTypes: ['EXAM', 'COURSE_WORK'],
      },
      { create: true },
    )
    expect(create).toEqual({
      academicTermId: TERM_ID,
      title: 'Осенний поток',
      code: 'alg-1',
      academicHours: 72,
      credits: 4.5,
      assessmentTypes: ['EXAM', 'COURSE_WORK'],
    })
    expect(
      offeringFormPayload(
        {
          academicTermId: TERM_ID,
          title: ' ',
          code: '',
          academicHours: '',
          credits: '',
          assessmentTypes: [],
        },
        { create: false },
      ),
    ).toEqual({
      title: null,
      code: null,
      academicHours: null,
      credits: null,
      assessmentTypes: [],
    })
  })
})
