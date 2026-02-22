# Memory: features/question-bank/offline-capability-strategy
Updated: now

The offline capability system is built around IndexedDB (via qbIndexedDB.ts) for comprehensive PWA offline support:

## Data Stores (DB Version 3):
- **questions, subjects, papers, units, cache_meta**: Question Bank data with 30-day validity
- **enrollments**: User's enrolled courses with course names/slugs
- **atc_courses**: ATC-enabled courses user has access to
- **qb_access**: Question Bank types user can access
- **user_access_meta**: User access data metadata with 7-day validity
- **auth_session**: Complete auth session for PWA offline (7-day validity)

## Session Persistence:
- Auth session saved to both localStorage (quick sync access) and IndexedDB (PWA support)
- Session includes: userId, email, fullName, profilePhotoUrl, unicodeId, rollNumber, roles, isAdmin, isModerator
- 7-day validity period; automatically clears on logout or expiry

## Offline Navigation:
- MobileBottomNav uses `cachedSession` when `user` is null but cached session exists
- useATCAccess and useQuestionBankAccess hooks check cached data when offline
- Navigation items dynamically appear based on cached access data

## Caching Flow:
1. On login/profile load: Save auth session + fetch & cache access data (enrollments, ATC, QB access)
2. On offline detection: Hooks return cached data from IndexedDB
3. On logout: Clear all cached data from both localStorage and IndexedDB
4. On 7-day expiry: Auto-refresh on next online access
