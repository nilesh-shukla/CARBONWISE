// Mirrors auth.ValidatePasswordPolicy in backend/go-service/internal/auth/auth.go.
// The Go API is the authority; this only gives instant feedback while typing.
export const MIN_PASSWORD_CHARS = 8
export const MAX_PASSWORD_BYTES = 128

export type PasswordRule = { id: string; label: string; test: (password: string) => boolean }

export const passwordRules: PasswordRule[] = [
  { id: 'length', label: `At least ${MIN_PASSWORD_CHARS} characters`, test: (p) => [...p].length >= MIN_PASSWORD_CHARS },
  { id: 'upper', label: 'One uppercase letter', test: (p) => /\p{Lu}/u.test(p) },
  { id: 'number', label: 'One number', test: (p) => /\p{Nd}/u.test(p) },
  { id: 'special', label: 'One special character (e.g. ! @ # $)', test: (p) => /[^\p{L}\p{Nd}\s]/u.test(p) },
]

export function passwordMeetsPolicy(password: string): boolean {
  return passwordRules.every((rule) => rule.test(password)) && new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES
}
