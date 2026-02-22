export type NormalizedQuestionOption = {
  key: string;
  value: string;
};

const KEY_ORDER = ["a", "b", "c", "d"] as const;

export function normalizeOptionKey(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s) return null;

  // Old format might store index (0-3)
  if (/^[0-3]$/.test(s)) return String.fromCharCode(97 + Number(s));

  // Key format (a-d / A-D)
  if (/^[a-d]$/i.test(s)) return s.toLowerCase();

  return s;
}

export function normalizeQuestionOptions(options: unknown): NormalizedQuestionOption[] {
  if (options === null || options === undefined) return [];

  // Sometimes JSON might be stored as a string
  let raw: unknown = options;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];

    if (
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith("{") && trimmed.endsWith("}"))
    ) {
      try {
        raw = JSON.parse(trimmed);
      } catch {
        return [];
      }
    } else {
      return [];
    }
  }

  // Array formats
  if (Array.isArray(raw)) {
    if (raw.length === 0) return [];

    const first = raw[0] as unknown;
    // Already [{key,value}] format
    if (
      first &&
      typeof first === "object" &&
      "key" in (first as any) &&
      "value" in (first as any)
    ) {
      return (raw as any[])
        .map((o) => {
          const key = normalizeOptionKey(o?.key) ?? String(o?.key ?? "").toLowerCase();
          const value = String(o?.value ?? "").trim();
          return { key, value };
        })
        .filter((o) => KEY_ORDER.includes(o.key as any) && o.value.length > 0);
    }

    // Array of strings
    return (raw as any[])
      .map((o, index) => {
        const key = KEY_ORDER[index] ?? String.fromCharCode(97 + index);
        const value = String(o ?? "").trim();
        return { key, value };
      })
      .filter((o) => KEY_ORDER.includes(o.key as any) && o.value.length > 0)
      .slice(0, 4);
  }

  // Object formats like {a: "...", b: "..."} or {A: "..."}
  if (typeof raw === "object" && raw) {
    const rec = raw as Record<string, unknown>;
    return KEY_ORDER
      .map((k) => {
        const v = rec[k] ?? rec[k.toUpperCase()];
        if (v === null || v === undefined) return null;
        const value = String(v).trim();
        if (!value) return null;
        return { key: k, value };
      })
      .filter(Boolean) as NormalizedQuestionOption[];
  }

  return [];
}

export function isCorrectAnswer(userAnswer: unknown, correctAnswer: unknown, options: unknown): boolean {
  if (userAnswer === null || userAnswer === undefined) return false;
  const uaRaw = String(userAnswer).trim();
  if (!uaRaw) return false;

  const caRaw = correctAnswer === null || correctAnswer === undefined ? "" : String(correctAnswer).trim();
  if (caRaw && uaRaw === caRaw) return true;

  const uaKey = normalizeOptionKey(userAnswer);
  const caKey = normalizeOptionKey(correctAnswer);
  const opts = normalizeQuestionOptions(options);

  // If both are keys (a-d), compare keys
  if (uaKey && caKey && /^[a-d]$/.test(uaKey) && /^[a-d]$/.test(caKey)) {
    if (uaKey === caKey) return true;
    const correctOpt = opts.find((o) => o.key === caKey);
    return !!correctOpt && uaRaw === correctOpt.value;
  }

  // If correctAnswer is a key but userAnswer stored as value
  if (caKey && /^[a-d]$/.test(caKey)) {
    const correctOpt = opts.find((o) => o.key === caKey);
    if (correctOpt && uaRaw === correctOpt.value) return true;
  }

  return false;
}
