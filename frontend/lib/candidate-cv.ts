export function candidateCvSource(candidateId: string, storedPath: string | null): string | null {
  if (!storedPath?.trim()) return null;
  const path = storedPath.startsWith("/") ? storedPath : `/${storedPath}`;
  // Keep existing seeded PDFs in frontend/public working; uploaded owner-scoped files live at backend.
  if (/^\/uploads\/cv\/[a-z0-9][a-z0-9._-]*\.pdf$/i.test(path)) return path;
  return `/api/backend/admin/candidates/${candidateId}/cv`;
}
