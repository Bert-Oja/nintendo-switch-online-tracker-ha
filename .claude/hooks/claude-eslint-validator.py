#!/usr/bin/env python3
import json
import sys
import subprocess
import os

def main():
    try:
        # Read hook input
        input_data = json.load(sys.stdin)
        tool_input = input_data.get("tool_input", {})
        file_path = tool_input.get("file_path", "")

        if not file_path:
            sys.exit(0)

        # Only process JavaScript/TypeScript files
        if not file_path.endswith((".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs")):
            sys.exit(0)

        # Check if file exists
        if not os.path.exists(file_path):
            sys.exit(0)

        # Run ESLint from project root
        result = subprocess.run(
            ["npx", "eslint", file_path, "--format", "json", "--fix"],
            capture_output=True,
            text=True,
            timeout=30
        )

        # Parse results
        if result.returncode == 0:
            sys.exit(0)

        if result.stdout.strip():
            lint_results = json.loads(result.stdout)
            if lint_results and lint_results[0].get("messages"):
                errors = [msg for msg in lint_results[0]["messages"] if msg.get("severity") == 2]
                if errors:
                    print(f"ESLint found {len(errors)} error(s) in {file_path}:", file=sys.stderr)
                    for i, error in enumerate(errors[:5]):
                        line = error.get("line", "?")
                        col = error.get("column", "?")
                        message = error.get("message", "Unknown error")
                        rule = error.get("ruleId", "")
                        print(f"  {i + 1}. Line {line}:{col}: {message} ({rule})", file=sys.stderr)
                    sys.exit(2)

        sys.exit(0)

    except (subprocess.TimeoutExpired, FileNotFoundError, Exception):
        sys.exit(0)

if __name__ == "__main__":
    main()
