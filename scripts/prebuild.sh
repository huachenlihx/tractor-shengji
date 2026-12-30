#!/usr/bin/env bash
set -euo pipefail

# Locate the project root.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_ROOT"

# Verify Apache configuration exists.
if [[ ! -f ".htaccess" ]]; then
  echo "ERROR: .htaccess not found in project root."
  exit 1
fi

# Build Next.js static export.
echo "Building Next.js..."
npm run build

# Verify output directory exists.
if [[ ! -d "out" ]]; then
  echo "ERROR: out/ directory was not generated."
  exit 1
fi

# Make sure the native Next.js 404 page was exported.
if [[ ! -f "out/404.html" ]]; then
  echo "ERROR: Next.js did not generate out/404.html."
  exit 1
fi

# Copy Apache configuration into static export.
cp .htaccess out/.htaccess

echo "Success: .htaccess copied to out/.htaccess"
echo "The out/ directory is ready for cPanel deployment."
