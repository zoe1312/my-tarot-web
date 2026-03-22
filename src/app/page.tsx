"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { History, Loader2, Sparkles, X } from "lucide-react";
import { Playfair_Display } from "next/font/google";
import {
  appendReading,
  filterLast30Days,
  loadReadings,
  makeSummary,
  type TarotReadingRecord,
} from "@/lib/tarot-history";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const tarotDeck = [
  "The Fool",
  "The Magician",
  "The High Priestess",
  "The Empress",
  "The Emperor",
  "The Hierophant",
  "The Lovers",
  "The Chariot",
  "Strength",
  "The Hermit",
  "Wheel of Fortune",
  "Justice",
  "The Hanged Man",
  "Death",
  "Temperance",
  "The Devil",
  "The Tower",
  "The Star",
  "The Moon",
  "The Sun",
  "Judgement",
  "The World",
];

type Lang = "en" | "zh";

function pickThreeCards() {
  const copy = [...tarotDeck];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

function formatRecordDate(ts: number, lang: Lang) {
  return new Date(ts).toLocaleString(lang === "zh" ? "zh-CN" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const [query, setQuery] = useState("");
  const [tooltip, setTooltip] = useState("");
  const [revealedCards, setRevealedCards] = useState<string[]>([]);
  const [reading, setReading] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [readings, setReadings] = useState<TarotReadingRecord[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState("");
  const [reportLoading, setReportLoading] = useState(false);

  useEffect(() => {
    setReadings(loadReadings());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setReportOpen((open) => {
        if (open) return false;
        setDrawerOpen(false);
        return false;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (drawerOpen) {
      setReadings(loadReadings());
    }
  }, [drawerOpen]);

  const stars = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        top: `${(i * 37) % 100}%`,
        left: `${(i * 53) % 100}%`,
        size: 1 + (i % 3),
        delay: (i % 7) * 0.4,
        duration: 2.5 + (i % 5) * 0.7,
      })),
    [],
  );

  const goldDust = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        top: `${(i * 41) % 100}%`,
        left: `${(i * 61) % 100}%`,
        size: 1.5 + (i % 4) * 0.6,
        delay: (i % 9) * 0.35,
        duration: 3 + (i % 6) * 0.5,
      })),
    [],
  );

  const isZh = lang === "zh";
  const titleText = isZh ? "星辰指引：问你所惑" : "TAROT: ASK ME ANYTHING";
  const spreadLabels = isZh
    ? (["过去", "当下", "未来"] as const)
    : (["Past", "Present", "Future"] as const);
  const inputPlaceholder = isZh
    ? "请诉说你此刻的困惑..."
    : "Type your query or confusion here...";
  const tooltipText = isZh
    ? "请先说说你的故事..."
    : "Please tell me your story first...";
  const statusText = isZh
    ? "命运的丝线正在轻声回响..."
    : "The cards are speaking...";
  const idleText = isZh
    ? "静候你的提问，以及命运翻开的那一刻。"
    : "Awaiting your question and the turn of destiny.";
  const oracleTitle = isZh ? "命运低语" : "Oracle Whisper";

  const drawerTitle = isZh ? "往日启示" : "Past Readings";
  const generateReportLabel = isZh ? "生成星历月报" : "Generate Monthly Report";
  const privacyNote = isZh
    ? "所有数据仅保存在您的浏览器本地。"
    : "All data is stored locally in your browser.";
  const emptyHistoryText = isZh ? "暂无占卜记录" : "No readings yet.";
  const reportModalTitle = isZh
    ? "星历月报：命运的轨迹"
    : "MONTHLY CELESTIAL REPORT";
  const reportLoadingText = isZh
    ? "正在回溯星辰记忆..."
    : "Tracing the constellations of memory...";
  const noRecentReportText = isZh
    ? "近 30 天内没有可汇总的占卜记录。"
    : "No readings in the last 30 days to summarize.";
  const reportFailedText = isZh
    ? "月报暂时无法生成，请稍后再试。"
    : "The monthly report could not be generated. Please try again.";

  const applyRecord = useCallback((r: TarotReadingRecord) => {
    setQuery(r.query);
    setRevealedCards([r.cards.past, r.cards.present, r.cards.future]);
    setReading(r.fullReading);
    setDrawerOpen(false);
  }, []);

  const generateMonthlyReport = useCallback(async () => {
    const list = filterLast30Days(loadReadings());
    if (list.length === 0) {
      setTooltip(noRecentReportText);
      window.setTimeout(() => setTooltip(""), 2800);
      return;
    }
    setReportOpen(true);
    setReportText("");
    setReportLoading(true);
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: lang,
          records: list.map((r) => ({
            timestamp: r.timestamp,
            query: r.query,
            cards: r.cards,
            summary: r.summary,
          })),
        }),
      });
      if (!response.ok || !response.body) {
        throw new Error("report failed");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        accumulated += chunk;
        setReportText(accumulated);
      }
    } catch {
      setReportText(reportFailedText);
    } finally {
      setReportLoading(false);
    }
  }, [lang, noRecentReportText, reportFailedText]);

  const beginReading = async () => {
    const cleanQuery = query.trim();
    if (!cleanQuery) {
      setTooltip(tooltipText);
      window.setTimeout(() => setTooltip(""), 2200);
      return;
    }

    setTooltip("");
    setReading("");
    setIsLoading(true);

    const selected = pickThreeCards();
    setRevealedCards(selected);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: lang,
          query: cleanQuery,
          cards: {
            Past: selected[0],
            Present: selected[1],
            Future: selected[2],
          },
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Failed to stream reading.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        accumulated += chunk;
        setReading(accumulated);
      }

      if (accumulated.trim()) {
        const record: TarotReadingRecord = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          query: cleanQuery,
          cards: {
            past: selected[0],
            present: selected[1],
            future: selected[2],
          },
          summary: makeSummary(accumulated),
          fullReading: accumulated,
        };
        const next = appendReading(record);
        setReadings(next);
      }
    } catch {
      setReading(
        isZh
          ? "今夜帷幕轻颤，请稍后再试。"
          : "The veil is restless tonight. Please try again in a moment.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#020617] to-[#1e1b4b] text-slate-100">
      <div className="pointer-events-none absolute inset-0">
        {stars.map((star) => (
          <motion.span
            key={star.id}
            className="absolute rounded-full bg-indigo-100/80 shadow-[0_0_16px_rgba(165,180,252,0.7)]"
            style={{
              top: star.top,
              left: star.left,
              width: star.size,
              height: star.size,
            }}
            animate={{ opacity: [0.15, 0.9, 0.15], scale: [1, 1.6, 1] }}
            transition={{
              duration: star.duration,
              repeat: Number.POSITIVE_INFINITY,
              delay: star.delay,
            }}
          />
        ))}
      </div>

      {/* History drawer toggle */}
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="fixed left-4 top-1/2 z-40 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-indigo-200/35 bg-white/10 text-indigo-100 shadow-[0_8px_30px_rgba(30,41,59,0.4)] backdrop-blur-md transition hover:bg-white/20 md:left-6"
        aria-label={drawerTitle}
      >
        <History className="h-5 w-5" />
      </button>

      <AnimatePresence>
        {drawerOpen ? (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-sm"
              aria-label="Close overlay"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label={drawerTitle}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="fixed inset-y-0 left-0 z-50 flex w-[min(100%,20rem)] flex-col border-r border-indigo-200/25 bg-slate-950/75 shadow-[8px_0_40px_rgba(15,23,42,0.45)] backdrop-blur-xl"
            >
              <div className="flex items-center justify-between border-b border-indigo-200/20 px-4 py-3">
                <p
                  className={`${playfair.className} text-lg tracking-[0.12em] text-indigo-100`}
                >
                  {drawerTitle}
                </p>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-full p-2 text-indigo-200/90 transition hover:bg-white/10"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-3 overflow-hidden px-4 py-4">
                <button
                  type="button"
                  onClick={generateMonthlyReport}
                  disabled={reportLoading}
                  className="w-full rounded-xl border border-amber-200/35 bg-amber-500/10 px-3 py-2.5 text-sm font-medium tracking-wide text-amber-100/95 shadow-[0_0_24px_rgba(251,191,36,0.12)] transition hover:bg-amber-500/20 disabled:opacity-60"
                >
                  {generateReportLabel}
                </button>

                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  {readings.length === 0 ? (
                    <p className="py-6 text-center text-sm text-indigo-200/70">
                      {emptyHistoryText}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {readings.map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            onClick={() => applyRecord(r)}
                            className="w-full rounded-xl border border-indigo-200/20 bg-indigo-950/40 px-3 py-2.5 text-left text-sm text-indigo-100/95 transition hover:border-indigo-200/40 hover:bg-indigo-900/35"
                          >
                            <p className="text-[11px] uppercase tracking-[0.15em] text-indigo-300/80">
                              {formatRecordDate(r.timestamp, lang)}
                            </p>
                            <p className="mt-1 line-clamp-2 text-indigo-50/95">
                              {r.query}
                            </p>
                            <p className="mt-1 text-xs text-indigo-200/75">
                              {r.cards.past} · {r.cards.present} ·{" "}
                              {r.cards.future}
                            </p>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <p className="border-t border-indigo-200/15 px-4 py-3 text-[10px] leading-relaxed tracking-wide text-indigo-300/70">
                {privacyNote}
              </p>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* Monthly report modal */}
      <AnimatePresence>
        {reportOpen ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={reportModalTitle}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button
              type="button"
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-md"
              aria-label="Close"
              onClick={() => !reportLoading && setReportOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ type: "spring", damping: 26, stiffness: 320 }}
              className="relative z-10 flex max-h-[min(88vh,40rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-200/25 bg-slate-950/55 shadow-[0_0_60px_rgba(251,191,36,0.12)] backdrop-blur-2xl"
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {goldDust.map((g) => (
                  <motion.span
                    key={g.id}
                    className="absolute rounded-full bg-amber-200/70 shadow-[0_0_12px_rgba(252,211,77,0.45)]"
                    style={{
                      top: g.top,
                      left: g.left,
                      width: g.size,
                      height: g.size,
                    }}
                    animate={{
                      opacity: [0.12, 0.55, 0.12],
                      scale: [1, 1.35, 1],
                    }}
                    transition={{
                      duration: g.duration,
                      repeat: Number.POSITIVE_INFINITY,
                      delay: g.delay,
                    }}
                  />
                ))}
              </div>

              <div className="relative flex items-start justify-between gap-3 border-b border-amber-200/20 px-5 py-4">
                <h2
                  className={`${playfair.className} pr-8 text-xl tracking-[0.14em] text-amber-50 md:text-2xl`}
                >
                  {reportModalTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="shrink-0 rounded-full p-2 text-amber-100/90 transition hover:bg-white/10"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {reportLoading ? (
                <div className="relative flex items-center gap-2 border-b border-amber-200/15 px-5 py-2 text-xs tracking-wide text-amber-200/85">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-200/90" />
                  <span>{reportLoadingText}</span>
                </div>
              ) : null}

              <div className="relative flex-1 overflow-y-auto px-5 py-4">
                {reportLoading && !reportText ? (
                  <div className="flex flex-col items-center justify-center gap-4 py-12">
                    <Loader2 className="h-10 w-10 animate-spin text-amber-200/90" />
                    <p className="text-sm tracking-wide text-amber-100/85">
                      {reportLoadingText}
                    </p>
                  </div>
                ) : null}
                <div
                  className={`${playfair.className} whitespace-pre-wrap leading-loose tracking-wide text-amber-50/95`}
                >
                  {reportText ? (
                    <AnimatePresence initial={false}>
                      {reportText
                        .split(/\n{2,}/)
                        .filter((p) => p.trim().length > 0)
                        .map((paragraph, idx) => (
                          <motion.p
                            key={`${idx}-${paragraph.length}`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, ease: "easeOut" }}
                            className="mb-4 bg-gradient-to-r from-amber-50 via-amber-100/95 to-yellow-100/90 bg-clip-text text-transparent [text-shadow:0_0_18px_rgba(253,230,138,0.25)]"
                          >
                            {paragraph}
                          </motion.p>
                        ))}
                    </AnimatePresence>
                  ) : null}
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center px-6 py-14">
        <div className="absolute right-6 top-6">
          <button
            type="button"
            onClick={() => setLang((prev) => (prev === "en" ? "zh" : "en"))}
            className="rounded-full border border-indigo-100/35 bg-white/10 px-4 py-1.5 text-xs tracking-[0.22em] text-indigo-100 shadow-[0_8px_30px_rgba(30,41,59,0.35)] backdrop-blur-md transition hover:bg-white/20"
          >
            EN / 中
          </button>
        </div>

        <h1
          className={`${playfair.className} text-center text-4xl tracking-[0.18em] text-indigo-100 md:text-5xl`}
        >
          {titleText}
        </h1>

        <div className="mt-14 grid w-full max-w-4xl grid-cols-1 gap-6 md:grid-cols-3 [perspective:1200px]">
          {spreadLabels.map((label, idx) => {
            const isRevealed = revealedCards.length === 3;
            return (
              <motion.div
                key={`spread-${idx}`}
                className="mx-auto h-72 w-52"
                animate={{ y: [0, -8, 0] }}
                transition={{
                  duration: 3.6 + idx * 0.2,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: "easeInOut",
                }}
              >
                <motion.div
                  className="relative h-full w-full [transform-style:preserve-3d]"
                  animate={{ rotateY: isRevealed ? 180 : 0 }}
                  transition={{ duration: 0.9, ease: "easeInOut", delay: idx * 0.2 }}
                >
                  <div className="absolute inset-0 rounded-2xl border border-indigo-300/35 bg-gradient-to-b from-indigo-950/70 to-slate-900/70 shadow-[0_0_35px_rgba(129,140,248,0.25)] [backface-visibility:hidden]">
                    <div className="flex h-full flex-col items-center justify-center gap-3">
                      <Sparkles className="h-8 w-8 text-indigo-200/90" />
                      <p
                        className={`${playfair.className} text-xl tracking-[0.12em] text-indigo-100/95`}
                      >
                        VEILED
                      </p>
                    </div>
                  </div>

                  <div className="absolute inset-0 flex [transform:rotateY(180deg)] flex-col justify-between rounded-2xl border border-violet-300/35 bg-gradient-to-b from-violet-900/50 to-indigo-950/60 p-5 shadow-[0_0_40px_rgba(167,139,250,0.25)] [backface-visibility:hidden]">
                    <p
                      className={
                        isZh
                          ? "text-xs tracking-[0.2em] text-indigo-200/85"
                          : "text-xs uppercase tracking-[0.2em] text-indigo-200/80"
                      }
                    >
                      {label}
                    </p>
                    <p
                      className={`${playfair.className} text-2xl leading-tight text-indigo-50`}
                    >
                      {revealedCards[idx] ?? "Unknown Arcana"}
                    </p>
                  </div>
                </motion.div>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-10 flex w-full max-w-xl flex-col items-center gap-5">
          <button
            type="button"
            onClick={beginReading}
            disabled={isLoading}
            className={`group relative flex h-24 w-24 flex-col items-center justify-center rounded-full border border-indigo-200/40 bg-indigo-300/10 text-center font-semibold text-indigo-100 transition hover:scale-105 hover:bg-indigo-300/20 disabled:cursor-not-allowed disabled:opacity-70 ${
              isZh
                ? "px-2 text-base leading-tight tracking-[0.14em]"
                : "text-[11px] tracking-[0.14em]"
            }`}
          >
            {isZh ? (
              <>
                <span className="block leading-none">开始</span>
                <span className="mt-1 block leading-none">占卜</span>
              </>
            ) : (
              <span className="block max-w-[5.5rem] leading-snug">
                BEGIN READING
              </span>
            )}
            <span className="absolute inset-0 rounded-full shadow-[0_0_35px_rgba(129,140,248,0.5)] transition group-hover:shadow-[0_0_45px_rgba(165,180,252,0.7)]" />
          </button>

          <AnimatePresence>
            {tooltip ? (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="rounded-full border border-indigo-200/30 bg-indigo-900/60 px-4 py-2 text-sm text-indigo-100"
              >
                {tooltip}
              </motion.div>
            ) : null}
          </AnimatePresence>

          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={inputPlaceholder}
            className="w-full rounded-2xl border border-indigo-200/30 bg-slate-950/45 px-5 py-3 text-sm text-indigo-50 outline-none placeholder:text-indigo-200/55 focus:border-indigo-200/65"
          />
        </div>

        <section className="mt-10 w-full max-w-3xl rounded-2xl border border-indigo-300/25 bg-slate-950/45 p-6">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-indigo-200/80">
            {oracleTitle}
          </p>
          <div className={`${playfair.className} min-h-28 whitespace-pre-wrap leading-loose tracking-wide text-indigo-50/95`}>
            {reading ? (
              <AnimatePresence initial={false}>
                {reading
                  .split(/\n{2,}/)
                  .filter((paragraph) => paragraph.trim().length > 0)
                  .map((paragraph, idx) => (
                    <motion.p
                      key={`${idx}-${paragraph.length}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                      className="mb-4 bg-gradient-to-r from-indigo-50 via-amber-100/90 to-amber-200/85 bg-clip-text text-transparent [text-shadow:0_0_14px_rgba(253,230,138,0.22)]"
                    >
                      {paragraph}
                    </motion.p>
                  ))}
              </AnimatePresence>
            ) : (
              <p className="bg-gradient-to-r from-indigo-50 to-amber-100/85 bg-clip-text text-transparent [text-shadow:0_0_12px_rgba(255,255,255,0.22)]">
                {isLoading ? statusText : idleText}
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
