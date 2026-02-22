/**
 * New unified URL structure:
 * - Exam: /courses/{coursename}/exams/{examtype}/{examslug}?status=live|practice
 * - Results: /courses/{coursename}/exams/{examtype}/{examslug}/results?status=live|practice&view=leaderboard|answer|details
 */

/**
 * Generate exam URL based on exam type
 */
export const getExamUrl = (
  courseSlug: string,
  examSlug: string,
  examType: string,
  options?: { practice?: boolean; retake?: boolean }
): string => {
  const isPractice = options?.practice || options?.retake;
  
  // Determine status based on practice flag and exam type
  const status = isPractice ? 'practice' : 
    (examType === 'live' || examType === 'test') ? 'live' : 'practice';
  
  return `/courses/${courseSlug}/exams/${examType}/${examSlug}?status=${status}`;
};

/**
 * Generate exam results URL based on exam type
 */
export const getExamResultsUrl = (
  courseSlug: string,
  examSlug: string,
  examType: string
): string => {
  const status = examType === 'practice' ? 'practice' : 'live';
  return `/courses/${courseSlug}/exams/${examType}/${examSlug}/results?status=${status}`;
};

/**
 * Generate direct leaderboard URL for an exam
 */
export const getExamLeaderboardUrl = (
  courseSlug: string,
  examSlug: string,
  examType: string
): string => {
  const status = examType === 'practice' ? 'practice' : 'live';
  return `/courses/${courseSlug}/exams/${examType}/${examSlug}/results?status=${status}&view=leaderboard`;
};

/**
 * Generate direct answer review URL for an exam
 */
export const getExamAnswerUrl = (
  courseSlug: string,
  examSlug: string,
  examType: string
): string => {
  const status = examType === 'practice' ? 'practice' : 'live';
  return `/courses/${courseSlug}/exams/${examType}/${examSlug}/results?status=${status}&view=answer`;
};
