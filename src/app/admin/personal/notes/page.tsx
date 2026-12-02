import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { easternDate, label } from "@/lib/personal/dates";
import { ResetForm } from "../ResetForm";
import { addNote, deleteNote, noteToList, pinNote, saveNote } from "../actions";

/**
 * Personal Dashboard > Brain dump: get it out of your head fast. Each dump
 * is a note. "Add to my list" turns every line of it into a to-do.
 * Pinned notes stay at the top.
 */
export default async function PersonalNotes() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const { data } = await supabase
    .from("personal_notes")
    .select("id, body, pinned, updated_at")
    .eq("owner_id", user.id)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });
  const notes = data ?? [];

  return (
    <div style={{ display: "grid", gap: "1.1rem", maxWidth: 900 }}>
      <div className="pp-card stone">
        <p className="pp-label">Brain dump</p>
        <ResetForm action={addNote}>
          <textarea name="body" rows={6} placeholder="Everything on your mind, one thing per line. Sort it out later." required />
          <div style={{ marginTop: "0.6rem" }}>
            <button type="submit" className="pp-btn">
              Save
            </button>
          </div>
        </ResetForm>
      </div>

      {notes.length === 0 ? (
        <p className="pp-empty">Your notes will show here.</p>
      ) : (
        <div className="pp-grid" style={{ marginTop: 0 }}>
          {notes.map((n) => (
            <div key={n.id} className={`pp-card${n.pinned ? " latte" : ""}`}>
              <div className="pp-card-head">
                <span className="pp-muted" style={{ fontSize: "0.8rem" }}>
                  {n.pinned ? "📌 Pinned · " : ""}
                  {label.short(easternDate(n.updated_at))}
                </span>
                <form action={deleteNote} style={{ marginLeft: "auto" }}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className="pp-x" aria-label="Delete note" title="Delete">
                    ✕
                  </button>
                </form>
              </div>
              <form action={saveNote} style={{ display: "grid", gap: "0.5rem" }}>
                <input type="hidden" name="id" value={n.id} />
                <textarea name="body" defaultValue={n.body} rows={Math.min(12, Math.max(3, n.body.split("\n").length + 1))} aria-label="Note" />
                <div className="pp-row-form">
                  <button type="submit" className="pp-btn soft tiny">
                    Save changes
                  </button>
                </div>
              </form>
              <div className="pp-row-form">
                <form action={noteToList}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className="pp-btn tiny" title="Each line becomes a to-do, and this note is cleared">
                    Add to my list
                  </button>
                </form>
                <form action={pinNote}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="on" value={n.pinned ? "0" : "1"} />
                  <button type="submit" className="pp-btn soft tiny">
                    {n.pinned ? "Unpin" : "Pin"}
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
