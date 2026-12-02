"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";

// ---------------------------------------------------------------------
// Personal Dashboard: Faith's own running list (home, errands, life).
// Every call checks the login and only ever touches that login's own rows;
// the database rule (migration 0028) enforces the same thing again.
// ---------------------------------------------------------------------

async function requireOwner() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  return user;
}

export async function addPersonalTodo(text: string): Promise<{ id: string; created_at: string } | null> {
  const user = await requireOwner();
  const item = String(text ?? "").trim().slice(0, 500);
  if (!item) return null;
  const supabase = createClient();
  const { data } = await supabase
    .from("personal_todos")
    .insert({ owner_id: user.id, item })
    .select("id, created_at")
    .single();
  revalidatePath("/admin/personal");
  return data ?? null;
}

export async function setPersonalTodoDone(id: string, done: boolean) {
  const user = await requireOwner();
  const supabase = createClient();
  await supabase
    .from("personal_todos")
    .update({ is_done: done, done_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("owner_id", user.id);
  revalidatePath("/admin/personal");
}

export async function editPersonalTodo(id: string, text: string) {
  const user = await requireOwner();
  const item = String(text ?? "").trim().slice(0, 500);
  if (!item) return;
  const supabase = createClient();
  await supabase.from("personal_todos").update({ item }).eq("id", id).eq("owner_id", user.id);
  revalidatePath("/admin/personal");
}

export async function deletePersonalTodo(id: string) {
  const user = await requireOwner();
  const supabase = createClient();
  await supabase.from("personal_todos").delete().eq("id", id).eq("owner_id", user.id);
  revalidatePath("/admin/personal");
}
