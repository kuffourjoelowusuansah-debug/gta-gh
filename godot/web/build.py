#!/usr/bin/env python3
"""Makes the version of the game that runs in a browser.

  python3 godot/web/build.py <folder to put it in> [work folder]

Gets Godot by itself when it is not installed. Vercel runs this after the web game is built (see vercel.json)."""
import glob, gzip, hashlib, io, json, os, re, shutil, subprocess, sys, time, urllib.request, zipfile

V = '4.7.2'
FROM = f'https://github.com/godotengine/godot/releases/download/{V}-stable/'
HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
OUT = os.path.abspath(sys.argv[1])
WORK = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else '/tmp/open-world-web')
PIECE = 8 << 20
t0 = time.time()

def say(*a): print(f'[{time.time() - t0:5.0f}s]', *a, flush=True)

class Far(io.RawIOBase):
    """A file on the net, of which only the parts that are read are fetched."""
    def __init__(self, url):
        r = urllib.request.urlopen(urllib.request.Request(url, headers={'Range': 'bytes=0-0'}))
        self.url, self.n, self.p = r.geturl(), int(r.headers['Content-Range'].split('/')[1]), 0
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.p
    def seek(self, o, w=0):
        self.p = [0, self.p, self.n][w] + o
        return self.p
    def readinto(self, b):
        if self.p >= self.n: return 0
        to = min(self.n, self.p + len(b)) - 1
        d = urllib.request.urlopen(urllib.request.Request(self.url, headers={'Range': f'bytes={self.p}-{to}'})).read()
        b[:len(d)] = d
        self.p += len(d)
        return len(d)

def tools():
    os.makedirs(WORK, exist_ok=True)
    for n in ('web_release.zip', 'web_nothreads_release.zip'):
        if not os.path.exists(f'{WORK}/{n}'):
            with zipfile.ZipFile(io.BufferedReader(Far(FROM + f'Godot_v{V}-stable_export_templates.tpz'), 1 << 22)) as z:
                open(f'{WORK}/{n}', 'wb').write(z.read('templates/' + n))
    have = shutil.which('godot')
    if have: return have
    exe = f'{WORK}/Godot_v{V}-stable_linux.x86_64'
    if not os.path.exists(exe):
        with zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(FROM + os.path.basename(exe) + '.zip').read())) as z: z.extractall(WORK)
        os.chmod(exe, 0o755)
    return exe

def run(*a):
    r = subprocess.run(a, cwd=GAME, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=1500)
    say(os.path.basename(a[0]), *a[1:], '->', r.returncode)
    return r

def put(name, data):
    """Writes a file whose name changes with what is in it, so that it can be kept for ever."""
    stem, ext = name.split('.', 1)
    n = f'{stem}-{hashlib.sha256(data).hexdigest()[:10]}.{ext}'
    os.makedirs(os.path.dirname(f'{OUT}/{n}'), exist_ok=True)
    open(f'{OUT}/{n}', 'wb').write(data)
    return n

def press(b): return gzip.compress(b, 9, mtime=0)

def engine(kind, zipped):
    size = 0
    with zipfile.ZipFile(f'{WORK}/{zipped}') as z:
        for n in z.namelist():
            if n == 'godot.wasm':
                b = press(z.read(n))
                wasm, size = put(f'files/{kind}.wasm.gz', b), len(b)
            elif n.endswith('.worklet.js'): open(f'{OUT}/{n.replace("godot", kind, 1)}', 'wb').write(z.read(n))
            elif n == 'godot.js':
                s = z.read(n).decode()
                # touches on a turned picture; and the game file is taken over, not copied
                s, a = re.subn(r'computePosition:function\(evt,rect\)\{.*?return\[x,y\]\}', 'computePosition:function(evt,rect){return window.owPosition(evt,rect)}', s, count=1)
                s, b = re.subn(r'FS\.writeFile\(path,new Uint8Array\(buffer\)\)', 'window.owWrite(FS,path,buffer)', s, count=1)
                # a sound that starts before its bus is known went to bus -1, which stopped the whole game
                s, c = re.subn(r'static getBus\(index\)\{', 'static getBus(index){if(!(index>=0&&index<GodotAudio.buses.length))index=0;', s, count=1)
                # every play of a sound made a new copy of the whole recording: 20 MB a second, until Safari closed the page
                s, e = re.subn(r'getAudioBuffer\(\)\{return this\._duplicateAudioBuffer\(\)\}', 'getAudioBuffer(){return this._audioBuffer}', s, count=1)
                # the page has made the graphics programs beforehand (play.html, "ready-made")
                for old, new in (('GLctx.shaderSource(GL.shaders[shader],source)', 'if(!window.owShader(GL.shaders[shader],source))GLctx.shaderSource(GL.shaders[shader],source)'),
                                 ('_glCompileShader=shader=>{', '_glCompileShader=shader=>{if(GL.shaders[shader].owNo!==undefined)return;'),
                                 ('_glGetShaderiv=(shader,pname,p)=>{', '_glGetShaderiv=(shader,pname,p)=>{if(p&&pname==35713&&GL.shaders[shader].owNo!==undefined){(growMemViews(),HEAP32)[p>>2]=1;return}'),
                                 ('_glAttachShader=(program,shader)=>{', '_glAttachShader=(program,shader)=>{(GL.programs[program].owParts||=[]).push(GL.shaders[shader]);'),
                                 ('program=GL.programs[program];GLctx.linkProgram(program);', 'program=GL.programs[program]=window.owLink(GLctx,GL.programs[program]);')):
                    if kind == 'simple': new = new.replace('(growMemViews(),HEAP32)', 'HEAP32')
                    assert s.count(old) == 1, 'the engine has changed: ' + old
                    s = s.replace(old, new)
                assert e == 1 and a == 1 and b == 1 and c == 1, 'the engine has changed'
                js = put(f'{kind}.js', s.encode())
    return {'js': js, 'wasm': wasm, 'size': size}

def main():
    godot = tools()
    say('tools are here')
    run(godot, '--headless', '--import')
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    b = {'piece': PIECE, 'engines': {}}
    f = f'{WORK}/game.pck'
    r = run(godot, '--headless', '--path', '.', '--export-pack', 'Browser', f)
    if not os.path.exists(f): raise SystemExit(r.stdout[-3000:])
    d = open(f, 'rb').read()
    os.remove(f)
    parts = [d[i:i + PIECE] for i in range(0, len(d), PIECE)]      # nearly all of it is pressed already
    b['pack'] = {'whole': len(d), 'parts': [put(f'files/game-{i}.bin', p) for i, p in enumerate(parts)]}
    say(len(d), 'bytes to download')
    for kind, z in (('full', 'web_release.zip'), ('simple', 'web_nothreads_release.zip')): b['engines'][kind] = engine(kind, z)
    b['cities'] = {os.path.basename(f)[:-5]: put('files/' + os.path.basename(f)[:-5] + '.bin', open(f, 'rb').read()) for f in sorted(glob.glob(f'{GAME}/places/*.city'))}
    left = re.search(r'name="Browser".*?exclude_filter="(.*?)"', open(f'{GAME}/export_presets.cfg').read(), re.S)[1]
    b['music'] = {n: put(f'music/{n}.mp3', open(f'{GAME}/sounds/{n}.mp3', 'rb').read()) for n in re.findall(r'sounds/([\w-]+)\.mp3', left)}
    b['shaders'] = put('files/shaders.gz', open(f'{HERE}/shaders.gz', 'rb').read())
    version = re.search(r'config/version="(.*?)"', open(f'{GAME}/project.godot').read())[1]
    b['version'] = version
    page = open(f'{HERE}/play.html').read()
    b['page'] = hashlib.sha256(page.encode()).hexdigest()[:6]
    b['id'] = version + '-' + hashlib.sha256(json.dumps(b, sort_keys=True).encode()).hexdigest()[:6]
    for a, n in (('ui/sofia.ttf', 'sofia.ttf'), ('ui/overpass.ttf', 'overpass.ttf'), ('store/2-sydney.jpg', 'front.jpg'), ('store/icon-512.png', 'icon.png'), ('CREDITS.txt', 'credits.txt'), ('web/app.webmanifest', 'app.webmanifest')): shutil.copy(f'{GAME}/{a}', f'{OUT}/{n}')
    page = page.replace('/*BUILD*/{}', json.dumps(b))
    open(f'{OUT}/index.html', 'w').write(page)
    json.dump({'id': b['id'], 'version': version}, open(f'{OUT}/build.json', 'w'))
    say('done', b['id'], sum(os.path.getsize(f) for f in glob.glob(f'{OUT}/**', recursive=True) if os.path.isfile(f)) // 1000000, 'MB in all')

main()
