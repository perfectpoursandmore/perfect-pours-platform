import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { label, money, todayDateString } from "@/lib/personal/dates";
import { loadMoneyMonth, monthOf } from "@/lib/personal/load";
import { ResetForm } from "../ResetForm";
import { addBill, addMoney, deleteBill, deleteMoney, setBudget, toggleBillPaid } from "../actions";

/**
 * Personal Dashboard > Money: personal (not business) money. A monthly
 * spending budget, quick "I spent $40 on groceries" entries, and bills that
 * come due the same day every month with a Paid box for this month.
 */
export default async function PersonalMoney() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const today = todayDateString();
  const month = monthOf(today);
  const cash = await loadMoneyMonth(supabase, user.id, month);
  const left = cash.budget != null ? cash.budget - cash.spent : null;
  const billsTotal = cash.bills.reduce((s, b) => s + (b.amount ?? 0), 0);

  return (
    <div className="pp-split" style={{ marginTop: 0 }}>
      <div style={{ display: "grid", gap: "1.1rem", minWidth: 0 }}>
        <div className="pp-card">
          <div className="pp-card-head">
            <p className="pp-label">{label.month(month)}</p>
            <span className="right">
              In {money(cash.moneyIn)} · Spent {money(cash.spent)}
            </span>
          </div>
          {left != null ? (
            <>
              <div>
                <span className="serif" style={{ fontSize: "3rem", lineHeight: 1 }}>
                  {money(left)}
                </span>{" "}
                <span className="pp-muted">left of {money(cash.budget)}</span>
              </div>
              <div className="pp-bar">
                <span style={{ width: `${Math.min(100, Math.max(0, (cash.spent / (cash.budget || 1)) * 100))}%` }} />
              </div>
            </>
          ) : (
            <p className="pp-empty">Set a monthly spending budget on the right to see what&apos;s left.</p>
          )}
          <ResetForm action={addMoney} className="pp-row-form">
            <select name="kind" defaultValue="spent" style={{ width: "auto" }} aria-label="Spent or money in">
              <option value="spent">Spent</option>
              <option value="in">Money in</option>
            </select>
            <input type="text" name="amount" inputMode="decimal" placeholder="$" className="pp-input" style={{ width: 100 }} required aria-label="Amount" />
            <input type="text" name="label" placeholder="What for (optional)" className="pp-input grow" />
            <button type="submit" className="pp-btn">
              Add
            </button>
          </ResetForm>
          {cash.entries.length > 0 && (
            <ul className="pp-list">
              {cash.entries.slice(0, 25).map((e) => (
                <li key={e.id}>
                  <span className="pp-when">{label.short(e.day)}</span>
                  <span className="pp-text">{e.label || (e.kind === "in" ? "Money in" : "Spent")}</span>
                  <span style={{ color: e.kind === "in" ? "#4d7a3a" : undefined }}>
                    {e.kind === "in" ? "+" : "−"}
                    {money(e.amount)}
                  </span>
                  <form action={deleteMoney}>
                    <input type="hidden" name="id" value={e.id} />
                    <button type="submit" className="pp-x" aria-label="Delete">
                      ✕
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pp-card">
          <div className="pp-card-head">
            <p className="pp-label">Bills</p>
            {cash.bills.length > 0 && <span className="right">{money(billsTotal)} a month</span>}
          </div>
          {cash.bills.length === 0 ? (
            <p className="pp-empty">No bills yet. Add rent, phone, car insurance and the rest below. They also show on your week and month.</p>
          ) : (
            <ul className="pp-list">
              {cash.bills.map((b) => (
                <li key={b.id}>
                  <form action={toggleBillPaid}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="month" value={month} />
                    <input type="hidden" name="on" value={b.paid ? "0" : "1"} />
                    <button type="submit" className={`pp-check${b.paid ? " on" : ""}`} aria-label={b.paid ? "Mark unpaid" : "Mark paid"} title="Paid this month">
                      {b.paid ? "✓" : ""}
                    </button>
                  </form>
                  <span className={`pp-text${b.paid ? " done" : ""}`}>
                    {b.name}
                    <span className="pp-sub">Due the {ordinal(b.due_day)}</span>
                  </span>
                  {b.amount != null && <span>{money(b.amount)}</span>}
                  <form action={deleteBill}>
                    <input type="hidden" name="id" value={b.id} />
                    <button type="submit" className="pp-x" aria-label={`Delete ${b.name}`}>
                      ✕
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <ResetForm action={addBill} className="pp-row-form">
            <input type="text" name="name" placeholder="Bill name" className="pp-input grow" required />
            <input type="text" name="amount" inputMode="decimal" placeholder="$" className="pp-input" style={{ width: 90 }} aria-label="Amount" />
            <input type="number" name="due_day" min={1} max={31} placeholder="Day" className="pp-input" style={{ width: 80 }} required aria-label="Day of the month it's due" />
            <button type="submit" className="pp-btn">
              Add
            </button>
          </ResetForm>
        </div>
      </div>

      <div className="pp-card stone">
        <p className="pp-label">Monthly budget</p>
        <form action={setBudget} className="pp-row-form">
          <input
            type="text"
            name="budget"
            inputMode="decimal"
            defaultValue={cash.budget ?? ""}
            placeholder="$ to spend each month"
            className="pp-input grow"
            aria-label="Monthly budget"
          />
          <button type="submit" className="pp-btn">
            Save
          </button>
        </form>
        <p className="pp-muted" style={{ margin: 0, fontSize: "0.85rem" }}>
          This is just for your personal spending. Business money stays in QuickBooks.
        </p>
      </div>
    </div>
  );
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
