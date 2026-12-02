"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { todayDateString } from "@/lib/calendar-dates";
import { addPersonalTodo, deletePersonalTodo, editPersonalTodo, setPersonalTodoDone } from "./actions";

export type PersonalItem = {
  id: string;
  item: string;
  is_done: boolean;
  /** "" if added today, otherwise e.g. "from yesterday" / "from Mon". */
  carried: string;
};

/**
 * Faith's personal running list. Type, press Enter, keep typing. Tap the
 * circle to check something off; it stays crossed out today and is gone
 * tomorrow. Anything not checked off just carries over to the next day,
 * with a small "from yesterday" tag so she can see it's been waiting.
 *
 * Built to be left open on her computer: when the day changes (or she comes
 * back to the tab the next morning) it refreshes itself to the new day.
 */
export function PersonalList({ initialItems, today }: { initialItems: PersonalItem[]; today: string }) {
  const [items, setItems] = useState<PersonalItem[]>(initialItems);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [popped, setPopped] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // New day? Reload so yesterday's checked items drop off and the date updates.
  useEffect(() => {
    const check = () => {
      if (todayDateString() !== today) router.refresh();
    };
    const timer = window.setInterval(check, 5 * 60 * 1000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [today, router]);

  function add() {
    const value = text.trim();
    if (!value) return;
    const tempId = `temp-${Date.now()}`;
    setItems((prev) => [...prev, { id: tempId, item: value, is_done: false, carried: "" }]);
    setText("");
    inputRef.current?.focus();
    startTransition(async () => {
      const saved = await addPersonalTodo(value);
      setItems((prev) => (saved ? prev.map((t) => (t.id === tempId ? { ...t, id: saved.id } : t)) : prev.filter((t) => t.id !== tempId)));
    });
  }

  function toggle(t: PersonalItem) {
    setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, is_done: !x.is_done } : x)));
    setPopped(t.is_done ? null : t.id);
    startTransition(() => setPersonalTodoDone(t.id, !t.is_done));
  }

  function remove(t: PersonalItem) {
    setItems((prev) => prev.filter((x) => x.id !== t.id));
    startTransition(() => deletePersonalTodo(t.id));
  }

  function saveEdit(t: PersonalItem, value: string) {
    setEditing(null);
    const v = value.trim();
    if (!v || v === t.item) return;
    setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, item: v } : x)));
    startTransition(() => editPersonalTodo(t.id, v));
  }

  const doneCount = items.filter((t) => t.is_done).length;
  const openCount = items.length - doneCount;

  return (
    <div className="card" style={{ display: "grid", gap: "0.85rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem" }}>My list</h2>
        {doneCount > 0 && <span className="done-count">🎉 {doneCount} done today</span>}
        {openCount > 0 && (
          <span className="muted" style={{ marginLeft: "auto", fontSize: "0.9rem" }}>
            {openCount} to go
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="text"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
        enterKeyHint="enter"
        placeholder="Type a to-do and press Enter"
        className="todo-input"
        aria-label="Add to my list"
      />

      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          Nothing here yet. Type something above and press Enter. Anything you don&apos;t check off carries over to tomorrow.
        </p>
      ) : (
        <ul className="todo-list">
          {items.map((t) => {
            const temp = t.id.startsWith("temp-");
            return (
              <li key={t.id} className="todo-row">
                <button
                  type="button"
                  className={`todo-check${t.is_done ? " done" : ""}${popped === t.id ? " pop" : ""}`}
                  aria-label={t.is_done ? "Mark not done" : "Mark done"}
                  onClick={() => toggle(t)}
                  disabled={temp}
                >
                  {t.is_done ? "✓" : ""}
                </button>

                {editing === t.id ? (
                  <input
                    autoFocus
                    defaultValue={t.item}
                    className="todo-edit"
                    onBlur={(e) => saveEdit(t, e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setEditing(null);
                    }}
                  />
                ) : (
                  <span
                    className="todo-text"
                    onClick={() => !temp && setEditing(t.id)}
                    title="Click to edit"
                    style={{
                      textDecoration: t.is_done ? "line-through" : "none",
                      color: t.is_done ? "var(--color-muted)" : "inherit",
                    }}
                  >
                    {t.item}
                    {t.carried && !t.is_done && <span className="carried-tag">{t.carried}</span>}
                  </span>
                )}

                <button type="button" className="todo-delete" aria-label="Delete" title="Delete" onClick={() => remove(t)} disabled={temp}>
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
