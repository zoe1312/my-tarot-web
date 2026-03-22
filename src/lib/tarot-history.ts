export const TAROT_READINGS_STORAGE_KEY = "tarot-celestial-readings-v1";

export type ReadingCards = {
  past: string;
  present: string;
  future: string;
};

export type TarotReadingRecord = {
  id: string;
  timestamp: number;
  query: string;
  cards: ReadingCards;
  summary: string;
  fullReading: string;
};

export function loadReadings(): TarotReadingRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(TAROT_READINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecord);
  } catch {
    return [];
  }
}

function isValidRecord(x: unknown): x is TarotReadingRecord {
  if (!x || typeof x !== "object") return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    typeof r.timestamp === "number" &&
    typeof r.query === "string" &&
    typeof r.summary === "string" &&
    typeof r.fullReading === "string" &&
    r.cards !== null &&
    typeof r.cards === "object" &&
    typeof (r.cards as ReadingCards).past === "string" &&
    typeof (r.cards as ReadingCards).present === "string" &&
    typeof (r.cards as ReadingCards).future === "string"
  );
}

export function persistReadings(readings: TarotReadingRecord[]) {
  if (typeof window === "undefined") return;
  const capped = readings.slice(0, 200);
  localStorage.setItem(TAROT_READINGS_STORAGE_KEY, JSON.stringify(capped));
}

export function appendReading(record: TarotReadingRecord): TarotReadingRecord[] {
  const list = loadReadings();
  const next = [record, ...list];
  persistReadings(next);
  return next;
}

export function makeSummary(fullReading: string, maxLen = 200): string {
  const trimmed = fullReading.trim();
  if (!trimmed) return "";
  const firstPara = (trimmed.split(/\n{2,}/)[0] ?? trimmed).replace(/\s+/g, " ");
  if (firstPara.length <= maxLen) return firstPara;
  return `${firstPara.slice(0, maxLen)}…`;
}

export function filterLast30Days(readings: TarotReadingRecord[]): TarotReadingRecord[] {
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  return readings.filter((r) => r.timestamp >= cutoff);
}
