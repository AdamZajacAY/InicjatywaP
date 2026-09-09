"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Note = {
  id: string;
  content: string;
  createdAt: string | Date;
  author: { fullName: string };
};

type Props = {
  relatedLeadId?: string;
  relatedProjectId?: string;
  relatedTicketId?: string;
  existingNotes: Note[];
};

export default function NoteForm({ relatedLeadId, relatedProjectId, relatedTicketId, existingNotes }: Props) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    setError("");

    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, relatedLeadId, relatedProjectId, relatedTicketId }),
    });

    setSaving(false);
    if (res.ok) {
      setContent("");
      router.refresh();
    } else {
      const d = await res.json();
      setError(d.error ?? "Błąd zapisu");
    }
  }

  return (
    <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-5">
      <h2 className="text-sm font-semibold text-gray-700 dark:text-slate-200 mb-4">
        Komentarze ({existingNotes.length})
      </h2>

      {/* Existing notes */}
      {existingNotes.length > 0 && (
        <div className="space-y-3 mb-5">
          {existingNotes.map((note) => (
            <div key={note.id} className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-gray-200 dark:bg-slate-600 flex items-center justify-center text-xs font-bold text-gray-600 dark:text-slate-300 shrink-0 mt-0.5">
                {note.author.fullName.charAt(0)}
              </div>
              <div className="flex-1">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-xs font-semibold text-gray-700 dark:text-slate-200">{note.author.fullName}</span>
                  <span className="text-xs text-gray-400 dark:text-slate-500">
                    {new Date(note.createdAt).toLocaleDateString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <div className="bg-gray-50 dark:bg-slate-700 rounded-lg px-3 py-2 text-sm text-gray-800 dark:text-slate-200 whitespace-pre-wrap">
                  {note.content}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New note form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Dodaj komentarz..."
          rows={3}
          className="w-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none placeholder-gray-400 dark:placeholder-slate-500"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end">
          <button type="submit" disabled={saving || !content.trim()}
            className="bg-blue-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-40 transition">
            {saving ? "Zapisuję..." : "Dodaj komentarz"}
          </button>
        </div>
      </form>
    </div>
  );
}
