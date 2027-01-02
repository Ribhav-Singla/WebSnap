// Writes the element table as TOON (https://toonformat.dev): column names once, then one row per element.
// Far fewer tokens than JSON, which repeats every key on every row.
const COLUMNS = ["index", "role", "label", "value", "placeholder", "checked", "selected", "expanded", "pressed",
  "required", "covered", "off_screen", "ops"];

// Quoted whenever TOON requires it, so page text can never end a cell or start a new row.
function cell(value) {
  if (value == null) return ""; // not set
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  const text = (typeof value === "string" ? value : JSON.stringify(value)).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, " ");
  const plain = text && text === text.trim() && !/[,:"\\[\]{}\n\r\t]/.test(text) && !text.startsWith("-") &&
    !/^(true|false|null)$/.test(text) && !/^[0-9]+(\.[0-9]+)?(e[+-]?[0-9]+)?$/i.test(text);
  return plain ? text : JSON.stringify(text);
}

const grid = (name, columns, rows) =>
  [`${name}[${rows.length}]{${columns.join(",")}}:`, ...rows.map((row) => "  " + columns.map((c) => cell(row[c])).join(","))].join("\n");

// Columns no element uses are left out. Dropdown options get a table of their own.
export function elementsToon(table) {
  const rows = table.map((row) => ({ ...row, ops: row.ops.join(" ") }));
  const columns = COLUMNS.filter((c) => rows.some((row) => row[c] != null));
  const options = table.flatMap((row) =>
    Object.entries(row.options || {}).map(([n, label]) => ({ index: row.index, option: Number(n), label })));
  return grid("elements", columns, rows) + (options.length ? "\n" + grid("options", ["index", "option", "label"], options) : "");
}
