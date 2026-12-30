import { MigrationInterface, QueryRunner } from 'typeorm';

export class LessonDelivery1797379700000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE course_offerings
    ADD COLUMN delivery_started_at timestamptz,
    ADD COLUMN delivery_ended_at timestamptz,
    ADD COLUMN archive_until timestamptz,
    ADD COLUMN archive_ends_with_offering boolean NOT NULL DEFAULT false`);
    // Before this migration ARCHIVED could also mean a draft that never went live.
    await q.query(`UPDATE course_offerings SET delivery_started_at = created_at,
    delivery_ended_at = CASE WHEN status = 'COMPLETED' THEN updated_at END
    WHERE status IN ('ACTIVE','COMPLETED')`);
    await q.query('ALTER TABLE section_publications ADD COLUMN releases jsonb');
    await q.query(`CREATE TABLE course_navigation_versions (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    course_id uuid NOT NULL CONSTRAINT fk_navigation_course REFERENCES courses(id) ON DELETE RESTRICT,
    sequence bigserial NOT NULL,
    sequential boolean NOT NULL,
    numbering boolean NOT NULL
  )`);
    await q.query(`CREATE TABLE lesson_completions (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    enrollment_id uuid NOT NULL CONSTRAINT fk_completion_enrollment REFERENCES course_enrollments(id) ON DELETE RESTRICT,
    lesson_id uuid NOT NULL CONSTRAINT fk_completion_lesson REFERENCES course_lessons(id) ON DELETE RESTRICT,
    publication_id uuid NOT NULL CONSTRAINT fk_completion_publication REFERENCES section_publications(id) ON DELETE RESTRICT,
    CONSTRAINT uq_lesson_completion UNIQUE(enrollment_id,lesson_id)
  )`);
    await q.query(
      'CREATE INDEX idx_navigation_course_sequence ON course_navigation_versions(course_id,sequence)',
    );
    await q.query(
      'CREATE INDEX idx_publication_offering_time ON section_publications(offering_id,created_at)',
    );
    await q.query(
      'CREATE INDEX idx_publication_revision ON section_publications(revision_id)',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`DO $$ BEGIN
    IF EXISTS (SELECT FROM lesson_completions) OR EXISTS (SELECT FROM course_navigation_versions)
      OR EXISTS (SELECT FROM section_publications WHERE releases IS NOT NULL)
      OR EXISTS (SELECT FROM course_offerings WHERE archive_until IS NOT NULL OR archive_ends_with_offering)
    THEN RAISE EXCEPTION 'Cannot revert with delivery settings or lesson progress';
    END IF;
  END $$`);
    await q.query(
      'DROP INDEX IF EXISTS idx_publication_offering_time, idx_publication_revision',
    );
    await q.query('DROP TABLE lesson_completions, course_navigation_versions');
    await q.query('ALTER TABLE section_publications DROP COLUMN releases');
    await q.query(`ALTER TABLE course_offerings DROP COLUMN delivery_started_at,
   DROP COLUMN delivery_ended_at, DROP COLUMN archive_until, DROP COLUMN archive_ends_with_offering`);
  }
}
