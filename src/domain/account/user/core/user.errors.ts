import { ConflictError, InvalidError } from '../../../domain.error';

// A phone number belongs to one user. Signing up with it again, or adding it to
// a shop, is a conflict.
export class PhoneTakenError extends ConflictError {
  constructor(phone: string) {
    super(`A user with phone number ${phone} already exists`);
  }
}

export class InvalidPhoneError extends InvalidError {
  constructor(phone: string) {
    super(`${phone} is not a phone number in international format, like +256772123456`);
  }
}

export class AlreadyInAccountError extends ConflictError {
  constructor(userId: string, accountId: string) {
    super(`User ${userId} is already in account ${accountId}`);
  }
}
