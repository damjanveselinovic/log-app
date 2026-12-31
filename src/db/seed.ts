/*
 * Idempotent seed: safe to run more than once.
 * Usage: npm run db:seed
 */
import { config } from "dotenv";
import { getDb } from "./index";
import { expenseCategories } from "./schema";

config({ path: ".env.local" });

const DEFAULT_CATEGORIES: { name: string; color: string }[] = [
  { name: "Food", color: "#FF9F0A" },
  { name: "Groceries", color: "#30D158" },
  { name: "Coffee & Drinks", color: "#AC8E68" },
  { name: "Going out", color: "#BF5AF2" },
  { name: "Transport", color: "#64D2FF" },
  { name: "Shopping", color: "#FF375F" },
  { name: "Bills", color: "#0A84FF" },
  { name: "Health", color: "#FF453A" },
  { name: "Other", color: "#8E8E93" },
];

async function main() {
  const db = getDb();
  const inserted = await db
    .insert(expenseCategories)
    .values(DEFAULT_CATEGORIES.map((c, i) => ({ ...c, sortOrder: i })))
    .onConflictDoNothing()
    .returning({ name: expenseCategories.name });

  console.log(
    inserted.length
      ? `Seeded ${inserted.length} expense categories.`
      : "Expense categories already present, nothing to do.",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
