import { expect, it } from 'vitest';
import { readMailLink } from './mail-link';

it('nhận đúng link trong mail, bỏ qua link thường', () => {
  expect(readMailLink('?token_hash=abc&type=email', '')).toEqual({ kind: 'email', token: 'abc' });
  expect(readMailLink('?token_hash=abc&type=recovery', '')).toEqual({ kind: 'recovery', token: 'abc' });
  expect(readMailLink('?error=access_denied&error_code=otp_expired', '')).toEqual({ kind: 'expired' });
  expect(readMailLink('', '#error=access_denied&error_code=otp_expired')).toEqual({ kind: 'expired' });
  expect(readMailLink('?code=1234', '')).toEqual({ kind: 'opened' });
  expect(readMailLink('?text=猫', '#/search')).toBeNull();
  expect(readMailLink('', '#/account/new')).toBeNull();
  expect(readMailLink('', '')).toBeNull();
});
