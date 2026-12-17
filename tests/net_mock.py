"""A small stand-in for Firebase, for the online tests: the bits of the Realtime Database's REST API the game uses
(GET, PUT, PATCH, DELETE, server timestamps, print=silent, and streaming a path as server-sent events) and anonymous
sign-in (identitytoolkit's accounts:signUp and securetoken's token). It does not check the database rules: run the
real Firebase emulator for that (ONLINE_SETUP.md, Testing). Use it from a test with

    from net_mock import serve
    url, stop = serve()          # a free port on 127.0.0.1; stop() shuts it down

and point the game at it with window.__phNet = { apiKey: 'test', databaseURL: url, authURL: url + '/identitytoolkit.googleapis.com',
tokenURL: url + '/securetoken.googleapis.com' }. Or run it on its own: python tests/net_mock.py [port]
"""
import json, queue, sys, threading, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

LOCK = threading.Lock()
DATA = {}
LISTENERS = []  # (path parts, queue)


def parts(path):
    return [p for p in path.strip('/').split('/') if p]


def get_at(keys):
    o = DATA
    for k in keys:
        if not isinstance(o, dict) or k not in o:
            return None
        o = o[k]
    return o


def server_values(v):
    if isinstance(v, dict):
        if v.get('.sv') == 'timestamp' and len(v) == 1:
            return int(time.time() * 1000)
        out = {k: server_values(x) for k, x in v.items() if x is not None}
        return out or None
    if isinstance(v, list):
        return [server_values(x) for x in v] or None  # (Firebase hands arrays back as arrays; an empty one vanishes)
    return v


def set_at(keys, v):
    global DATA
    if not keys:
        DATA = v if isinstance(v, dict) else {}
        return
    o = DATA
    for k in keys[:-1]:
        if not isinstance(o.get(k), dict):
            o[k] = {}
        o = o[k]
    if v is None:
        o.pop(keys[-1], None)
    else:
        o[keys[-1]] = v
    # (empty nodes vanish, as in Firebase)
    for n in range(len(keys) - 1, 0, -1):
        node = get_at(keys[:n])
        if isinstance(node, dict) and not node:
            set_at(keys[:n], None)


def tell(keys, kind, data):
    """Tell every listener what changed at keys (a put of data, or a patch merging data's children)."""
    for lk, q in list(LISTENERS):
        if keys[:len(lk)] == lk:
            rel = '/' + '/'.join(keys[len(lk):])
            q.put((kind, rel, data))
        elif lk[:len(keys)] == keys:
            q.put(('put', '/', get_at(lk)))


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT, PATCH, POST, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def reply(self, code, obj=None, silent=False):
        body = b'' if silent or code == 204 else json.dumps(obj).encode()
        self.send_response(204 if silent else code)
        self.cors()
        if body:
            self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if body:
            self.wfile.write(body)

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        return self.rfile.read(n).decode() if n else ''

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def route(self):
        u = urlparse(self.path)
        return u.path, parse_qs(u.query)

    def do_POST(self):
        path, q = self.route()
        raw = self.body()
        if path.endswith('/v1/accounts:signUp'):
            uid = uuid.uuid4().hex[:24]
            return self.reply(200, {'idToken': 'tok-' + uid, 'refreshToken': 'rt-' + uid, 'expiresIn': '3600', 'localId': uid})
        if path.endswith('/v1/token'):
            form = parse_qs(raw)
            uid = (form.get('refresh_token', ['rt-x'])[0])[3:]
            return self.reply(200, {'id_token': 'tok-' + uid, 'refresh_token': 'rt-' + uid, 'expires_in': '3600', 'user_id': uid})
        return self.reply(404, {'error': 'not here'})

    def write(self, kind):
        path, q = self.route()
        keys = parts(path[:-5] if path.endswith('.json') else path)
        silent = q.get('print', [''])[0] == 'silent'
        try:
            v = None if kind == 'DELETE' else json.loads(self.body() or 'null')
        except ValueError:
            return self.reply(400, {'error': 'Invalid data; couldn\'t parse JSON object.'})
        with LOCK:
            if kind == 'PATCH':
                for k, x in (v or {}).items():
                    set_at(keys + parts(k), server_values(x))
                tell(keys, 'patch', {k: get_at(keys + parts(k)) for k in (v or {})})
            else:
                v = server_values(v)
                set_at(keys, v)
                tell(keys, 'put', v)
            out = get_at(keys)
        return self.reply(200, out, silent)

    def do_PUT(self):
        self.write('PUT')

    def do_PATCH(self):
        self.write('PATCH')

    def do_DELETE(self):
        self.write('DELETE')

    def do_GET(self):
        path, q = self.route()
        keys = parts(path[:-5] if path.endswith('.json') else path)
        if 'text/event-stream' not in (self.headers.get('Accept') or ''):
            with LOCK:
                v = get_at(keys)
            return self.reply(200, v)
        # a stream: the whole path now, then every change under it
        mq = queue.Queue()
        with LOCK:
            LISTENERS.append((keys, mq))
            first = get_at(keys)
        self.send_response(200)
        self.cors()
        self.send_header('Content-Type', 'text/event-stream')
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        try:
            self.send_event('put', '/', first)
            while True:
                try:
                    kind, rel, data = mq.get(timeout=20)
                    self.send_event(kind, rel, data)
                except queue.Empty:
                    self.wfile.write(b'event: keep-alive\ndata: null\n\n')
                    self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            with LOCK:
                LISTENERS[:] = [x for x in LISTENERS if x[1] is not mq]

    def send_event(self, kind, rel, data):
        self.wfile.write(('event: %s\ndata: %s\n\n' % (kind, json.dumps({'path': rel, 'data': data}))).encode())
        self.wfile.flush()


def serve(port=0):
    """Start the stand-in on 127.0.0.1 (a free port unless given). Returns its base URL and a function to stop it."""
    srv = ThreadingHTTPServer(('127.0.0.1', port), H)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d' % srv.server_address[1], srv.shutdown


def reset():
    with LOCK:
        DATA.clear()


if __name__ == '__main__':
    url, _ = serve(int(sys.argv[1]) if len(sys.argv) > 1 else 9050)
    print('Firebase stand-in at', url, '(Ctrl+C stops it)')
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass
