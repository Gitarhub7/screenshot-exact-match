/**
 * Admin detection for the UI only. Writes are enforced by RLS in the database,
 * which reads the same `profiles.is_admin` flag.
 */
export function isAdminProfile(profile: object | null | undefined): boolean {
  return Boolean(profile && (profile as { is_admin?: unknown }).is_admin === true);
}
