import { MigrationInterface, QueryRunner } from 'typeorm';
export class LessonDocuments1797379600000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE course_lessons (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
section_id uuid NOT NULL CONSTRAINT fk_course_lessons_section REFERENCES course_sections(id) ON DELETE RESTRICT)`);
    await q.query(`CREATE TABLE lesson_document_versions (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
lesson_id uuid NOT NULL CONSTRAINT fk_lesson_document_versions_lesson REFERENCES course_lessons(id) ON DELETE RESTRICT,
document jsonb NOT NULL)`);
    await q.query(`CREATE TABLE section_publications (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
offering_id uuid NOT NULL CONSTRAINT fk_section_publications_offering REFERENCES course_offerings(id) ON DELETE RESTRICT,
revision_id uuid NOT NULL CONSTRAINT fk_section_publications_revision REFERENCES course_section_revisions(id) ON DELETE RESTRICT,
publisher_id uuid NOT NULL CONSTRAINT fk_section_publications_publisher REFERENCES users(id) ON DELETE RESTRICT,
sequence BIGSERIAL NOT NULL)`);
    await q.query(`INSERT INTO course_lessons (id,section_id)
 SELECT DISTINCT (lesson->>'id')::uuid, section_id
 FROM course_section_revisions CROSS JOIN LATERAL jsonb_array_elements(lessons) lesson`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`DO $$ BEGIN
      IF EXISTS (SELECT FROM lesson_document_versions) OR EXISTS (SELECT FROM section_publications) THEN
        RAISE EXCEPTION 'Cannot revert while document versions or publications exist';
      END IF;
    END $$`);
    await q.query('DROP TABLE section_publications');
    await q.query('DROP TABLE lesson_document_versions');
    await q.query('DROP TABLE course_lessons');
  }
}
