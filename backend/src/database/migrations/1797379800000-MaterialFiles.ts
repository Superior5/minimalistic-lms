import { MigrationInterface, QueryRunner } from 'typeorm';
export class MaterialFiles1797379800000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE library_files (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    owner_id uuid NOT NULL CONSTRAINT fk_library_files_owner REFERENCES users(id) ON DELETE RESTRICT
  )`);
    await q.query(`CREATE TABLE file_versions (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    file_id uuid NOT NULL CONSTRAINT fk_file_versions_file REFERENCES library_files(id) ON DELETE RESTRICT,
    version integer NOT NULL,
    name varchar(255) NOT NULL,
    category varchar(32) NOT NULL,
    media_type varchar(100) NOT NULL,
    bytes bigint NOT NULL CONSTRAINT ck_file_version_bytes CHECK (bytes > 0),
    CONSTRAINT uq_file_version UNIQUE(file_id,version)
  )`);
    await q.query(`CREATE TABLE course_resources (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    course_id uuid NOT NULL CONSTRAINT fk_course_resources_course REFERENCES courses(id) ON DELETE RESTRICT,
    version_id uuid NOT NULL CONSTRAINT fk_course_resources_version REFERENCES file_versions(id) ON DELETE RESTRICT,
    CONSTRAINT uq_course_resource UNIQUE(course_id,version_id)
  )`);
    await q.query(`CREATE TABLE resource_publications (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    offering_id uuid NOT NULL CONSTRAINT fk_resource_publications_offering REFERENCES course_offerings(id) ON DELETE RESTRICT,
    resource_id uuid NOT NULL CONSTRAINT fk_resource_publications_resource REFERENCES course_resources(id) ON DELETE RESTRICT,
    publisher_id uuid NOT NULL CONSTRAINT fk_resource_publications_publisher REFERENCES users(id) ON DELETE RESTRICT,
    visible boolean NOT NULL, sequence bigserial NOT NULL
  )`);
    await q.query('CREATE INDEX idx_library_owner ON library_files(owner_id)');
    await q.query(
      'CREATE INDEX idx_resource_offering ON resource_publications(offering_id,resource_id,sequence)',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`DO $$ BEGIN
 IF EXISTS (SELECT FROM library_files) THEN RAISE EXCEPTION 'Cannot revert with stored library files'; END IF;
 END $$`);
    await q.query(
      'DROP TABLE resource_publications,course_resources,file_versions,library_files',
    );
  }
}
