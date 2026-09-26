import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes with Argon2 and verifies without storing plaintext', async () => {
    const password = 'A secure password';
    const hash = await service.hash(password);

    expect(hash).not.toBe(password);
    await expect(service.verify(hash, password)).resolves.toBe(true);
    await expect(service.verify(hash, 'wrong password')).resolves.toBe(false);
  });

  it('generates a nontrivial one-time password', () => {
    const first = service.generateTemporaryPassword();
    const second = service.generateTemporaryPassword();

    expect(first.length).toBeGreaterThanOrEqual(20);
    expect(first).not.toBe(second);
  });
});
