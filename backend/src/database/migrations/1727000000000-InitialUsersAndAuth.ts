import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialUsersAndAuth1727000000000 implements MigrationInterface {
  name = 'InitialUsersAndAuth1727000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" varchar(320) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "last_name" varchar(100) NOT NULL,
        "first_name" varchar(100) NOT NULL,
        "middle_name" varchar(100),
        "is_active" boolean NOT NULL DEFAULT true,
        "must_change_password" boolean NOT NULL DEFAULT false,
        "last_login_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "pk_users" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "uq_users_email" ON "users" ("email")',
    );

    await queryRunner.query(`
      CREATE TABLE "roles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" varchar(50) NOT NULL,
        "name" varchar(100) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_roles" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "uq_roles_code" ON "roles" ("code")',
    );

    await queryRunner.query(`
      CREATE TABLE "user_roles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "role_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_user_roles" PRIMARY KEY ("id"),
        CONSTRAINT "fk_user_roles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_user_roles_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX "uq_user_roles_user_role" ON "user_roles" ("user_id", "role_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "idx_user_roles_user_id" ON "user_roles" ("user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "idx_user_roles_role_id" ON "user_roles" ("role_id")',
    );

    await queryRunner.query(`
      CREATE TABLE "teacher_profiles" (
        "user_id" uuid NOT NULL,
        "department" varchar(255),
        "position" varchar(255),
        "created_by_user_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_teacher_profiles" PRIMARY KEY ("user_id"),
        CONSTRAINT "fk_teacher_profiles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_teacher_profiles_created_by" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "idx_teacher_profiles_created_by_user_id" ON "teacher_profiles" ("created_by_user_id")',
    );

    await queryRunner.query(`
      CREATE TABLE "student_profiles" (
        "user_id" uuid NOT NULL,
        "student_number" varchar(100),
        "created_by_user_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_student_profiles" PRIMARY KEY ("user_id"),
        CONSTRAINT "fk_student_profiles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_student_profiles_created_by" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "idx_student_profiles_created_by_user_id" ON "student_profiles" ("created_by_user_id")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "student_profiles"');
    await queryRunner.query('DROP TABLE "teacher_profiles"');
    await queryRunner.query('DROP TABLE "user_roles"');
    await queryRunner.query('DROP TABLE "roles"');
    await queryRunner.query('DROP TABLE "users"');
  }
}
