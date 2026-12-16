import { MigrationInterface, QueryRunner } from 'typeorm';

export class AcademicStructure1797379300000 implements MigrationInterface {
  name = 'AcademicStructure1797379300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."academic_year_status" AS ENUM('PLANNED', 'ACTIVE', 'CLOSED')`,
    );
    await queryRunner.query(`CREATE TABLE "academic_years" (
          "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
          "created_at" timestamptz NOT NULL DEFAULT now(),
          "updated_at" timestamptz NOT NULL DEFAULT now(),
          "name" varchar(20) NOT NULL,
          "start_date" date NOT NULL,
          "end_date" date NOT NULL,
          "status" "public"."academic_year_status" NOT NULL DEFAULT 'PLANNED',
          CONSTRAINT "uq_year_name" UNIQUE ("name"),
          CONSTRAINT "ck_year_dates" CHECK (end_date > start_date),
          CONSTRAINT "ex_year_dates" EXCLUDE USING gist (daterange(start_date, end_date, '[]') WITH &&),
          CONSTRAINT "pk_academic_years" PRIMARY KEY ("id")
        )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_academic_years_active" ON "academic_years" ("status") WHERE status = 'ACTIVE'`,
    );
    await queryRunner.query(`CREATE TABLE "academic_terms" (
          "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
          "created_at" timestamptz NOT NULL DEFAULT now(),
          "updated_at" timestamptz NOT NULL DEFAULT now(),
          "academic_year_id" uuid NOT NULL,
          "number" smallint NOT NULL,
          "name" varchar(100) NOT NULL,
          "start_date" date NOT NULL,
          "end_date" date NOT NULL,
          CONSTRAINT "uq_term_number" UNIQUE ("academic_year_id", "number"),
          CONSTRAINT "ck_term_dates" CHECK (end_date > start_date),
          CONSTRAINT "ck_term_number" CHECK (number > 0),
          CONSTRAINT "ex_term_dates" EXCLUDE USING gist (academic_year_id WITH =, daterange(start_date, end_date, '[]') WITH &&),
          CONSTRAINT "pk_academic_terms" PRIMARY KEY ("id")
        )`);
    await queryRunner.query(
      `CREATE TYPE "public"."group_status" AS ENUM('ACTIVE', 'ARCHIVED', 'GRADUATED')`,
    );
    await queryRunner.query(`CREATE TABLE "groups" (
          "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
          "created_at" timestamptz NOT NULL DEFAULT now(),
          "updated_at" timestamptz NOT NULL DEFAULT now(),
          "code" varchar(50) NOT NULL,
          "name" varchar(255) NOT NULL,
          "owner_teacher_id" uuid NOT NULL,
          "created_by_user_id" uuid NOT NULL,
          "admission_year" smallint NOT NULL,
          "description" text,
          "status" "public"."group_status" NOT NULL DEFAULT 'ACTIVE',
          "deleted_at" timestamptz,
          CONSTRAINT "uq_group_code" UNIQUE ("owner_teacher_id", "code"),
          CONSTRAINT "ck_group_admission" CHECK (admission_year BETWEEN 1900 AND 2200),
          CONSTRAINT "pk_groups" PRIMARY KEY ("id")
        )`);
    await queryRunner.query(
      `CREATE INDEX "idx_group_creator" ON "groups" ("created_by_user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_group_owner_status" ON "groups" ("owner_teacher_id", "status") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."group_academic_year_status" AS ENUM('ACTIVE', 'ARCHIVED', 'GRADUATED')`,
    );
    await queryRunner.query(`CREATE TABLE "group_academic_years" (
          "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
          "created_at" timestamptz NOT NULL DEFAULT now(),
          "updated_at" timestamptz NOT NULL DEFAULT now(),
          "group_id" uuid NOT NULL,
          "academic_year_id" uuid NOT NULL,
          "study_year" smallint NOT NULL,
          "status" "public"."group_academic_year_status" NOT NULL DEFAULT 'ACTIVE',
          CONSTRAINT "uq_group_year" UNIQUE ("group_id", "academic_year_id"),
          CONSTRAINT "ck_study_year" CHECK (study_year > 0),
          CONSTRAINT "pk_group_academic_years" PRIMARY KEY ("id")
        )`);
    await queryRunner.query(
      `CREATE INDEX "idx_group_year_calendar" ON "group_academic_years" ("academic_year_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."student_group_membership_status" AS ENUM('ACTIVE', 'TRANSFERRED', 'EXPELLED', 'GRADUATED', 'ACADEMIC_LEAVE', 'COMPLETED')`,
    );
    await queryRunner.query(`CREATE TABLE "student_group_memberships" (
          "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
          "created_at" timestamptz NOT NULL DEFAULT now(),
          "updated_at" timestamptz NOT NULL DEFAULT now(),
          "student_id" uuid NOT NULL,
          "group_academic_year_id" uuid NOT NULL,
          "created_by_user_id" uuid NOT NULL,
          "joined_at" timestamptz NOT NULL,
          "left_at" timestamptz,
          "status" "public"."student_group_membership_status" NOT NULL DEFAULT 'ACTIVE',
          CONSTRAINT "ck_membership_status" CHECK ((status = 'ACTIVE') = (left_at IS NULL)),
          CONSTRAINT "ck_membership_dates" CHECK (left_at IS NULL OR left_at > joined_at),
          CONSTRAINT "ex_membership_period" EXCLUDE USING gist (student_id WITH =, group_academic_year_id WITH =, tstzrange(joined_at, left_at, '[)') WITH &&),
          CONSTRAINT "pk_student_group_memberships" PRIMARY KEY ("id")
        )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_student_group_memberships_open" ON "student_group_memberships" ("student_id", "group_academic_year_id") WHERE left_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_membership_creator" ON "student_group_memberships" ("created_by_user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_membership_state_status" ON "student_group_memberships" ("group_academic_year_id", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_membership_student" ON "student_group_memberships" ("student_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "academic_terms" ADD CONSTRAINT "fk_term_year" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "fk_group_owner" FOREIGN KEY ("owner_teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "fk_group_creator" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "group_academic_years" ADD CONSTRAINT "fk_group_year_group" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "group_academic_years" ADD CONSTRAINT "fk_group_year_calendar" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_group_memberships" ADD CONSTRAINT "fk_membership_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_group_memberships" ADD CONSTRAINT "fk_membership_state" FOREIGN KEY ("group_academic_year_id") REFERENCES "group_academic_years"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_group_memberships" ADD CONSTRAINT "fk_membership_creator" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "student_group_memberships"`);
    await queryRunner.query(`DROP TABLE "group_academic_years"`);
    await queryRunner.query(`DROP TABLE "groups"`);
    await queryRunner.query(`DROP TABLE "academic_terms"`);
    await queryRunner.query(`DROP TABLE "academic_years"`);
    await queryRunner.query(`DROP TYPE "student_group_membership_status"`);
    await queryRunner.query(`DROP TYPE "group_academic_year_status"`);
    await queryRunner.query(`DROP TYPE "group_status"`);
    await queryRunner.query(`DROP TYPE "academic_year_status"`);
  }
}
