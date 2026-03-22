"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase, type Question } from "@/lib/supabase";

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

export default function Home() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [name, setName] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());

  const fetchQuestions = useCallback(async () => {
    const { data, error } = await supabase
      .from("questions")
      .select("*")
      .order("upvotes", { ascending: false })
      .order("created_at", { ascending: false });

    if (!error && data) {
      setQuestions(data as Question[]);
    }
  }, []);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !questionText.trim()) return;

    setSubmitting(true);
    setError(null);

    const result = await supabase.from("questions").insert({
      name: name.trim(),
      question_text: questionText.trim(),
    });

    console.log("Supabase insert result:", JSON.stringify(result));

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

    // Optimistic update
    setQuestions((prev) =>
      [...prev]
        .map((q) =>
          q.id === question.id ? { ...q, upvotes: q.upvotes + 1 } : q
        )
        .sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    );
    setVotedIds((prev) => new Set(prev).add(question.id));

    const { error } = await supabase
      .from("questions")
      .update({ upvotes: question.upvotes + 1 })
      .eq("id", question.id);

    if (error) {
      // Revert on failure
      setQuestions((prev) =>
        [...prev]
          .map((q) =>
            q.id === question.id ? { ...q, upvotes: q.upvotes - 1 } : q
          )
          .sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      );
      setVotedIds((prev) => {
        const next = new Set(prev);
        next.delete(question.id);
        return next;
      });
    }
  }

  return (
    <main className="min-h-screen bg-[#0f0f0f] px-4 py-12">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Ask the Cohort
          </h1>
          <p className="mt-2 text-sm text-[#888]">
            Ask a question. Vote up the ones that matter.
          </p>
        </div>

        {/* Submit Form */}
        <form
          onSubmit={handleSubmit}
          className="mb-10 rounded-xl border border-[#2a2a2a] bg-[#171717] p-6"
        >
          <div className="mb-4">
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#888]">
              Your Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex"
              maxLength={80}
              required
              className="w-full rounded-lg border border-[#2a2a2a] bg-[#0f0f0f] px-4 py-2.5 text-sm text-white placeholder-[#555] outline-none transition focus:border-[#444] focus:ring-1 focus:ring-[#444]"
            />
          </div>

          <div className="mb-5">
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#888]">
              Your Question
            </label>
            <textarea
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="What's on your mind?"
              rows={3}
              maxLength={500}
              required
              className="w-full resize-none rounded-lg border border-[#2a2a2a] bg-[#0f0f0f] px-4 py-2.5 text-sm text-white placeholder-[#555] outline-none transition focus:border-[#444] focus:ring-1 focus:ring-[#444]"
            />
          </div>

          {error && (
            <p className="mb-3 text-sm text-red-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting || !name.trim() || !questionText.trim()}
            className="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-[#e5e5e5] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "Submitting…" : "Submit Question"}
          </button>
        </form>

        {/* Question Feed */}
        <div className="space-y-3">
          {questions.length === 0 ? (
            <div className="py-16 text-center text-[#555]">
              No questions yet. Be the first to ask!
            </div>
          ) : (
            questions.map((q) => (
              <div
                key={q.id}
                className="flex items-start gap-4 rounded-xl border border-[#2a2a2a] bg-[#171717] px-5 py-4 transition hover:border-[#333]"
              >
                {/* Upvote Button */}
                <button
                  onClick={() => handleUpvote(q)}
                  disabled={votedIds.has(q.id)}
                  className={`flex flex-col items-center gap-0.5 rounded-lg border px-3 py-2 transition ${
                    votedIds.has(q.id)
                      ? "border-[#333] bg-[#222] text-[#666] cursor-default"
                      : "border-[#2a2a2a] bg-[#0f0f0f] text-[#888] hover:border-[#444] hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
                  }`}
                  aria-label="Upvote"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                  <span className="text-xs font-semibold tabular-nums text-white">
                    {q.upvotes}
                  </span>
                </button>

                {/* Question Content */}
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-relaxed text-[#e5e5e5]">
                    {q.question_text}
                  </p>
                  <p className="mt-2 text-xs text-[#555]">
                    <span className="text-[#777]">{q.name}</span>
                    {" · "}
                    {timeAgo(q.created_at)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
