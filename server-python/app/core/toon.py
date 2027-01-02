# Writes the element table as TOON (https://toonformat.dev): column names once, then one row per element.
# Far fewer tokens than JSON, which repeats every key on every row.
import json
import re

COLUMNS = ["index", "role", "label", "value", "placeholder", "checked", "selected", "expanded", "pressed",
           "required", "covered", "off_screen", "ops"]
CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")
SPECIAL = re.compile(r'[,:"\\\[\]{}\n\r\t]')
LITERAL = re.compile(r"true|false|null|[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?")


# Quoted whenever TOON requires it, so page text can never end a cell or start a new row.
def _cell(value):
    if value is None:
        return ""  # not set
    if isinstance(value, (bool, int, float)):
        return json.dumps(value)
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    text = CONTROL.sub(" ", text)
    plain = text and text == text.strip() and not SPECIAL.search(text) and not text.startswith("-") and not LITERAL.fullmatch(text)
    return text if plain else json.dumps(text, ensure_ascii=False)


def _grid(name, columns, rows):
    lines = ["  " + ",".join(_cell(row.get(c)) for c in columns) for row in rows]
    return "\n".join([f"{name}[{len(rows)}]{{{','.join(columns)}}}:", *lines])


# Columns no element uses are left out. Dropdown options get a table of their own.
def elements_toon(table):
    rows = [{**row, "ops": " ".join(row["ops"])} for row in table]
    columns = [c for c in COLUMNS if any(row.get(c) is not None for row in rows)]
    options = [{"index": row.get("index"), "option": int(n), "label": label}
               for row in table for n, label in row.get("options", {}).items()]
    text = _grid("elements", columns, rows)
    return text + "\n" + _grid("options", ["index", "option", "label"], options) if options else text
