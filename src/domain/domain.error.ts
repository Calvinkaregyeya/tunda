// Errors the domain raises. They say what went wrong in business terms; the web
// layer (DomainErrorFilter) decides which HTTP status each kind becomes.
export type DomainErrorKind = 'not_found' | 'conflict' | 'invalid' | 'unauthenticated';

export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export abstract class NotFoundError extends DomainError {
  readonly kind = 'not_found';
}

export abstract class ConflictError extends DomainError {
  readonly kind = 'conflict';
}

export abstract class InvalidError extends DomainError {
  readonly kind = 'invalid';
}

// The caller couldn't be identified: wrong credentials, or a missing or bad token.
export abstract class UnauthenticatedError extends DomainError {
  readonly kind = 'unauthenticated';
}
