const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

// Load local .env values without requiring an external package.
const ENV_FILE = path.join(__dirname, '.env');
if (fs.existsSync(ENV_FILE)) {
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index < 1) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('\"') && value.endsWith('\"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'store.json');
const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@primelogistics.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ChangeThisPassword123!';
const SESSION_SECRET = process.env.SESSION_SECRET || 'development-only-change-this-secret';


if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const initial = {
  services: [
    { id: 'rentals-decor', name: 'Rentals & Decor', description: 'Stylish rentals and stunning décor that transform every space.', icon: '✦', active: true },
    { id: 'facility-management', name: 'Facility Management', description: 'Efficient management for clean, safe and well-maintained facilities.', icon: '⌂', active: true },
    { id: 'procurement', name: 'Procurement', description: 'Smart sourcing. Quality products. Best value.', icon: '▤', active: true },
    { id: 'event-planning', name: 'Event Planning & Total Coordination', description: 'End-to-end planning and flawless execution. We handle it all.', icon: '◇', active: true },
    { id: 'gifts-hampers', name: 'Occasional Gifts & Hampers', description: 'Thoughtful gifts and hampers for every occasion.', icon: '▧', active: true },
    { id: 'graphic-design', name: 'Graphic Design & Printing', description: 'Creative design. Quality printing. Strong impressions.', icon: '✎', active: true }
  ],
  bookings: [], messages: [], gallery: [], settings: {
    companyName: 'Prime Logistics', tagline: 'Where Passion Meets Solution', phone1: '0542 637 579', phone2: '0209 199 775', email: 'prime.logisticsghana@gmail.com', website: 'www.primelogistics.com', address: 'Shiashie, in the Raincoat Building, opposite Cedar Mountain Church, East Legon, Accra', about: 'Your trusted partner for seamless solutions that bring ideas to life and experiences that leave a lasting impression.'
  }
};
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
function readDB() { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return structuredClone(initial); } }
function writeDB(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function json(res, status, data) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); }
function parseCookies(header='') { return Object.fromEntries(header.split(';').map(x => x.trim().split('=').map(decodeURIComponent)).filter(x => x.length === 2)); }
function tokenFor(id) { return crypto.createHmac('sha256', SESSION_SECRET).update(id).digest('hex'); }
function makeSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function auth(req) {
  const raw = parseCookies(req.headers.cookie || '').plsid;
  if (!raw) return false;
  const parts = raw.split('.');
  if (parts.length !== 2) return false;
  const [payload, supplied] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(supplied), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).exp > Date.now(); }
  catch { return false; }
}
function readBody(req) { return new Promise((resolve, reject) => { let data=''; req.on('data', c => { data += c; if (data.length > 1_000_000) { reject(new Error('Request too large')); req.destroy(); } }); req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('Invalid JSON')); } }); req.on('error', reject); }); }
function safeText(v, max=1500) { return String(v ?? '').trim().slice(0, max); }
function id() { return crypto.randomUUID(); }
function sendFile(res, file) { const ext = path.extname(file); const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'}; fs.readFile(file, (err, data) => { if (err) { res.writeHead(404); return res.end('Not found'); } res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'X-Content-Type-Options':'nosniff' }); res.end(data); }); }
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  if (req.method === 'GET' && p.startsWith('/api/')) {
    const db = readDB();
    if (p === '/api/public') return json(res, 200, { services: db.services.filter(s=>s.active), settings: db.settings, gallery: db.gallery });
    if (p === '/api/admin/session') return json(res, 200, { authenticated: auth(req), email: auth(req) ? ADMIN_EMAIL : null });
    if (p.startsWith('/api/admin/')) {
      if (!auth(req)) return json(res, 401, { error: 'Please sign in.' });
      if (p === '/api/admin/data') return json(res, 200, { bookings: db.bookings, messages: db.messages, services: db.services, gallery: db.gallery, settings: db.settings });
    }
  }
  if (req.method === 'POST' && p.startsWith('/api/')) {
    let body; try { body = await readBody(req); } catch(e) { return json(res, 400, { error: e.message }); }
    const db = readDB();
    if (p === '/api/bookings') {
      const required = ['name','email','phone','service','date','location','details'];
      if (required.some(k => !safeText(body[k], 2000))) return json(res, 400, { error: 'Please complete all required fields.' });
      const booking = { id: id(), reference: 'PL-' + Date.now().toString().slice(-7), name:safeText(body.name,100), email:safeText(body.email,160), phone:safeText(body.phone,40), service:safeText(body.service,120), date:safeText(body.date,30), location:safeText(body.location,200), details:safeText(body.details,2000), status:'Pending', adminNote:'', createdAt:new Date().toISOString() };
      db.bookings.unshift(booking); writeDB(db); return json(res, 201, { ok:true, reference:booking.reference, message:'Your booking request has been received.' });
    }
    if (p === '/api/messages') {
      if (!safeText(body.name) || !safeText(body.email) || !safeText(body.message)) return json(res,400,{error:'Please complete the required fields.'});
      db.messages.unshift({id:id(),name:safeText(body.name,100),email:safeText(body.email,160),phone:safeText(body.phone,40),message:safeText(body.message,2000),createdAt:new Date().toISOString(),status:'New'}); writeDB(db); return json(res,201,{ok:true});
    }
    if (p === '/api/admin/login') {
      if (safeText(body.email).toLowerCase() !== ADMIN_EMAIL.toLowerCase()) return json(res,401,{error:'Invalid email or password.'});
      const a = Buffer.from(String(body.password || '')); const b = Buffer.from(ADMIN_PASSWORD);
      if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return json(res,401,{error:'Invalid email or password.'});
      const session = makeSession();
      res.writeHead(200,{'Content-Type':'application/json','Set-Cookie':`plsid=${encodeURIComponent(session)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${process.env.NODE_ENV==='production'?'; Secure':''}`,'Cache-Control':'no-store'}); return res.end(JSON.stringify({ok:true}));
    }
    if (p === '/api/admin/logout') { res.writeHead(200,{'Content-Type':'application/json','Set-Cookie':'plsid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'}); return res.end('{"ok":true}'); }
    if (p.startsWith('/api/admin/')) {
      if (!auth(req)) return json(res,401,{error:'Please sign in.'});
      if (p === '/api/admin/bookings/update') { const b=db.bookings.find(x=>x.id===body.id); if(!b)return json(res,404,{error:'Booking not found.'}); if(!['Pending','Approved','Declined','Confirmed','Completed'].includes(body.status))return json(res,400,{error:'Invalid status.'}); b.status=body.status;b.adminNote=safeText(body.adminNote,1000);writeDB(db);return json(res,200,{ok:true}); }
      if (p === '/api/admin/services/save') { const s={id:safeText(body.id,100)||id(),name:safeText(body.name,100),description:safeText(body.description,500),icon:safeText(body.icon,8)||'✦',active:body.active!==false}; if(!s.name)return json(res,400,{error:'Service name is required.'}); const i=db.services.findIndex(x=>x.id===s.id); if(i>=0)db.services[i]=s;else db.services.push(s);writeDB(db);return json(res,200,{ok:true}); }
      if (p === '/api/admin/services/delete') { db.services=db.services.filter(x=>x.id!==body.id);writeDB(db);return json(res,200,{ok:true}); }
      if (p === '/api/admin/settings') { for(const k of ['companyName','tagline','phone1','phone2','email','website','address','about']) db.settings[k]=safeText(body[k],1500);writeDB(db);return json(res,200,{ok:true}); }
      if (p === '/api/admin/gallery/add') { const item={id:id(),title:safeText(body.title,100),imageUrl:safeText(body.imageUrl,1000),description:safeText(body.description,300)}; if(!item.title||!/^https:\/\//i.test(item.imageUrl))return json(res,400,{error:'Enter a title and secure https image URL.'});db.gallery.unshift(item);writeDB(db);return json(res,201,{ok:true}); }
      if (p === '/api/admin/gallery/delete') {db.gallery=db.gallery.filter(x=>x.id!==body.id);writeDB(db);return json(res,200,{ok:true});}
      if (p === '/api/admin/messages/read') { const m=db.messages.find(x=>x.id===body.id);if(m)m.status='Read';writeDB(db);return json(res,200,{ok:true}); }
    }
  }
  const requested = p === '/' ? 'index.html' : p.replace(/^\//,'');
  const target = path.resolve(PUBLIC, requested);
  if (!target.startsWith(PUBLIC + path.sep) && target !== path.join(PUBLIC,'index.html')) { res.writeHead(403);return res.end('Forbidden'); }
  sendFile(res,target);
});
server.listen(PORT, () => console.log(`Prime Logistics website running at http://localhost:${PORT}`));
