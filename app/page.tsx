"use client";

import { useEffect, useState, useCallback } from "react";
import { useTheme } from "next-themes";
import { supabase, type Question, type Answer } from "@/lib/supabase";

function timeAgo(dateStr: string): string {
  const now = new Date();
  const then = new Date(dateStr);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="w-7 h-4" />;
  return (
    <button
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle theme"
      className="text-neutral-400 hover:text-black dark:hover:text-white transition"
    >
      {resolvedTheme === "dark" ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
          <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
      )}
    </button>
  );
}

export default function Home() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, Answer[]>>({});
  const [name, setName] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  // answerOpen: which question has answer form open
  const [answerOpen, setAnswerOpen] = useState<string | null>(null);
  // per-question answer form state
  const [answerName, setAnswerName] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [answerSubmitting, setAnswerSubmitting] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  const fetchQuestions = useCallback(async () => {
    const { data, error } = await supabase
      .from("questions")
      .select("*")
      .order("upvotes", { ascending: false })
      .order("created_at", { ascending: false });
    if (!error && data) setQuestions(data as Question[]);
  }, []);

  const fetchAnswers = useCallback(async () => {
    const { data, error } = await supabase
      .from("answers")
      .select("*")
      .order("created_at", { ascending: true });
    if (!error && data) {
      const grouped: Record<string, Answer[]> = {};
      for (const a of data as Answer[]) {
        if (!grouped[a.question_id]) grouped[a.question_id] = [];
        grouped[a.question_id].push(a);
      }
      setAnswers(grouped);
    }
  }, []);

  useEffect(() => {
    fetchQuestions();
    fetchAnswers();
  }, [fetchQuestions, fetchAnswers]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !questionText.trim()) return;
    setSubmitting(true);
    setError(null);
    const result = await supabase.from("questions").insert({
      name: name.trim(),
      question_text: questionText.trim(),
    });
    if (result.error) {
      setError(`${result.error.message} [${result.error.code}]`);
    } else {
      setName("");
      setQuestionText("");
      await fetchQuestions();
    }
    setSubmitting(false);
  }

  async function handleUpvote(question: Question) {
    if (votedIds.has(question.id)) return;
    setQuestions((prev) =>
      [...prev]
        .map((q) => q.id === question.id ? { ...q, upvotes: q.upvotes + 1 } : q)
        .sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    );
    setVotedIds((prev) => new Set(prev).add(question.id));
    const { error } = await supabase
      .from("questions")
      .update({ upvotes: question.upvotes + 1 })
      .eq("id", question.id);
    if (error) {
      setQuestions((prev) =>
        [...prev]
          .map((q) => q.id === question.id ? { ...q, upvotes: q.upvotes - 1 } : q)
          .sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      );
      setVotedIds((prev) => { const next = new Set(prev); next.delete(question.id); return next; });
    }
  }

  function openAnswerForm(questionId: string) {
    if (answerOpen === questionId) {
      setAnswerOpen(null);
    } else {
      setAnswerOpen(questionId);
      setAnswerName("");
      setAnswerText("");
    }
  }

  async function handleAnswerSubmit(e: React.FormEvent, questionId: string) {
    e.preventDefault();
    if (!answerName.trim() || !answerText.trim()) return;
    setAnswerSubmitting(true);
    setAnswerError(null);
    const result = await supabase.from("answers").insert({
      question_id: questionId,
      name: answerName.trim(),
      answer_text: answerText.trim(),
    });
    console.log("Answer insert result:", JSON.stringify(result));
    if (result.error) {
      setAnswerError(`${result.error.message} [${result.error.code}]`);
    } else {
      setAnswerOpen(null);
      setAnswerName("");
      setAnswerText("");
      await fetchAnswers();
    }
    setAnswerSubmitting(false);
  }

  return (
    <main className="min-h-screen px-6 py-16 bg-white dark:bg-[#0f0f0f]">
      <div className="mx-auto max-w-xl">

        {/* Header */}
        <div className="mb-12 flex items-start justify-between">
          <div>
            <h1 className="text-lg font-semibold text-black dark:text-white">Ask the Cohort</h1>
            <p className="mt-1 text-sm text-neutral-400">Vote up what matters most.</p>
          </div>
          <ThemeToggle />
        </div>

        {/* Ask Form */}
        <form onSubmit={handleSubmit} className="mb-14">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={80}
            required
            className="mb-3 w-full bg-transparent text-sm text-black dark:text-white placeholder-neutral-400 outline-none border-b border-neutral-200 dark:border-neutral-800 pb-2 focus:border-neutral-400 dark:focus:border-neutral-600 transition"
          />
          <textarea
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Your question…"
            rows={2}
            maxLength={500}
            required
            className="mb-4 w-full resize-none bg-transparent text-sm text-black dark:text-white placeholder-neutral-400 outline-none border-b border-neutral-200 dark:border-neutral-800 pb-2 focus:border-neutral-400 dark:focus:border-neutral-600 transition"
          />
          {error && <p className="mb-3 text-xs text-red-500">{error}</p>}
          <button
            type="submit"
            disabled={submitting || !name.trim() || !questionText.trim()}
            className="text-xs font-medium text-neutral-400 hover:text-black dark:hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {submitting ? "Posting…" : "Post question →"}
          </button>
        </form>

        {/* Feed */}
        <div>
          {questions.length === 0 ? (
            <p className="text-sm text-neutral-400">No questions yet.</p>
          ) : (
            <ul>
              {questions.map((q, i) => (
                <li
                  key={q.id}
                  className={`py-5 ${i !== questions.length - 1 ? "border-b border-neutral-100 dark:border-neutral-900" : ""}`}
                >
                  <div className="flex items-start gap-5">
                    {/* Upvote */}
                    <button
                      onClick={() => handleUpvote(q)}
                      disabled={votedIds.has(q.id)}
                      aria-label="Upvote"
                      className={`flex flex-col items-center gap-0.5 pt-0.5 transition ${
                        votedIds.has(q.id)
                          ? "text-neutral-300 dark:text-neutral-700 cursor-default"
                          : "text-neutral-400 hover:text-black dark:hover:text-white cursor-pointer"
                      }`}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 19V5M5 12l7-7 7 7" />
                      </svg>
                      <span className="text-xs tabular-nums">{q.upvotes}</span>
                    </button>

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">{q.question_text}</p>
                      <div className="mt-1.5 flex items-center gap-3">
                        <p className="text-xs text-neutral-400">
                          {q.name} · {timeAgo(q.created_at)}
                        </p>
                        <button
                          onClick={() => openAnswerForm(q.id)}
                          className="text-xs text-neutral-400 hover:text-black dark:hover:text-white transition"
                        >
                          {answerOpen === q.id ? "Cancel" : `Answer${(answers[q.id]?.length ?? 0) > 0 ? ` (${answers[q.id].length})` : ""}`}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Answers */}
                  {(answers[q.id]?.length > 0 || answerOpen === q.id) && (
                    <div className="mt-4 ml-[34px] space-y-3">
                      {answers[q.id]?.map((a) => (
                        <div key={a.id} className="border-l-2 border-neutral-100 dark:border-neutral-800 pl-3">
                          <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">{a.answer_text}</p>
                          <p className="mt-1 text-xs text-neutral-400">{a.name} · {timeAgo(a.created_at)}</p>
                        </div>
                      ))}

                      {/* Answer Form */}
                      {answerOpen === q.id && (
                        <form onSubmit={(e) => handleAnswerSubmit(e, q.id)} className="pt-1">
                          <input
                            type="text"
                            value={answerName}
                            onChange={(e) => setAnswerName(e.target.value)}
                            placeholder="Your name"
                            maxLength={80}
                            required
                            className="mb-2 w-full bg-transparent text-xs text-black dark:text-white placeholder-neutral-400 outline-none border-b border-neutral-200 dark:border-neutral-800 pb-1.5 focus:border-neutral-400 dark:focus:border-neutral-600 transition"
                          />
                          <textarea
                            value={answerText}
                            onChange={(e) => setAnswerText(e.target.value)}
                            placeholder="Your answer…"
                            rows={2}
                            maxLength={1000}
                            required
                            className="mb-3 w-full resize-none bg-transparent text-xs text-black dark:text-white placeholder-neutral-400 outline-none border-b border-neutral-200 dark:border-neutral-800 pb-1.5 focus:border-neutral-400 dark:focus:border-neutral-600 transition"
                          />
                          {answerError && <p className="mb-2 text-xs text-red-500">{answerError}</p>}
                          <button
                            type="submit"
                            disabled={answerSubmitting || !answerName.trim() || !answerText.trim()}
                            className="text-xs text-neutral-400 hover:text-black dark:hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            {answerSubmitting ? "Posting…" : "Post answer →"}
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

      </div>
    </main>
  );
}
