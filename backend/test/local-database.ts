export function checkTestDatabase() {
  if (
    !['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST ?? '') ||
    !process.env.DB_DATABASE?.endsWith('_test') ||
    process.env.NODE_ENV === 'production'
  )
    throw new Error('Tests require an isolated local *_test database');
}
