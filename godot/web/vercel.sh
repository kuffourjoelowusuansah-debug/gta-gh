#!/bin/sh
# Run by Vercel after the web game is built: puts the Godot game beside it, at /next/index.html.
# If this fails, the web game still goes out, and /next/log.txt says what went wrong.
python3 godot/web/build.py dist/next > /tmp/next.log 2>&1
code=$?
tail -40 /tmp/next.log
mkdir -p dist/next
cp /tmp/next.log dist/next/log.txt
[ $code = 0 ] || cp dist/next/log.txt dist/next/index.html
exit 0
