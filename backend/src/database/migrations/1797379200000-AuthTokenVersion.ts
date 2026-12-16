import { MigrationInterface, QueryRunner } from 'typeorm';

export class AuthTokenVersion1797379200000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(
      'ALTER TABLE users ADD COLUMN token_version integer NOT NULL DEFAULT 0 CONSTRAINT ck_users_token_version CHECK (token_version >= 0)',
    );
  }
  async down(runner: QueryRunner) {
    await runner.query('ALTER TABLE users DROP COLUMN token_version');
  }
}
