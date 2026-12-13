import { toPhone } from '../phone';
import { InvalidPhoneError } from '../user.errors';

describe('toPhone', () => {
  it('writes one number one way, so it can only belong to one user', () => {
    expect(toPhone('+256 772 000-001')).toBe('+256772000001');
    expect(toPhone('+256 (772) 000.001')).toBe('+256772000001');
    expect(toPhone('+256772000001')).toBe('+256772000001');
  });

  it('refuses numbers without a country code, or that are not numbers', () => {
    for (const raw of ['0772000001', '256772000001', '+0772000001', '+256-abc', '+12345']) {
      expect(() => toPhone(raw)).toThrow(InvalidPhoneError);
    }
  });
});
