import { MigrationInterface, QueryRunner } from 'typeorm';

export class LessonAnnotations1797379900000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE course_offerings ADD COLUMN discussions_enabled boolean NOT NULL DEFAULT true',
    );
    await q.query(
      "CREATE TYPE mark_color AS ENUM ('YELLOW','GREEN','BLUE','PINK','PURPLE')",
    );
    await q.query("CREATE TYPE thread_kind AS ENUM ('QUESTION','DISCUSSION')");
    const base = `id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()`;
    for (const [table, prefix, fields] of [
      ['personal_marks', 'mark', 'color mark_color, note text'],
      [
        'lesson_threads',
        'thread',
        'kind thread_kind NOT NULL, text text NOT NULL',
      ],
    ]) {
      await q.query(`CREATE TABLE ${table} (
    ${base},
    enrollment_id uuid NOT NULL CONSTRAINT fk_${prefix}_enrollment REFERENCES course_enrollments(id) ON DELETE RESTRICT,
    lesson_id uuid NOT NULL CONSTRAINT fk_${prefix}_lesson REFERENCES course_lessons(id) ON DELETE RESTRICT,
    publication_id uuid NOT NULL CONSTRAINT fk_${prefix}_publication REFERENCES section_publications(id) ON DELETE RESTRICT,
    block_id uuid NOT NULL,
    start_offset integer, end_offset integer,
    ${fields},
    CONSTRAINT ck_${prefix}_offsets CHECK ((start_offset IS NULL AND end_offset IS NULL) OR (start_offset IS NOT NULL AND end_offset IS NOT NULL AND start_offset >= 0 AND end_offset > start_offset))
   )`);
    }
    await q.query(`CREATE TABLE thread_replies (
    ${base},
    thread_id uuid NOT NULL CONSTRAINT fk_reply_thread REFERENCES lesson_threads(id) ON DELETE RESTRICT,
    author_id uuid NOT NULL CONSTRAINT fk_reply_author REFERENCES users(id) ON DELETE RESTRICT,
    text text NOT NULL
  )`);
    await q.query(
      'CREATE INDEX idx_mark_enrollment ON personal_marks(enrollment_id,lesson_id)',
    );
    await q.query(
      'CREATE INDEX idx_thread_publication ON lesson_threads(publication_id,lesson_id)',
    );
    await q.query(
      'CREATE INDEX idx_thread_enrollment ON lesson_threads(enrollment_id)',
    );
    await q.query(
      'CREATE INDEX idx_reply_thread ON thread_replies(thread_id,created_at)',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`DO $$ BEGIN
    IF EXISTS (SELECT FROM personal_marks) OR EXISTS (SELECT FROM lesson_threads)
      OR EXISTS (SELECT FROM course_offerings WHERE NOT discussions_enabled)
    THEN RAISE EXCEPTION 'Cannot revert with annotations or discussion settings'; END IF;
  END $$`);
    await q.query('DROP TABLE thread_replies,lesson_threads,personal_marks');
    await q.query('DROP TYPE thread_kind,mark_color');
    await q.query(
      'ALTER TABLE course_offerings DROP COLUMN discussions_enabled',
    );
  }
}
