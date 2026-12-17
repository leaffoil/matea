export function safeNext(next: string | null): string {
  if (!next) return '/admin'
  // Must equal /admin or start with /admin/
  if (next === '/admin') return '/admin'
  if (!next.startsWith('/admin/')) return '/admin'
  // Contains no backslash
  if (next.includes('\\')) return '/admin'
  // Does not start with //
  if (next.startsWith('//')) return '/admin'
  // Contains no ://
  if (next.includes('://')) return '/admin'
  // Never bounce back to the login page (or under it) after signing in.
  if (
    next === '/admin/login' ||
    next.startsWith('/admin/login?') ||
    next.startsWith('/admin/login/')
  ) {
    return '/admin'
  }
  // URLSearchParams already decodes; accept it
  return next
}
