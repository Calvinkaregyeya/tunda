import { ConflictError, UnauthenticatedError } from '../domain.error';

export class EmailTakenError extends ConflictError {
  constructor(email: string) {
    super(`An account with ${email} already exists`);
  }
}

// The same message for an unknown email and a wrong password, so the response
// doesn't tell anyone which emails have accounts.
export class InvalidCredentialsError extends UnauthenticatedError {
  constructor() {
    super('The email or password is wrong');
  }
}

export class InvalidTokenError extends UnauthenticatedError {
  constructor() {
    super('The access token is invalid or has expired');
  }
}
