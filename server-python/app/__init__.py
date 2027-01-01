import sys
from pathlib import Path

from dotenv import load_dotenv

# Read .env before any other module looks at the environment. Values that are already set win.
load_dotenv(Path(__file__).parent.parent / ".env", interpolate=False)

# The Windows console is not UTF-8 by default, and we print ₹ and Hindi.
for stream in (sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
