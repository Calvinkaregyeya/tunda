import { InvalidPhoneError } from './user.errors';

// A phone number is how Tunda knows a user, so one number must always be
// written the same way: international format, only digits after the "+".
// "+256 772 123-456" and "+256772123456" are the same user.
export function toPhone(raw: string): string {
  const phone = raw.replace(/[\s().-]/g, '');
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) throw new InvalidPhoneError(raw);
  return phone;
}
