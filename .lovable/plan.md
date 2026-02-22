

# Exam System Audit - Bugs and Improvements Found

After a comprehensive review of the entire exam system, I identified the following issues and improvements:

---

## Bugs Found

### 1. TestExamPage uses `.maybeSingle()` for unsubmitted attempts (CRITICAL)
**File:** `src/pages/TestExamPage.tsx` (line 203)

The TestExamPage still uses `.maybeSingle()` when fetching unsubmitted attempts, which throws an error if multiple unsubmitted rows exist (race condition). ExamPage was already fixed to use `.limit(1)` + `order()`, but TestExamPage was missed.

**Fix:** Replace `.maybeSingle()` with `.order("created_at", { ascending: false }).limit(1)` and use `data?.[0]` pattern, matching ExamPage.

---

### 2. TestExamPage doesn't handle expired unsubmitted attempts
**File:** `src/pages/TestExamPage.tsx` (lines 207-228)

When resuming an existing unsubmitted attempt, there's no check whether the attempt's time has expired. If a user returns after the timer ran out, they'll see a broken exam page with 0 time remaining instead of auto-submitting the expired attempt and starting fresh.

**Fix:** Add the same expired-attempt auto-submit logic that ExamPage has (lines 469-516).

---

### 3. ExamPortal fetches ranks in a loop - N+1 query problem (PERFORMANCE)
**File:** `src/pages/ExamPortal.tsx` (lines 202-220)

For every submitted attempt, a separate DB query fetches all scores to calculate rank. With 20+ attempts, this creates 20+ sequential DB calls, significantly slowing down ExamPortal load.

**Fix:** Either remove per-attempt ranking from the portal (show only on results page) or batch-fetch ranks for all exams in one query.

---

### 4. Realtime sync `handleRealtimeUpdate` has stale closure
**File:** `src/hooks/useExamRealtime.ts` (line 74)

`handleRealtimeUpdate` depends on `currentAnswers` which creates a new callback reference on every answer change. This causes the realtime channel to unsubscribe/resubscribe on every keystroke, which is wasteful and can cause missed updates.

**Fix:** Use a ref for `currentAnswers` inside the callback to avoid dependency churn.

---

### 5. `submitExamInternal` in ExamPage always redirects with `status=live`
**File:** `src/pages/ExamPage.tsx` (line 217)

After submitting, the redirect URL is hardcoded to `?status=live` regardless of whether it's a practice exam. Practice exam submissions should redirect with `?status=practice`.

**Fix:** Use `isPracticeMode ? 'practice' : 'live'` for the status parameter.

---

### 6. RunningExamBanner uses `window.location.pathname` instead of React Router
**File:** `src/components/exam/RunningExamBanner.tsx` (line 78)

Using `window.location.pathname` doesn't re-evaluate on React Router navigation (SPA). The banner may incorrectly show/hide when navigating between pages without a full page reload.

**Fix:** Use `useLocation()` from react-router-dom instead.

---

## Improvements

### 7. No network error handling during exam submission
**Files:** `ExamPage.tsx`, `ExamFormatSequential.tsx`

If the network drops during `submitExam`, the user gets a toast error but the exam state is left in limbo. The `isSubmittingRef` stays true, timers are cleared, and the user can't retry.

**Fix:** Add retry logic - reset `isSubmittingRef` on failure and restart timers so the user can try again. if live exam then auto submit when the timing end okay .. 

---

### 8. Answer save in `handleAnswerChange` doesn't handle failures
**Files:** `ExamPage.tsx` (line 780), `ExamFormatSequential.tsx`

When the immediate DB save fails (network issue), the answer is locked locally but not persisted. The user thinks the answer is saved but it may be lost.

**Fix:** Add `.catch()` handler that shows a warning toast and optionally unlocks the answer if save fails.

---

### 9. TestExamPage doesn't restore locked answers on resume
**File:** `src/pages/TestExamPage.tsx` (lines 207-224)

When resuming an existing attempt, ExamPage correctly restores locked answers from the existing answers, but TestExamPage doesn't set `lockedAnswers` at all. This means resumed answers can be changed, breaking the one-time-answer rule.

**Fix:** TestExamPage should pass locked answer state to `ExamFormatSequential`, or `ExamFormatSequential` should handle it internally (which it already does in its own `useState` initializer - so this may be fine, but needs verification).

---

## Summary Table

| # | Type | Severity | File |
|---|------|----------|------|
| 1 | Bug | Critical | TestExamPage.tsx - `.maybeSingle()` crash |
| 2 | Bug | High | TestExamPage.tsx - no expired attempt handling |
| 3 | Bug | Medium | ExamPortal.tsx - N+1 rank queries |
| 4 | Bug | Low | useExamRealtime.ts - stale closure |
| 5 | Bug | Medium | ExamPage.tsx - wrong redirect status |
| 6 | Bug | Low | RunningExamBanner.tsx - non-reactive path check |
| 7 | Improvement | Medium | Submission retry on network failure |
| 8 | Improvement | Medium | Answer save failure handling |
| 9 | Verify | Low | TestExamPage locked answers on resume |

---

## Implementation Plan

### Step 1: Fix TestExamPage critical bugs (#1, #2, #9)
- Replace `.maybeSingle()` with `.limit(1)` + `order()`
- Add expired attempt auto-submit + fresh attempt creation logic
- Verify locked answers pass-through to ExamFormatSequential

### Step 2: Fix redirect status (#5)
- Use `isPracticeMode` to determine the correct redirect status after submission

### Step 3: Fix RunningExamBanner (#6)
- Replace `window.location.pathname` with `useLocation().pathname`

### Step 4: Optimize ExamPortal performance (#3)
- Remove per-attempt rank loop; calculate ranks client-side from a single batch query

### Step 5: Fix realtime stale closure (#4)
- Use ref pattern for `currentAnswers` in `useExamStateSync`

### Step 6: Add error resilience (#7, #8)
- Add retry logic for failed submissions
- Add error handling for per-answer DB saves with user feedback

