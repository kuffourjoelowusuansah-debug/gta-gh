#!/usr/bin/env python3
"""Builds public/music, src/game/musicTracks.ts and public/music/CREDITS.md.

  python3 scripts/build-music.py <folder of downloaded tracks>

Every track is public domain (CC0) from opengameart.org; the folder holds each one as <page name>.<ext>.
They are trimmed, faded, set to the same loudness and tagged with who made them. Needs ffmpeg.
"""
import glob, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'music')

# file, page on opengameart.org, title, artist, start, seconds kept
TRACKS = [
    ('theme', 'new-sunrise', 'New Sunrise', 'nene', 23, 74),
    ('passed', 'production-theme-intro-epic-orchestra', 'Production Theme Intro', 'nene', 0, 12),
    ('chase-1', 'a-flawless-getaway', 'A Flawless Getaway', 'vitalezzz', 0, 170),
    ('chase-2', 'the-hunt', 'The Hunt', 'Sudocolon', 18, 130),
    ('chase-3', 'hot-roadway', 'Hot Roadway', 'MintoDog', 0, 120),
    ('battle-1', 'the-rush', 'The Rush', 'tebruno99', 0, 140),
    ('battle-2', 'super-wreck-roadway', 'Super Wreck Roadway', 'Umplix', 0, 38),
    ('wild-1', 'sunset-plains', 'Sunset Plains', 'Yoiyami', 0, 150),
    ('sky-1', 'chasing-the-leviathan-adventure-world-music-album', 'Skypole Gorge', 'jomusic', 0, 150),
    ('space-1', 'another-space-background-track', 'Observing the Star', 'yd', 0, 134),
    ('space-2', 'the-magnificent-cosmos', 'The Magnificent Cosmos', 'Adiutorium', 0, 146),
    ('coast-1', 'midnight-cruiser', 'Midnight Cruiser', 'Zane Little Music', 0, 144),
    ('coast-2', 'drive-0', 'Drive', 'Zane Little Music', 0, 98),
    ('coast-3', 'detour', 'Detour', 'Zane Little Music', 0, 150),
    ('night-1', 'midnight-drive', 'Midnight Drive', 'congusbongus', 0, 150),
    ('night-2', 'synth-wave', 'Synth Wave', 'Pro Sensory', 0, 150),
    ('night-3', 'retro-wave-collection', 'Cyber Anxiety', 'HoliznaCC0', 0, 150),
    ('street-1', 'thug-street', 'Thug Street', 'KarateStudios', 0, 94),
    ('street-2', 'chill-lofi-inspired', 'Chill Lofi Inspired', 'omfgdude', 0, 118),
    ('street-3', 'funky-hip-hop-lofi-jam', 'Funky Hip Hop Lofi Jam', 'omfgdude', 0, 150),
    ('beach-1', 'funky-house', 'Funky House', 'Of Far Different Nature', 0, 69),
    ('beach-2', 'liquid-flame', 'Liquid Flame', 'Of Far Different Nature', 0, 150),
    ('beach-3', 'slampe-synthwave-house', 'Slampe', 'Fupi', 0, 150),
    ('sun-1', 'reggae', 'Reggae', 'Pro Sensory', 0, 150),
    ('sun-2', 'funked-up', 'Funked Up', 'Joth', 0, 66),
    ('sun-3', 'wednesday-night-funk-fusion', 'Wednesday Night', 'Zane Little Music', 0, 150),
]


def ff(*args):
    return subprocess.run(['ffmpeg', '-hide_banner', *args], capture_output=True, text=True, check=True).stderr


def build(track, folder):
    name, page, title, artist, start, seconds = track
    src = glob.glob(os.path.join(glob.escape(folder), page + '.*'))[0]
    window = ['-ss', str(start), '-t', str(seconds), '-i', src]
    found = json.loads(re.search(r'\{[^{}]*\}\s*$', ff(*window, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=14:print_format=json', '-f', 'null', '-')).group(0))
    gain = min(-16 - float(found['input_i']), 14)
    h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', ff('-i', src, '-t', '0.1', '-f', 'null', '-')).groups()
    length = min(seconds, int(h) * 3600 + int(m) * 60 + float(s) - start)
    fades = f'afade=t=in:d={0.8 if start else 0.02},afade=t=out:st={length - 2.5:.2f}:d=2.5'
    ff('-y', *window, '-map', '0:a', '-map_metadata', '-1', '-af', f'volume={gain:.2f}dB,alimiter=limit=0.89:level=false,{fades}', '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '96k',
       '-metadata', f'title={title}', '-metadata', f'artist={artist}', os.path.join(OUT, name + '.mp3'))
    return round(length, 1)


def main():
    folder = sys.argv[1]
    os.makedirs(OUT, exist_ok=True)
    with ThreadPoolExecutor(4) as pool:
        lengths = list(pool.map(lambda t: build(t, folder), TRACKS))
    with open(os.path.join(ROOT, 'src', 'game', 'musicTracks.ts'), 'w') as f:
        f.write('// Written by scripts/build-music.py: every piece of music, who made it and how long it is in seconds.\n')
        f.write('export const MUSIC_TRACKS: Record<string, { title: string; artist: string; length: number }> = {\n')
        for (name, _, title, artist, *_), length in zip(TRACKS, lengths):
            f.write(f"  '{name}': {{ title: {title!r}, artist: {artist!r}, length: {length} }},\n")
        f.write('};\n')
    with open(os.path.join(OUT, 'CREDITS.md'), 'w') as f:
        f.write('# Music\n\nEvery track is public domain (CC0) from opengameart.org: free to use in a published game, no credit required.\nThank you to the people who made them. Trimmed, faded and set to one loudness by `scripts/build-music.py`.\n\n| File | Track | By | Page |\n|---|---|---|---|\n')
        for name, page, title, artist, *_ in TRACKS:
            f.write(f'| `{name}.mp3` | {title} | {artist} | opengameart.org/content/{page} |\n')


main()
