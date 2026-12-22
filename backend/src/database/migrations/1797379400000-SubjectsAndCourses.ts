import { MigrationInterface, QueryRunner } from 'typeorm';

export class SubjectsAndCourses1797379400000 implements MigrationInterface {
  name = 'SubjectsAndCourses1797379400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "academic_terms" ADD "closed_at" timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_terms" ADD "closed_by_user_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_terms" ADD CONSTRAINT "ck_term_closed_metadata" CHECK ((closed_at IS NULL) = (closed_by_user_id IS NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_terms" ADD CONSTRAINT "fk_term_closed_by" FOREIGN KEY ("closed_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."academic_term_status_action" AS ENUM('CLOSED', 'REOPENED')`,
    );
    await queryRunner.query(`CREATE TABLE "academic_term_status_events" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "academic_term_id" uuid NOT NULL,
      "action" "public"."academic_term_status_action" NOT NULL,
      "actor_user_id" uuid NOT NULL,
      "occurred_at" timestamptz NOT NULL,
      "reason" text,
      CONSTRAINT "ck_term_status_event_reopen_reason" CHECK (action <> 'REOPENED' OR length(btrim(coalesce(reason, ''))) > 0),
      CONSTRAINT "pk_academic_term_status_events" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE INDEX "idx_term_status_event_term" ON "academic_term_status_events" ("academic_term_id", "occurred_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_term_status_event_actor" ON "academic_term_status_events" ("actor_user_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_term_status_events" ADD CONSTRAINT "fk_term_status_event_term" FOREIGN KEY ("academic_term_id") REFERENCES "academic_terms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_term_status_events" ADD CONSTRAINT "fk_term_status_event_actor" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(`CREATE TABLE "subjects" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "name" varchar(255) NOT NULL,
      "code" varchar(50),
      "description" text,
      CONSTRAINT "uq_subject_code" UNIQUE ("code"),
      CONSTRAINT "pk_subjects" PRIMARY KEY ("id")
    )`);

    await queryRunner.query(
      `CREATE TYPE "public"."course_status" AS ENUM('DRAFT', 'ACTIVE', 'ARCHIVED')`,
    );
    await queryRunner.query(`CREATE TABLE "courses" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "subject_id" uuid NOT NULL,
      "owner_id" uuid NOT NULL,
      "created_by_user_id" uuid NOT NULL,
      "title" varchar(255) NOT NULL,
      "description" text,
      "cover_id" varchar(100),
      "color" varchar(50),
      "status" "public"."course_status" NOT NULL DEFAULT 'DRAFT',
      "archived_at" timestamptz,
      CONSTRAINT "ck_course_archive" CHECK ((status = 'ARCHIVED') = (archived_at IS NOT NULL)),
      CONSTRAINT "pk_courses" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE INDEX "idx_course_owner_status" ON "courses" ("owner_id", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_course_subject" ON "courses" ("subject_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD CONSTRAINT "fk_course_subject" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD CONSTRAINT "fk_course_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD CONSTRAINT "fk_course_creator" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."assessment_type" AS ENUM('EXAM', 'CREDIT', 'GRADED_CREDIT', 'COURSE_WORK', 'COURSE_PROJECT', 'OTHER')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."course_offering_status" AS ENUM('DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED')`,
    );
    await queryRunner.query(`CREATE TABLE "course_offerings" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "course_id" uuid NOT NULL,
      "academic_term_id" uuid NOT NULL,
      "title" varchar(255),
      "code" varchar(50),
      "academic_hours" integer,
      "credits" numeric(5,2),
      "assessment_types" "public"."assessment_type"[] NOT NULL,
      "status" "public"."course_offering_status" NOT NULL DEFAULT 'DRAFT',
      "archived_at" timestamptz,
      CONSTRAINT "uq_offering_code" UNIQUE ("course_id", "academic_term_id", "code"),
      CONSTRAINT "ck_offering_hours" CHECK (academic_hours IS NULL OR academic_hours BETWEEN 1 AND 5000),
      CONSTRAINT "ck_offering_credits" CHECK (credits IS NULL OR (credits >= 0.01 AND credits <= 100)),
      CONSTRAINT "ck_offering_archive" CHECK ((status = 'ARCHIVED') = (archived_at IS NOT NULL)),
      CONSTRAINT "pk_course_offerings" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE INDEX "idx_offering_term_status" ON "course_offerings" ("academic_term_id", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_offering_course_status" ON "course_offerings" ("course_id", "status")`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_offerings" ADD CONSTRAINT "fk_offering_course" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_offerings" ADD CONSTRAINT "fk_offering_term" FOREIGN KEY ("academic_term_id") REFERENCES "academic_terms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(`CREATE TABLE "course_offering_groups" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "course_offering_id" uuid NOT NULL,
      "group_academic_year_id" uuid NOT NULL,
      "assigned_at" timestamptz NOT NULL,
      "assigned_by_user_id" uuid NOT NULL,
      "ended_at" timestamptz,
      "ended_by_user_id" uuid,
      "end_reason" text,
      CONSTRAINT "ck_offering_group_end" CHECK ((ended_at IS NULL) = (ended_by_user_id IS NULL)),
      CONSTRAINT "ck_offering_group_dates" CHECK (ended_at IS NULL OR ended_at > assigned_at),
      CONSTRAINT "ex_offering_group_period" EXCLUDE USING gist (course_offering_id WITH =, group_academic_year_id WITH =, tstzrange(assigned_at, ended_at, '[)') WITH &&),
      CONSTRAINT "pk_course_offering_groups" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_offering_group_open" ON "course_offering_groups" ("course_offering_id", "group_academic_year_id") WHERE ended_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_offering_group_state" ON "course_offering_groups" ("group_academic_year_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_offering_group_actor" ON "course_offering_groups" ("assigned_by_user_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_offering_groups" ADD CONSTRAINT "fk_offering_group_offering" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_offering_groups" ADD CONSTRAINT "fk_offering_group_state" FOREIGN KEY ("group_academic_year_id") REFERENCES "group_academic_years"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_offering_groups" ADD CONSTRAINT "fk_offering_group_assigner" FOREIGN KEY ("assigned_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_offering_groups" ADD CONSTRAINT "fk_offering_group_ender" FOREIGN KEY ("ended_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."course_enrollment_status" AS ENUM('ACTIVE', 'COMPLETED', 'TRANSFERRED', 'WITHDRAWN')`,
    );
    await queryRunner.query(`CREATE TABLE "course_enrollments" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "course_offering_id" uuid NOT NULL,
      "student_id" uuid NOT NULL,
      "status" "public"."course_enrollment_status" NOT NULL DEFAULT 'ACTIVE',
      "status_changed_at" timestamptz NOT NULL,
      CONSTRAINT "uq_course_enrollment_pair" UNIQUE ("course_offering_id", "student_id"),
      CONSTRAINT "pk_course_enrollments" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE INDEX "idx_course_enrollment_student" ON "course_enrollments" ("student_id", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_course_enrollment_offering_status" ON "course_enrollments" ("course_offering_id", "status")`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollments" ADD CONSTRAINT "fk_enrollment_offering" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollments" ADD CONSTRAINT "fk_enrollment_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."course_enrollment_source" AS ENUM('GROUP_ASSIGNMENT', 'ENROLLMENT_SYNC', 'MANUAL')`,
    );
    await queryRunner.query(`CREATE TABLE "course_enrollment_status_events" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "course_enrollment_id" uuid NOT NULL,
      "from_status" "public"."course_enrollment_status",
      "to_status" "public"."course_enrollment_status" NOT NULL,
      "occurred_at" timestamptz NOT NULL,
      "actor_user_id" uuid NOT NULL,
      "reason" text,
      "source" "public"."course_enrollment_source" NOT NULL,
      "course_offering_group_id" uuid,
      "group_academic_year_id" uuid,
      CONSTRAINT "pk_course_enrollment_status_events" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE INDEX "idx_enrollment_event_enrollment" ON "course_enrollment_status_events" ("course_enrollment_id", "occurred_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_enrollment_event_group" ON "course_enrollment_status_events" ("course_offering_group_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollment_status_events" ADD CONSTRAINT "fk_enrollment_event_enrollment" FOREIGN KEY ("course_enrollment_id") REFERENCES "course_enrollments"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollment_status_events" ADD CONSTRAINT "fk_enrollment_event_actor" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollment_status_events" ADD CONSTRAINT "fk_enrollment_event_offering_group" FOREIGN KEY ("course_offering_group_id") REFERENCES "course_offering_groups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollment_status_events" ADD CONSTRAINT "fk_enrollment_event_group_year" FOREIGN KEY ("group_academic_year_id") REFERENCES "group_academic_years"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."course_enrollment_decision_action" AS ENUM('INCLUDE', 'EXCLUDE', 'CLEAR')`,
    );
    await queryRunner.query(`CREATE TABLE "course_enrollment_manual_decisions" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "course_enrollment_id" uuid NOT NULL,
      "action" "public"."course_enrollment_decision_action" NOT NULL,
      "actor_user_id" uuid NOT NULL,
      "reason" text NOT NULL,
      "decided_at" timestamptz NOT NULL,
      CONSTRAINT "pk_course_enrollment_manual_decisions" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE INDEX "idx_enrollment_decision_enrollment" ON "course_enrollment_manual_decisions" ("course_enrollment_id", "decided_at")`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollment_manual_decisions" ADD CONSTRAINT "fk_enrollment_decision_enrollment" FOREIGN KEY ("course_enrollment_id") REFERENCES "course_enrollments"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_enrollment_manual_decisions" ADD CONSTRAINT "fk_enrollment_decision_actor" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "course_enrollment_manual_decisions"`);
    await queryRunner.query(
      `DROP TYPE "public"."course_enrollment_decision_action"`,
    );
    await queryRunner.query(`DROP TABLE "course_enrollment_status_events"`);
    await queryRunner.query(`DROP TYPE "public"."course_enrollment_source"`);
    await queryRunner.query(`DROP TABLE "course_enrollments"`);
    await queryRunner.query(`DROP TYPE "public"."course_enrollment_status"`);
    await queryRunner.query(`DROP TABLE "course_offering_groups"`);
    await queryRunner.query(`DROP TABLE "course_offerings"`);
    await queryRunner.query(`DROP TYPE "public"."course_offering_status"`);
    await queryRunner.query(`DROP TYPE "public"."assessment_type"`);
    await queryRunner.query(`DROP TABLE "courses"`);
    await queryRunner.query(`DROP TYPE "public"."course_status"`);
    await queryRunner.query(`DROP TABLE "subjects"`);
    await queryRunner.query(`DROP TABLE "academic_term_status_events"`);
    await queryRunner.query(`DROP TYPE "public"."academic_term_status_action"`);
    await queryRunner.query(
      `ALTER TABLE "academic_terms" DROP CONSTRAINT "fk_term_closed_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_terms" DROP CONSTRAINT "ck_term_closed_metadata"`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_terms" DROP COLUMN "closed_by_user_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_terms" DROP COLUMN "closed_at"`,
    );
  }
}
