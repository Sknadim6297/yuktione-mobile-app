let verifiedEmail: string | null = null;

export function rememberVerifiedProfessionalEmail(email: string): void {
  verifiedEmail = email.trim().toLowerCase();
}

export function takeVerifiedProfessionalEmail(): string | null {
  const value = verifiedEmail;
  verifiedEmail = null;
  return value;
}

export function peekVerifiedProfessionalEmail(): string | null {
  return verifiedEmail;
}
