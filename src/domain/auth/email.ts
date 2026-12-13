// Emails are stored and looked up lower-cased, so one address is one account.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
