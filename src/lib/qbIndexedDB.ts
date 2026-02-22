// IndexedDB utility for offline caching (QB + User Access Data + Auth Session)
const DB_NAME = "EduForgeDB";
// v4: questions are stored per (typeId, questionId) so multi-type linked questions don't overwrite each other.
const DB_VERSION = 4;

export interface CachedQuestion {
  id: string;
  question_text: string;
  options: any;
  correct_answer: string;
  explanation: string | null;
  is_latex: boolean;
  difficulty: string;
  subject_id: string | null;
  paper_id: string | null;
  unit_id: string | null;
  question_bank_type_id: string | null;
  image_url: string | null;
}

export interface CachedSubject {
  id: string;
  name: string;
  question_bank_type_id: string | null;
}

export interface CachedPaper {
  id: string;
  name: string;
  subject_id: string;
  question_bank_type_id: string | null;
}

export interface CachedUnit {
  id: string;
  name: string;
  paper_id: string;
  question_bank_type_id: string | null;
}

export interface CacheMeta {
  typeId: string;
  typeName?: string;
  downloadedAt: number;
  questionCount: number;
  expiresAt: number;
}

// User access data types
export interface CachedEnrollment {
  id: string;
  course_id: string;
  course_name: string;
  course_slug: string;
}

export interface CachedATCCourse {
  id: string;
  name: string;
  slug: string;
}

export interface CachedQBAccess {
  id: string;
  name: string;
  slug: string;
}

export interface UserAccessMeta {
  userId: string;
  cachedAt: number;
  expiresAt: number;
}

// Auth session type for IndexedDB
export interface CachedAuthSession {
  id: string; // Always "current" - single session
  userId: string;
  email: string | null;
  fullName: string | null;
  profilePhotoUrl: string | null;
  unicodeId: string | null;
  rollNumber: string | null;
  roles: string[];
  isAdmin: boolean;
  isModerator: boolean;
  cachedAt: number;
  expiresAt: number;
}

const CACHE_VALIDITY_DAYS = 30;
const USER_ACCESS_VALIDITY_DAYS = 7;
const AUTH_SESSION_VALIDITY_DAYS = 7;

class QBIndexedDB {
  private db: IDBDatabase | null = null;

  async init(): Promise<IDBDatabase> {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Note: keyPath of an existing object store cannot be changed.
        // We keep legacy "questions" store (keyPath: id) for backward compatibility,
        // and introduce a new store that keys by type+question.
        if (!db.objectStoreNames.contains("questions_by_type")) {
          const questionsByType = db.createObjectStore("questions_by_type", { keyPath: "cache_id" });
          questionsByType.createIndex("type_id", "question_bank_type_id", { unique: false });
          questionsByType.createIndex("question_id", "id", { unique: false });
          questionsByType.createIndex("subject_id", "subject_id", { unique: false });
          questionsByType.createIndex("paper_id", "paper_id", { unique: false });
          questionsByType.createIndex("unit_id", "unit_id", { unique: false });
          questionsByType.createIndex("difficulty", "difficulty", { unique: false });

          // Best-effort migration from legacy store -> new store (if legacy exists)
          // This will preserve whatever is currently in legacy (note: legacy couldn't represent multi-type duplicates).
          try {
            const tx = (event.target as IDBOpenDBRequest).transaction;
            if (tx && db.objectStoreNames.contains("questions")) {
              const legacy = tx.objectStore("questions");
              const target = tx.objectStore("questions_by_type");
              legacy.openCursor().onsuccess = (e) => {
                const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
                if (!cursor) return;
                const value = cursor.value as CachedQuestion & { cache_id?: string };
                if (value?.id && value?.question_bank_type_id) {
                  target.put({
                    ...value,
                    cache_id: `${value.question_bank_type_id}:${value.id}`,
                  });
                }
                cursor.continue();
              };
            }
          } catch {
            // ignore migration errors
          }
        }

        // Questions store with indexes
        if (!db.objectStoreNames.contains("questions")) {
          const questionsStore = db.createObjectStore("questions", { keyPath: "id" });
          questionsStore.createIndex("type_id", "question_bank_type_id", { unique: false });
          questionsStore.createIndex("subject_id", "subject_id", { unique: false });
          questionsStore.createIndex("paper_id", "paper_id", { unique: false });
          questionsStore.createIndex("unit_id", "unit_id", { unique: false });
          questionsStore.createIndex("difficulty", "difficulty", { unique: false });
        }

        // Subjects store
        if (!db.objectStoreNames.contains("subjects")) {
          const subjectsStore = db.createObjectStore("subjects", { keyPath: "id" });
          subjectsStore.createIndex("type_id", "question_bank_type_id", { unique: false });
        }

        // Papers store
        if (!db.objectStoreNames.contains("papers")) {
          const papersStore = db.createObjectStore("papers", { keyPath: "id" });
          papersStore.createIndex("type_id", "question_bank_type_id", { unique: false });
          papersStore.createIndex("subject_id", "subject_id", { unique: false });
        }

        // Units store
        if (!db.objectStoreNames.contains("units")) {
          const unitsStore = db.createObjectStore("units", { keyPath: "id" });
          unitsStore.createIndex("type_id", "question_bank_type_id", { unique: false });
          unitsStore.createIndex("paper_id", "paper_id", { unique: false });
        }

        // Cache metadata store
        if (!db.objectStoreNames.contains("cache_meta")) {
          db.createObjectStore("cache_meta", { keyPath: "typeId" });
        }

        // User enrollments store
        if (!db.objectStoreNames.contains("enrollments")) {
          const enrollmentsStore = db.createObjectStore("enrollments", { keyPath: "id" });
          enrollmentsStore.createIndex("course_id", "course_id", { unique: false });
        }

        // ATC courses store
        if (!db.objectStoreNames.contains("atc_courses")) {
          db.createObjectStore("atc_courses", { keyPath: "id" });
        }

        // QB access store
        if (!db.objectStoreNames.contains("qb_access")) {
          db.createObjectStore("qb_access", { keyPath: "id" });
        }

        // User access meta store
        if (!db.objectStoreNames.contains("user_access_meta")) {
          db.createObjectStore("user_access_meta", { keyPath: "userId" });
        }

        // Auth session store (single session)
        if (!db.objectStoreNames.contains("auth_session")) {
          db.createObjectStore("auth_session", { keyPath: "id" });
        }
      };
    });
  }

  async getCacheMeta(typeId: string): Promise<CacheMeta | null> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("cache_meta", "readonly");
      const store = transaction.objectStore("cache_meta");
      const request = store.get(typeId);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  }

  async setCacheMeta(meta: CacheMeta): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("cache_meta", "readwrite");
      const store = transaction.objectStore("cache_meta");
      const request = store.put(meta);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async isCacheValid(typeId: string): Promise<boolean> {
    const meta = await this.getCacheMeta(typeId);
    if (!meta) return false;
    return Date.now() < meta.expiresAt;
  }

  async saveQuestions(questions: CachedQuestion[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      // Prefer the new store (supports same question across multiple types)
      const storeNames: string[] = [];
      if (db.objectStoreNames.contains("questions_by_type")) storeNames.push("questions_by_type");
      // Keep legacy store updated as well (best-effort) for older code paths.
      if (db.objectStoreNames.contains("questions")) storeNames.push("questions");

      const transaction = db.transaction(storeNames as any, "readwrite");
      const storeByType = storeNames.includes("questions_by_type")
        ? transaction.objectStore("questions_by_type")
        : null;
      const legacyStore = storeNames.includes("questions") ? transaction.objectStore("questions") : null;

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      questions.forEach((q) => {
        // Ensure cache_id exists for the per-type store
        const typeId = q.question_bank_type_id;
        if (storeByType && typeId && q.id) {
          storeByType.put({
            ...(q as any),
            cache_id: `${typeId}:${q.id}`,
          });
        }

        // Legacy store can't represent multi-type duplicates; keep it as a fallback
        if (legacyStore) legacyStore.put(q);
      });
    });
  }

  async saveSubjects(subjects: CachedSubject[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("subjects", "readwrite");
      const store = transaction.objectStore("subjects");

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      subjects.forEach((s) => store.put(s));
    });
  }

  async savePapers(papers: CachedPaper[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("papers", "readwrite");
      const store = transaction.objectStore("papers");

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      papers.forEach((p) => store.put(p));
    });
  }

  async saveUnits(units: CachedUnit[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("units", "readwrite");
      const store = transaction.objectStore("units");

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      units.forEach((u) => store.put(u));
    });
  }

  async getQuestionsByType(typeId: string): Promise<CachedQuestion[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      // Prefer new store
      if (db.objectStoreNames.contains("questions_by_type")) {
        const transaction = db.transaction("questions_by_type", "readonly");
        const store = transaction.objectStore("questions_by_type");
        const index = store.index("type_id");
        const request = index.getAll(typeId);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          // Strip cache_id before returning (UI expects the original question shape)
          const rows = (request.result || []) as Array<CachedQuestion & { cache_id?: string }>;
          resolve(rows.map(({ cache_id, ...rest }) => rest));
        };
        return;
      }

      // Legacy fallback
      const transaction = db.transaction("questions", "readonly");
      const store = transaction.objectStore("questions");
      const index = store.index("type_id");
      const request = index.getAll(typeId);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  async getSubjectsByType(typeId: string): Promise<CachedSubject[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("subjects", "readonly");
      const store = transaction.objectStore("subjects");
      const index = store.index("type_id");
      const request = index.getAll(typeId);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  async getPapersByType(typeId: string): Promise<CachedPaper[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("papers", "readonly");
      const store = transaction.objectStore("papers");
      const index = store.index("type_id");
      const request = index.getAll(typeId);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  async getUnitsByType(typeId: string): Promise<CachedUnit[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("units", "readonly");
      const store = transaction.objectStore("units");
      const index = store.index("type_id");
      const request = index.getAll(typeId);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  async clearCacheForType(typeId: string): Promise<void> {
    const db = await this.init();

    // Delete questions for this type
    const questions = await this.getQuestionsByType(typeId);
    const subjects = await this.getSubjectsByType(typeId);
    const papers = await this.getPapersByType(typeId);
    const units = await this.getUnitsByType(typeId);

    return new Promise((resolve, reject) => {
      const storeNames: string[] = ["subjects", "papers", "units", "cache_meta"];
      if (db.objectStoreNames.contains("questions_by_type")) storeNames.unshift("questions_by_type");
      if (db.objectStoreNames.contains("questions")) storeNames.unshift("questions");

      const transaction = db.transaction(storeNames as any, "readwrite");

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      const legacyQuestionsStore = db.objectStoreNames.contains("questions")
        ? transaction.objectStore("questions")
        : null;
      const questionsByTypeStore = db.objectStoreNames.contains("questions_by_type")
        ? transaction.objectStore("questions_by_type")
        : null;
      const subjectsStore = transaction.objectStore("subjects");
      const papersStore = transaction.objectStore("papers");
      const unitsStore = transaction.objectStore("units");
      const metaStore = transaction.objectStore("cache_meta");

      questions.forEach((q) => {
        if (questionsByTypeStore) {
          questionsByTypeStore.delete(`${typeId}:${q.id}`);
        }
        // Best-effort: also clear legacy store entries that match this type
        if (legacyQuestionsStore) {
          legacyQuestionsStore.delete(q.id);
        }
      });
      subjects.forEach((s) => subjectsStore.delete(s.id));
      papers.forEach((p) => papersStore.delete(p.id));
      units.forEach((u) => unitsStore.delete(u.id));
      metaStore.delete(typeId);
    });
  }

  async clearAllCache(): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const storeNames: string[] = ["subjects", "papers", "units", "cache_meta"];
      if (db.objectStoreNames.contains("questions_by_type")) storeNames.unshift("questions_by_type");
      if (db.objectStoreNames.contains("questions")) storeNames.unshift("questions");

      const transaction = db.transaction(storeNames as any, "readwrite");

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      if (db.objectStoreNames.contains("questions_by_type")) {
        transaction.objectStore("questions_by_type").clear();
      }
      if (db.objectStoreNames.contains("questions")) {
        transaction.objectStore("questions").clear();
      }
      transaction.objectStore("subjects").clear();
      transaction.objectStore("papers").clear();
      transaction.objectStore("units").clear();
      transaction.objectStore("cache_meta").clear();
    });
  }

  getExpiryDate(): number {
    return Date.now() + CACHE_VALIDITY_DAYS * 24 * 60 * 60 * 1000;
  }

  getUserAccessExpiryDate(): number {
    return Date.now() + USER_ACCESS_VALIDITY_DAYS * 24 * 60 * 60 * 1000;
  }

  // User access methods
  async saveUserAccessMeta(userId: string): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("user_access_meta", "readwrite");
      const store = transaction.objectStore("user_access_meta");
      const meta: UserAccessMeta = {
        userId,
        cachedAt: Date.now(),
        expiresAt: this.getUserAccessExpiryDate(),
      };
      const request = store.put(meta);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async getUserAccessMeta(userId: string): Promise<UserAccessMeta | null> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("user_access_meta", "readonly");
      const store = transaction.objectStore("user_access_meta");
      const request = store.get(userId);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  }

  async isUserAccessCacheValid(userId: string): Promise<boolean> {
    const meta = await this.getUserAccessMeta(userId);
    if (!meta) return false;
    return Date.now() < meta.expiresAt;
  }

  // Enrollment methods
  async saveEnrollments(enrollments: CachedEnrollment[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("enrollments", "readwrite");
      const store = transaction.objectStore("enrollments");
      // Clear existing first
      store.clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      enrollments.forEach((e) => store.put(e));
    });
  }

  async getEnrollments(): Promise<CachedEnrollment[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("enrollments", "readonly");
      const store = transaction.objectStore("enrollments");
      const request = store.getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  // ATC courses methods
  async saveATCCourses(courses: CachedATCCourse[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("atc_courses", "readwrite");
      const store = transaction.objectStore("atc_courses");
      store.clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      courses.forEach((c) => store.put(c));
    });
  }

  async getATCCourses(): Promise<CachedATCCourse[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("atc_courses", "readonly");
      const store = transaction.objectStore("atc_courses");
      const request = store.getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  // QB access methods
  async saveQBAccess(qbTypes: CachedQBAccess[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("qb_access", "readwrite");
      const store = transaction.objectStore("qb_access");
      store.clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      qbTypes.forEach((t) => store.put(t));
    });
  }

  async getQBAccess(): Promise<CachedQBAccess[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("qb_access", "readonly");
      const store = transaction.objectStore("qb_access");
      const request = store.getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  async clearUserAccessCache(): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(
        ["enrollments", "atc_courses", "qb_access", "user_access_meta"],
        "readwrite"
      );
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore("enrollments").clear();
      transaction.objectStore("atc_courses").clear();
      transaction.objectStore("qb_access").clear();
      transaction.objectStore("user_access_meta").clear();
    });
  }

  // Auth session methods
  getAuthSessionExpiryDate(): number {
    return Date.now() + AUTH_SESSION_VALIDITY_DAYS * 24 * 60 * 60 * 1000;
  }

  async saveAuthSession(session: Omit<CachedAuthSession, "id" | "cachedAt" | "expiresAt">): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("auth_session", "readwrite");
      const store = transaction.objectStore("auth_session");
      const fullSession: CachedAuthSession = {
        ...session,
        id: "current",
        cachedAt: Date.now(),
        expiresAt: this.getAuthSessionExpiryDate(),
      };
      const request = store.put(fullSession);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async getAuthSession(): Promise<CachedAuthSession | null> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("auth_session", "readonly");
      const store = transaction.objectStore("auth_session");
      const request = store.get("current");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const session = request.result as CachedAuthSession | undefined;
        if (!session) {
          resolve(null);
          return;
        }
        // Check if session is still valid
        if (Date.now() > session.expiresAt) {
          this.clearAuthSession();
          resolve(null);
          return;
        }
        resolve(session);
      };
    });
  }

  async clearAuthSession(): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("auth_session", "readwrite");
      const store = transaction.objectStore("auth_session");
      const request = store.delete("current");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async isAuthSessionValid(): Promise<boolean> {
    const session = await this.getAuthSession();
    return session !== null && Date.now() < session.expiresAt;
  }

  // Clear all caches including auth
  async clearAllCachesIncludingAuth(): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(
        [
          // QB caches
          ...(db.objectStoreNames.contains("questions_by_type") ? ["questions_by_type"] : []),
          ...(db.objectStoreNames.contains("questions") ? ["questions"] : []),
          "subjects",
          "papers",
          "units",
          "cache_meta",
          // access caches
          "enrollments",
          "atc_courses",
          "qb_access",
          "user_access_meta",
          // auth
          "auth_session",
        ],
        "readwrite"
      );
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);

      if (db.objectStoreNames.contains("questions_by_type")) {
        transaction.objectStore("questions_by_type").clear();
      }
      if (db.objectStoreNames.contains("questions")) {
        transaction.objectStore("questions").clear();
      }
      transaction.objectStore("subjects").clear();
      transaction.objectStore("papers").clear();
      transaction.objectStore("units").clear();
      transaction.objectStore("cache_meta").clear();
      transaction.objectStore("enrollments").clear();
      transaction.objectStore("atc_courses").clear();
      transaction.objectStore("qb_access").clear();
      transaction.objectStore("user_access_meta").clear();
      transaction.objectStore("auth_session").clear();
    });
  }
}

export const qbIndexedDB = new QBIndexedDB();
