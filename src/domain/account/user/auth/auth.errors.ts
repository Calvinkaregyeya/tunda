import { UnauthenticatedError } from '../../../domain.error';

// The same message for an unknown phone and a wrong password, so the response
// doesn't tell anyone which numbers have users.
export class InvalidCredentialsError extends UnauthenticatedError {
  constructor() {
    super('The phone number or password is wrong');
  }
}

export class InvalidTokenError extends UnauthenticatedError {
  constructor() {
    super('The access token is invalid or has expired');
  }
}
