#!/bin/sh
set -e
cd "$(dirname "$0")/.."
RUSTFLAGS="-C target-feature=+simd128" cargo build --locked --release -p page --target wasm32-unknown-unknown
wasm-bindgen --target web --no-typescript --out-dir app/web/wasm target/wasm32-unknown-unknown/release/page.wasm
case "$(uname)" in MINGW* | MSYS*) python=python ;; *) python=python3 ;; esac
"$python" scripts/licences.py
