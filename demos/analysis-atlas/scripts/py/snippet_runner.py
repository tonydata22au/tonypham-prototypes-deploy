"""Syntax-check one Python snippet: `python -I snippet_runner.py <file>` prints {"ok": bool, "error": str|null}."""
import ast
import json
import sys

try:
    ast.parse(open(sys.argv[1], encoding="utf-8").read())
    print(json.dumps({"ok": True, "error": None}))
except SyntaxError as e:
    print(json.dumps({"ok": False, "error": f"line {e.lineno}: {e.msg}"}))
    sys.exit(1)
