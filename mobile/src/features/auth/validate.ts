/** What is wrong with what was typed, or null when it can be sent. */
export const emailProblem = (email: string): string | null => (/^\S+@\S+\.\S+$/.test(email.trim()) ? null : "Enter a valid email address.");

export const passwordProblem = (password: string, again?: string): string | null =>
  password.length < 8 ? "Use a password with at least 8 characters." : again !== undefined && again !== password ? "The two passwords don’t match." : null;
