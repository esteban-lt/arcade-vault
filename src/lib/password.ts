// Mirrors Supabase Auth: minimum length 8, lowercase + uppercase + digits + symbols.
export const PASSWORD_RULES = { minLength: 8 } as const;

// Same symbol set Supabase Auth accepts; any other character doesn't count as a symbol.
const PASSWORD_SYMBOLS = "!@#$%^&*()_+-=[]{};':\"|<>?,./`~";

export function isStrongPassword(password: string): boolean {
  return (
    password.length >= PASSWORD_RULES.minLength &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    [...password].some((char) => PASSWORD_SYMBOLS.includes(char))
  );
}
