// Server only. Who may open the admin page, checked against the signed-in user's verified email.
const ADMIN_EMAILS = ["jakestevemartin@gmail.com"];

export function isAdminClaims(claims: unknown): boolean {
  const c = (claims ?? {}) as { email?: unknown };
  return typeof c.email === "string" && ADMIN_EMAILS.includes(c.email.trim().toLowerCase());
}
