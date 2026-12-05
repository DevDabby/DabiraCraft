// DabiraCraft server console (browser page). The Colab cell talks to the same API.
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

let key = params.get('key') || localStorage.getItem('dc_console_key') || '';
let ws = null;
let ready = false;
const history = [];
let histIndex = -1;

function escHtml(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function append(text, kind = 'out') {
  const log = $('log');
  const atBottom = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
  const line = document.createElement('div');
  line.className = kind;
  const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  line.textContent = (kind === 'cmd' ? '' : '[' + t + '] ') + text;
  log.appendChild(line);
  while (log.childNodes.length > 600) log.removeChild(log.firstChild);
  if (atBottom) log.scrollTop = log.scrollHeight;
}

function setStatus(text, state) {
  $('stats').textContent = text;
  $('dot').className = state || '';
}

function connect(k) {
  key = k.trim();
  if (!key) return;
  localStorage.setItem('dc_console_key', key);

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(proto + '//' + location.host + '/ws');

  ws.onopen = () => {
    ws.send(JSON.stringify({ t: 'console', key }));
  };

  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    switch (msg.t) {
      case 'consoleReady':
        ready = true;
        $('login').style.display = 'none';
        setStatus('connected · ' + (msg.players || 0) + ' player' + (msg.players === 1 ? '' : 's'), 'on');
        append('Connected to the DabiraCraft server console. Type /help for commands.', 'sys');
        break;
      case 'consoleOut':
        append(msg.text, msg.kind || 'out');
        break;
      case 'consoleBadKey':
        setStatus('wrong key', 'bad');
        $('keyErr').textContent = 'That key is not right.';
        try { ws.close(); } catch {}
        break;
      case 'consolePlayers': {
        const rows = $('playerRows');
        const list = Array.isArray(msg.list) ? msg.list : [];
        setStatus('connected · ' + list.length + ' player' + (list.length === 1 ? '' : 's'), 'on');
        rows.innerHTML = list.length
          ? list.map((p) => '<div class="p"><div class="n">' + escHtml(p.name) + (p.op ? ' · op' : '') + '</div><div class="m">' + escHtml(p.mode + ' · ' + (p.dim === 'end' ? 'the end' : p.dim) + ' · ' + p.x + ' ' + p.y + ' ' + p.z) + '</div></div>').join('')
          : '<div class="empty">nobody online right now</div>';
        break;
      }
      case 'sys':
        append(msg.text, 'out');
        break;
      case 'players':
        if (msg.count !== undefined) setStatus('connected · ' + msg.count + ' player' + (msg.count === 1 ? '' : 's'), 'on');
        break;
      case 'chat':
        append('<' + msg.name + '> ' + msg.msg, 'chat');
        break;
    }
  };

  ws.onclose = () => {
    if (ready) { setStatus('disconnected — reload to reconnect', 'bad'); append('Disconnected.', 'err'); }
    ready = false;
  };
  ws.onerror = () => { if (!ready) $('keyErr').textContent = 'Could not reach the server.'; };
}

function sendCommand(line) {
  if (!line.trim()) return;
  if (line.trim() === 'clear') { $('log').innerHTML = ''; return; }
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'cmd', line }));
  else append('Not connected.', 'err');
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('input');
  const line = input.value;
  if (line.trim()) { history.push(line); histIndex = history.length; }
  input.value = '';
  sendCommand(line);
});

$('input').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (!history.length) return;
    histIndex = Math.max(0, histIndex - 1);
    $('input').value = history[histIndex] || '';
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    histIndex = Math.min(history.length, histIndex + 1);
    $('input').value = history[histIndex] || '';
  }
});

$('keyBtn').addEventListener('click', () => connect($('keyInput').value));
$('keyInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') connect($('keyInput').value); });

if (key) connect(key);
else { $('login').style.display = 'flex'; $('keyInput').focus(); }
