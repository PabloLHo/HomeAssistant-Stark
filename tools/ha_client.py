import json, pathlib, sys, urllib.request, urllib.error, urllib.parse, socket, ssl, base64, os, struct, hashlib

BASE = 'http://192.168.1.43'
WORK = pathlib.Path(__file__).parent
ENV = pathlib.Path(__file__).resolve().parents[1] / '.env'

def http(method, path, data=None, token=None, form=False, headers=None):
    h = dict(headers or {})
    if token:
        h['Authorization'] = 'Bearer ' + token
    if data is not None:
        h['Content-Type'] = 'application/x-www-form-urlencoded' if form else 'application/json'
        data = (urllib.parse.urlencode(data) if form else json.dumps(data)).encode()
    req = urllib.request.Request(BASE + path, data=data, headers=h, method=method)
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=40) as r:
            body = r.read().decode()
            if not body:
                return None
            if body.lstrip().startswith(('{', '[')):
                return json.loads(body)
            for line in body.splitlines():
                if line.startswith('data:'):
                    return json.loads(line[5:].strip())
            return body
    except urllib.error.HTTPError as e:
        return {'http_error': e.code, 'path': path}

class HA:
    def __enter__(self):
        env = {}
        for line in ENV.read_text(encoding='utf-8-sig').splitlines():
            if '=' in line and not line.lstrip().startswith('#'):
                k, v = line.split('=', 1)
                env[k.strip()] = v.strip().strip('\"\'')
        client = BASE + '/'
        flow = http('POST', '/auth/login_flow', {'client_id': client, 'handler': ['homeassistant', None], 'redirect_uri': client + '?auth_callback=1'})
        result = http('POST', '/auth/login_flow/' + flow['flow_id'], {'client_id': client, 'username': env['user'], 'password': env['pass']})
        if result.get('type') != 'create_entry':
            raise RuntimeError('Login failed: ' + str(result.get('errors', result.get('type'))))
        self.tokens = http('POST', '/auth/token', {'grant_type': 'authorization_code', 'code': result['result'], 'client_id': client}, form=True)
        self.token = self.tokens['access_token']
        self.mid = 0
        self.wsid = 0
        self.sock = None
        return self

    def __exit__(self, *args):
        if self.sock:
            self.sock.close()
        http('POST', '/auth/token', {'action': 'revoke', 'token': self.tokens['refresh_token']}, form=True)

    def get(self, path):
        return http('GET', path, token=self.token)

    def _editor_credentials(self):
        if not hasattr(self, '_ingress'):
            info = self.ws('supervisor/api', endpoint='/addons/core_configurator/info', method='get')
            session = self.ws('supervisor/api', endpoint='/ingress/session', method='post')
            self._ingress = (info['ingress_entry'], session['session'])
        return self._ingress

    def editor(self, method, path, data=None, form=False):
        entry, session = self._editor_credentials()
        return http(method, entry + path, data, token=self.token, form=form, headers={'Cookie': 'ingress_session=' + session})

    def editor_upload(self, directory, filename, data):
        if pathlib.PurePosixPath(filename).name != filename or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._' for c in filename):
            raise ValueError('Invalid upload filename')
        entry, session = self._editor_credentials()
        boundary = os.urandom(16).hex()
        body = (
            f'--{boundary}\r\nContent-Disposition: form-data; name="path"\r\n\r\n{directory}\r\n'
            f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{filename}"\r\n'
            'Content-Type: application/octet-stream\r\n\r\n'
        ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
        request = urllib.request.Request(BASE + entry + '/api/upload', body, headers={
            'Authorization': 'Bearer ' + self.token,
            'Cookie': 'ingress_session=' + session,
            'Content-Type': 'multipart/form-data; boundary=' + boundary,
        })
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=40) as response:
            return json.load(response)

    def read_file(self, filename):
        return self.editor('GET', '/api/file?' + urllib.parse.urlencode({'filename': filename}))

    def mcp(self, method, params=None):
        self.mid += 1
        return http('POST', '/api/mcp', {'jsonrpc': '2.0', 'id': self.mid, 'method': method, 'params': params or {}}, token=self.token, headers={'Accept': 'application/json, text/event-stream'})

    def tool(self, name, arguments=None):
        result = self.mcp('tools/call', {'name': name, 'arguments': arguments or {}})
        if 'result' not in result:
            return result
        content = result['result'].get('content', [])
        texts = [c['text'] for c in content if c.get('type') == 'text']
        if len(texts) == 1:
            try:
                return json.loads(texts[0])
            except ValueError:
                return texts[0]
        return result['result']

    def _recv_exact(self, n):
        out = b''
        while len(out) < n:
            piece = self.sock.recv(n - len(out))
            if not piece:
                raise RuntimeError('Websocket closed')
            out += piece
        return out

    def _send(self, obj):
        data = json.dumps(obj).encode()
        mask = os.urandom(4)
        n = len(data)
        head = bytes([0x81, 0x80 | n]) if n < 126 else bytes([0x81, 0xfe]) + struct.pack('!H', n) if n < 65536 else bytes([0x81, 0xff]) + struct.pack('!Q', n)
        self.sock.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _recv(self):
        fragments = b''
        while True:
            a, b = self._recv_exact(2)
            length = b & 127
            if length == 126:
                length = struct.unpack('!H', self._recv_exact(2))[0]
            elif length == 127:
                length = struct.unpack('!Q', self._recv_exact(8))[0]
            mask = self._recv_exact(4) if b & 128 else None
            data = self._recv_exact(length)
            if mask:
                data = bytes(v ^ mask[i % 4] for i, v in enumerate(data))
            if a & 15 == 8:
                raise RuntimeError('Websocket closed by server')
            if a & 15 == 9:
                self.sock.sendall(bytes([0x8a, 0x80 | len(data)]) + b'\0\0\0\0' + data)
                continue
            fragments += data
            if a & 128:
                return json.loads(fragments)

    def ws(self, kind, **params):
        if self.sock is None:
            host = urllib.parse.urlparse(BASE).hostname
            self.sock = socket.create_connection((host, 80), timeout=35)
            key = base64.b64encode(os.urandom(16)).decode()
            request = f'GET /api/websocket HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n'
            self.sock.sendall(request.encode())
            response = b''
            while not response.endswith(b'\r\n\r\n'):
                response += self._recv_exact(1)
            if b' 101 ' not in response.split(b'\r\n')[0]:
                raise RuntimeError('Websocket handshake failed')
            if self._recv().get('type') != 'auth_required':
                raise RuntimeError('Unexpected auth message')
            self._send({'type': 'auth', 'access_token': self.token})
            if self._recv().get('type') != 'auth_ok':
                raise RuntimeError('Websocket authentication failed')
        self.wsid += 1
        self._send({'id': self.wsid, 'type': kind, **params})
        while True:
            message = self._recv()
            if message.get('id') == self.wsid:
                return message.get('result') if message.get('success') else {'ws_error': message.get('error'), 'type': kind}
