"use client";

import { useRef, useState, useTransition } from "react";
import { addPersonalTodo, deletePersonalTodo, editPersonalTodo, setPersonalTodoDone } from "./actions";

export type PersonalItem = {
  id: string;
  item: string;
  is_done: boolean;
  /** "" if added today, otherwise e.g. "from yesterday" / "from Mon". */
  carried: string;
};

/**
 * The one big running list. Type, press Enter, keep typing. Tap the box to
 * check something off: it stays crossed out today and is gone tomorrow.
 * Anything not checked off carries over to the next day on its own, with a
 * small "from yesterday" tag so she can see it's been waiting.
 */
export function PersonalList({ initialItems }: { initialItems: PersonalItem[] }) {
  const [items, setItems] = useState<PersonalItem[]>(initialItems);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [popped, setPopped] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className="pp-card" id="list">
      <div className="pp-card-head">
        <p className="pp-label">My list</p>
        <span className="right">
          {doneCount}/{items.length} done
        </span>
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
        className="pp-input"
        aria-label="Add to my list"
      />

      {items.length === 0 ? (
        <p className="pp-empty">Nothing here yet. Anything you don&apos;t check off carries over to tomorrow.</p>
      ) : (
        <ul className="pp-list">
          {items.map((t) => {
            const temp = t.id.startsWith("temp-");
            return (
              <li key={t.id}>
                <button
                  type="button"
                  className={`pp-check${t.is_done ? " on" : ""}${popped === t.id ? " pop" : ""}`}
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
                    className="pp-input"
                    style={{ padding: "0.3rem 0.6rem" }}
                    onBlur={(e) => saveEdit(t, e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setEditing(null);
                    }}
                  />
                ) : (
                  <span className={`pp-text${t.is_done ? " done" : ""}`} onClick={() => !temp && setEditing(t.id)} title="Click to edit">
                    {t.item}
                    {t.carried && !t.is_done && <span className="pp-sub">Rolled over {t.carried}</span>}
                  </span>
                )}

                <button type="button" className="pp-x" aria-label="Delete" title="Delete" onClick={() => remove(t)} disabled={temp}>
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
