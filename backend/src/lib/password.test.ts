import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, verifyPassword } from './password.js';

test('hashes are salted and verifiable', async () => {
  const encoded = await hashPassword('Secret123');
  assert.notEqual(encoded, 'Secret123');
  assert.equal(await verifyPassword('Secret123', encoded), true);
  assert.equal(await verifyPassword('Wrong123', encoded), false);
});

test('the same password produces different hashes', async () => {
  const [first, second] = await Promise.all([
    hashPassword('Secret123'),
    hashPassword('Secret123'),
  ]);
  assert.notEqual(first, second);
});
