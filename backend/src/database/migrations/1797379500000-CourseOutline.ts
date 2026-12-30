import { MigrationInterface, QueryRunner } from 'typeorm';

export class CourseOutline1797379500000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE course_sections (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 course_id uuid NOT NULL CONSTRAINT fk_section_course REFERENCES courses(id) ON DELETE RESTRICT,
 position integer NOT NULL,
 CONSTRAINT uq_section_position UNIQUE(course_id,position)
 )`);
    await q.query(`CREATE TABLE course_section_revisions (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 section_id uuid NOT NULL CONSTRAINT fk_revision_section REFERENCES course_sections(id) ON DELETE RESTRICT,
 author_id uuid NOT NULL CONSTRAINT fk_revision_author REFERENCES users(id) ON DELETE RESTRICT,
 revision integer NOT NULL,
 title varchar(255) NOT NULL,
 description text,
 lessons jsonb NOT NULL,
 CONSTRAINT uq_section_revision UNIQUE(section_id,revision)
 )`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE course_section_revisions');
    await q.query('DROP TABLE course_sections');
  }
}
