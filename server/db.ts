import { getDatabase } from "@netlify/database";

let database: ReturnType<typeof getDatabase> | undefined;
export const pool = () => (database ??= getDatabase()).pool;

type Row = Record<string, unknown>;

/** Runs a parameterised query. Empty columns are left out of each row. */
export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const { rows } = await pool().query(text, params);
  return rows.map((row: Row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null)) as T);
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}

// Table and column names below come only from our own code, never from a request.
const id = (name: string) => `"${name}"`;
const defined = (values: Row) => Object.entries(values).filter(([, v]) => v !== undefined);

export async function insert(table: string, values: Row): Promise<string> {
  const entries = defined(values);
  const row = await one<{ _id: string }>(
    `INSERT INTO ${id(table)} (${entries.map(([k]) => id(k)).join(", ")})
     VALUES (${entries.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING "_id"`,
    entries.map(([, v]) => v),
  );
  return row!._id;
}

/** Updates one row and says whether it existed. */
export async function patch(table: string, rowId: string, values: Row): Promise<boolean> {
  const entries = defined(values);
  if (entries.length === 0) return (await get(table, rowId)) !== null;
  const rows = await q(
    `UPDATE ${id(table)} SET ${entries.map(([k], i) => `${id(k)} = $${i + 2}`).join(", ")} WHERE "_id" = $1 RETURNING "_id"`,
    [rowId, ...entries.map(([, v]) => v)],
  );
  return rows.length > 0;
}

export const get = <T = Row>(table: string, rowId: string) =>
  one<T>(`SELECT * FROM ${id(table)} WHERE "_id" = $1`, [rowId]);

export const del = (table: string, rowId: string) => q(`DELETE FROM ${id(table)} WHERE "_id" = $1`, [rowId]);
