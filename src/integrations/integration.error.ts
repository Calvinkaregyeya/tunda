// Errors from the integrations layer: something from outside the app, like an
// uploaded file, that the app can't use. They aren't business rules, so they
// aren't domain errors. IntegrationErrorFilter turns them into HTTP responses.
export abstract class IntegrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
