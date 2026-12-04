
// ===== Settings: CHANGE to match your backend =====
const API_BASE = "http://localhost:8085/api/v1";
const API = {
  profile:    `${API_BASE}/user/me`,
  hostels:    `${API_BASE}/hostel/all`,        // hostels of the logged-in landlord (found from the token)
  rooms:      `${API_BASE}/room/all`,              // ?hostelId=&page=&size=
  bookings:   `${API_BASE}/booking/landlord`,      // bookings on the landlord's rooms
  payments:   `${API_BASE}/payment/landlord`,      // payments received by the landlord
  caretakers: `${API_BASE}/caretaker/all`          // caretakers of the landlord
};
const IMAGE_BASE_URL = "https://springapplicationstorage.s3.eu-north-1.amazonaws.com/";
const LOGIN_PAGE = "/HTML/Html/login.html";
const PAGE_SIZE = 100;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => 'Ksh ' + Number(n || 0).toLocaleString('en-KE');
const pretty = s => String(s || '').replace(/^ROLE_/, '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());
const pick = (o, keys) => { for (const k of keys) if (o?.[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return ''; };
const asList = d => Array.isArray(d) ? d : (d?.content || d?.data || []);
const fmtDate = v => { const d = new Date(v); return v && !isNaN(d) ? d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '–'; };

/* ---------- Login guard: landlords only ---------- */
function readSession(){
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (p.exp && p.exp * 1000 < Date.now()) return null;        // expired
    return { token, role: p.role };
  } catch { return null; }
}
function toLogin(){
  localStorage.removeItem('token');
  location.replace(`${LOGIN_PAGE}?returnUrl=${encodeURIComponent(location.pathname)}`);
}
const session = readSession();
if (!session || session.role !== 'ROLE_LANDLORD'){ toLogin(); throw new Error('Landlord login required'); }

// UPDATED: the token is read fresh for every request, and sent with it.
// The backend uses this token to know which landlord is asking, so it can
// return only that landlord's hostels, rooms, bookings and payments.
async function api(url){
  const current = readSession();                          // NEW: check the token again before each request
  if (!current){ toLogin(); throw new Error('Session expired'); }

  const res = await fetch(url, {
    headers: {
      'Authorization': 'Bearer ' + current.token,         // NEW: token travels with the request
      'Accept': 'application/json'
    }
  });
  if (res.status === 401 || res.status === 403){ toLogin(); throw new Error('Session expired'); }
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

function toast(text){
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 5000);
}

function imageUrl(key){
  if (!key) return '';
  if (/^https?:\/\//i.test(key)) return key;
  return IMAGE_BASE_URL + String(key).replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
}
const img = (key, alt) => key
  ? `<img src="${esc(imageUrl(key))}" alt="${esc(alt)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;ph&quot;></div>'">`
  : '<div class="ph"></div>';

function pillFor(status){
  const s = String(status || '').toUpperCase();
  if (/(AVAILABLE|APPROV|CONFIRM|ACTIVE|PAID|COMPLETE|SUCCESS)/.test(s)) return 'ok';
  if (/(PEND|PROCESS|PARTIAL)/.test(s)) return 'warn';
  if (/(OCCUPIED|REJECT|CANCEL|FAIL|OVERDUE)/.test(s)) return 'bad';
  return 'off';
}
const pill = status => `<span class="pill ${pillFor(status)}">${esc(pretty(status) || 'Unknown')}</span>`;

function setState(name, text, isError){
  const el = document.querySelector(`[data-state="${name}"]`);
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('error', !!isError);
}

function renderTable(tableEl, cols, rows){
  tableEl.innerHTML =
    `<thead><tr>${cols.map(c => `<th class="${c.cls || ''}">${esc(c.label)}</th>`).join('')}</tr></thead>` +
    `<tbody>${rows.map(r => `<tr>${cols.map(c => `<td class="${c.cls || ''}">${c.get(r)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  tableEl.hidden = false;
}

/* ---------- Data (each loaded once, then cached) ---------- */
const cache = {};
const once = (key, fn) => cache[key] || (cache[key] = fn().catch(err => { delete cache[key]; throw err; }));

const hostelId = h => pick(h, ['hostelId', 'id', 'hostel_id']);
const roomId = r => pick(r, ['id', 'roomId']);

// UPDATED: the landlord's hostels are requested with the token (sent inside api()).
const loadHostels = () => once('hostels', async () => asList(await api(API.hostels)));

const loadRooms = () => once('rooms', async () => {
  const hostels = await loadHostels();
  const all = [];
  for (const h of hostels){
    const id = hostelId(h);
    if (id === '') continue;
    for (let page = 0; page < 100; page++){
      const data = await api(`${API.rooms}?hostelId=${encodeURIComponent(id)}&page=${page}&size=${PAGE_SIZE}`);
      const batch = asList(data);
      batch.forEach(r => all.push({ ...r, _hostelId: id, _hostelName: h.hostelName }));
      const last = Array.isArray(data) ? batch.length < PAGE_SIZE : (data.last !== undefined ? data.last : batch.length < PAGE_SIZE);
      if (last || !batch.length) break;
    }
  }
  return all;
});

const loadBookings   = () => once('bookings',   async () => asList(await api(API.bookings)));
const loadPayments   = () => once('payments',   async () => asList(await api(API.payments)));
const loadCaretakers = () => once('caretakers', async () => asList(await api(API.caretakers)));

/* ---------- 1. Overview ---------- */
async function showOverview(){
  const [hostels, rooms, bookings] = await Promise.allSettled([loadHostels(), loadRooms(), loadBookings()]);

  if (hostels.status === 'fulfilled') $('sHostels').textContent = hostels.value.length;
  if (rooms.status === 'fulfilled'){
    const list = rooms.value;
    const count = s => list.filter(r => r.roomStatus === s).length;
    const occupied = count('OCCUPIED'), total = list.length;
    const pct = total ? (occupied / total * 100) : 0;
    $('sRooms').textContent = total;
    $('sOccupied').textContent = occupied;
    $('sAvailable').textContent = count('AVAILABLE');
    $('occPct').textContent = pct.toFixed(1) + '%';
    $('occText').textContent = `${occupied} / ${total} rooms`;
    $('occFill').style.width = pct + '%';
    $('occBar').setAttribute('aria-valuenow', Math.round(pct));
  } else {
    toast('Could not load room statistics.');
  }

  const list = $('activityList');
  if (bookings.status === 'fulfilled' && bookings.value.length){
    const recent = [...bookings.value]
      .sort((a, b) => new Date(pick(b, ['createdAt', 'bookingDate', 'date'])) - new Date(pick(a, ['createdAt', 'bookingDate', 'date'])))
      .slice(0, 5);
    list.innerHTML = recent.map(b => {
      const who = pick(b, ['tenantName', 'clientName', 'fullName', 'name']) || 'A tenant';
      const room = pick(b, ['roomNumber', 'room']);
      return `<li><span>${esc(who)} booked ${room ? 'room ' + esc(room) : 'a room'} ${pill(pick(b, ['status', 'bookingStatus']))}</span>
        <time>${esc(fmtDate(pick(b, ['createdAt', 'bookingDate', 'date'])))}</time></li>`;
    }).join('');
  } else {
    list.innerHTML = '<li class="muted">No recent activity.</li>';
  }
}

/* ---------- 2. Hostels ---------- */
async function showHostels(){
  setState('hostels', 'Loading hostels...');
  try {
    const hostels = await loadHostels();
    if (!hostels.length){ $('hostelGrid').innerHTML = ''; return setState('hostels', 'No hostels yet. Choose Manage hostels to add one.'); }
    setState('hostels', '');
    $('hostelGrid').innerHTML = hostels.map(h => `<article class="card">
      ${img(pick(h, ['hostelImage', 'hostelPhoto']), h.hostelName)}
      <div class="card-body">
        <div class="row"><h4>${esc(h.hostelName)}</h4><span class="pill off">${esc(pretty(h.location))}</span></div>
        <p>${esc(h.address)}</p>
        <p>${esc(h.totalRooms)} rooms</p>
      </div></article>`).join('');
  } catch (e) {
    if (e.message === 'Session expired') return;           // NEW: already redirecting to login
    console.error(e); setState('hostels', 'Could not load hostels.', true);
  }
}

/* ---------- 3. Rooms ---------- */
function drawRooms(){
  const rooms = cache.rooms ? cache.roomsData || [] : [];
  const h = $('roomHostel').value, s = $('roomStatus').value;
  const list = rooms.filter(r => (!h || String(r._hostelId) === h) && (!s || r.roomStatus === s));
  setState('rooms', list.length ? '' : 'No rooms match these filters.');
  $('roomGrid').innerHTML = list.map(r => `<article class="card">
    ${img(r.roomImage, 'Room ' + r.roomNumber)}
    <div class="card-body">
      <div class="row"><h4>Room ${esc(r.roomNumber)}</h4>${pill(r.roomStatus)}</div>
      <p>${esc(r._hostelName)}</p>
      <div class="price">${esc(money(r.monthlyRent))} <small>/ month</small></div>
    </div></article>`).join('');
}
async function showRooms(){
  setState('rooms', 'Loading rooms...');
  try {
    cache.roomsData = await loadRooms();
    const hostels = await loadHostels();
    $('roomHostel').innerHTML = '<option value="">All hostels</option>' +
      hostels.map(h => `<option value="${esc(hostelId(h))}">${esc(h.hostelName)}</option>`).join('');
    drawRooms();
  } catch (e) {
    if (e.message === 'Session expired') return;
    console.error(e); setState('rooms', 'Could not load rooms.', true);
  }
}
$('roomHostel').addEventListener('change', drawRooms);
$('roomStatus').addEventListener('change', drawRooms);

/* ---------- 4. Tenants and bookings ---------- */
const bookingCols = [
  { label: 'Tenant',  get: b => esc(pick(b, ['tenantName', 'clientName', 'fullName', 'name']) || '–') },
  { label: 'Hostel',  get: b => esc(pick(b, ['hostelName', 'hostel']) || '–') },
  { label: 'Room',    get: b => esc(pick(b, ['roomNumber', 'room']) || '–') },
  { label: 'Date',    get: b => esc(fmtDate(pick(b, ['createdAt', 'bookingDate', 'date']))) },
  { label: 'Status',  get: b => pill(pick(b, ['status', 'bookingStatus'])) }
];
async function showBookings(){
  setState('bookings', 'Loading bookings...');
  try {
    const list = await loadBookings();
    if (!list.length){ $('bookingTable').hidden = true; return setState('bookings', 'No bookings yet.'); }
    setState('bookings', '');
    renderTable($('bookingTable'), bookingCols, list);
  } catch (e) {
    if (e.message === 'Session expired') return;
    console.error(e); setState('bookings', 'Could not load bookings.', true);
  }
}
async function showTenants(){
  setState('tenants', 'Loading tenants...');
  try {
    const list = await loadBookings();
    // A tenant is anyone with an approved or active booking.
    const tenants = list.filter(b => /(APPROV|CONFIRM|ACTIVE|OCCUPI)/i.test(pick(b, ['status', 'bookingStatus'])));
    if (!tenants.length){ $('tenantTable').hidden = true; return setState('tenants', 'No tenants yet.'); }
    setState('tenants', '');
    renderTable($('tenantTable'), [
      { label: 'Tenant', get: b => esc(pick(b, ['tenantName', 'clientName', 'fullName', 'name']) || '–') },
      { label: 'Phone',  get: b => esc(pick(b, ['phoneNumber', 'phone', 'tenantPhone']) || '–') },
      { label: 'Hostel', get: b => esc(pick(b, ['hostelName', 'hostel']) || '–') },
      { label: 'Room',   get: b => esc(pick(b, ['roomNumber', 'room']) || '–') },
      { label: 'Since',  get: b => esc(fmtDate(pick(b, ['createdAt', 'bookingDate', 'date']))) }
    ], tenants);
  } catch (e) {
    if (e.message === 'Session expired') return;
    console.error(e); setState('tenants', 'Could not load tenants.', true);
  }
}

/* ---------- 5. Payments ---------- */
async function showPayments(){
  setState('payments', 'Loading payments...');
  try {
    const list = await loadPayments();
    if (!list.length){ $('paymentTable').hidden = true; $('payStats').hidden = true; return setState('payments', 'No payments recorded yet.'); }
    setState('payments', '');
    const paid = p => /(PAID|COMPLETE|SUCCESS)/i.test(pick(p, ['status', 'paymentStatus']));
    const amount = p => Number(pick(p, ['amount', 'amountPaid']) || 0);
    $('pCollected').textContent = money(list.filter(paid).reduce((s, p) => s + amount(p), 0));
    $('pPending').textContent = money(list.filter(p => !paid(p)).reduce((s, p) => s + amount(p), 0));
    $('pCount').textContent = list.length;
    $('payStats').hidden = false;
    renderTable($('paymentTable'), [
      { label: 'Tenant', get: p => esc(pick(p, ['tenantName', 'clientName', 'fullName', 'name']) || '–') },
      { label: 'Reference', get: p => esc(pick(p, ['reference', 'transactionCode', 'invoiceNumber']) || '–') },
      { label: 'Date', get: p => esc(fmtDate(pick(p, ['paymentDate', 'createdAt', 'date']))) },
      { label: 'Amount', cls: 'num', get: p => esc(money(amount(p))) },
      { label: 'Status', get: p => pill(pick(p, ['status', 'paymentStatus'])) }
    ], list);
  } catch (e) {
    if (e.message === 'Session expired') return;
    console.error(e); setState('payments', 'Could not load payments.', true);
  }
}

/* ---------- 6. Caretakers ---------- */
async function showCaretakers(){
  setState('caretakers', 'Loading caretakers...');
  try {
    const list = await loadCaretakers();
    if (!list.length){ $('caretakerTable').hidden = true; return setState('caretakers', 'No caretakers yet.'); }
    setState('caretakers', '');
    renderTable($('caretakerTable'), [
      { label: 'Name',  get: c => esc(pick(c, ['fullName', 'name', 'caretakerName']) || '–') },
      { label: 'Phone', get: c => esc(pick(c, ['phoneNumber', 'phone']) || '–') },
      { label: 'Email', get: c => esc(pick(c, ['email']) || '–') },
      { label: 'Assigned to', get: c => esc(pick(c, ['hostelName', 'plot', 'plotName']) || '–') }
    ], list);
  } catch (e) {
    if (e.message === 'Session expired') return;
    console.error(e); setState('caretakers', 'Could not load caretakers.', true);
  }
}

/* ---------- 7. Reports ---------- */
function chartRow(label, value, total, cls, valueText){
  const pct = total ? Math.round(value / total * 100) : 0;
  return `<div class="chart-row"><span>${esc(label)}</span>
    <div class="bar ${cls || ''}"><i style="width:${pct}%"></i></div>
    <span class="val">${esc(valueText || `${value} (${pct}%)`)}</span></div>`;
}
async function showReports(){
  setState('reports', 'Preparing reports...');
  try {
    const rooms = await loadRooms();
    if (!rooms.length){ $('reportBody').hidden = true; return setState('reports', 'Add rooms to see reports.'); }
    setState('reports', '');

    const rent = r => Number(r.monthlyRent || 0);
    const sum = list => list.reduce((s, r) => s + rent(r), 0);
    $('rPotential').textContent = money(sum(rooms.filter(r => r.roomStatus === 'OCCUPIED')));
    $('rVacant').textContent = money(sum(rooms.filter(r => r.roomStatus === 'AVAILABLE')));
    $('rAvg').textContent = money(Math.round(sum(rooms) / rooms.length));

    const byHostel = {};
    rooms.forEach(r => { (byHostel[r._hostelName] ||= { total: 0, occ: 0 }); byHostel[r._hostelName].total++; if (r.roomStatus === 'OCCUPIED') byHostel[r._hostelName].occ++; });
    $('hostelChart').innerHTML = Object.entries(byHostel)
      .map(([name, v]) => chartRow(name, v.occ, v.total, '', `${v.occ} / ${v.total} occupied`)).join('');

    const statuses = [['AVAILABLE', ''], ['PROCESSING', 'warn'], ['OCCUPIED', 'bad']];
    $('statusChart').innerHTML = statuses
      .map(([s, cls]) => chartRow(pretty(s), rooms.filter(r => r.roomStatus === s).length, rooms.length, cls)).join('');
    $('reportBody').hidden = false;
  } catch (e) {
    if (e.message === 'Session expired') return;
    console.error(e); setState('reports', 'Could not prepare reports.', true);
  }
}

/* ---------- Tabs ---------- */
const views = {
  overview: showOverview, hostels: showHostels, rooms: showRooms, tenants: showTenants,
  bookings: showBookings, payments: showPayments, caretakers: showCaretakers, reports: showReports
};
const tabs = [...document.querySelectorAll('[role=tab]')];

function openTab(name, focus){
  if (!views[name]) name = 'overview';
  tabs.forEach(t => {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $('panel-' + t.dataset.tab).hidden = !on;
    if (on && focus) t.focus();
  });
  history.replaceState(null, '', '#' + name);
  views[name]();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => openTab(t.dataset.tab));
  t.addEventListener('keydown', e => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (move) { e.preventDefault(); openTab(tabs[(i + move + tabs.length) % tabs.length].dataset.tab, true); }
  });
});
window.addEventListener('hashchange', () => openTab(location.hash.slice(1)));

/* ---------- Avatar dropdown + log out ---------- */
const userMenu = $('userMenu'), dropdown = $('dropdown'), avatarBtn = $('avatarBtn');
const setDropdown = open => { dropdown.hidden = !open; avatarBtn.setAttribute('aria-expanded', String(open)); };
avatarBtn.addEventListener('click', e => { e.stopPropagation(); setDropdown(dropdown.hidden); });
document.addEventListener('click', e => { if (!userMenu.contains(e.target)) setDropdown(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setDropdown(false); });
$('logoutBtn').addEventListener('click', () => {
  if (!confirm('Log out of your account?')) return;
  localStorage.removeItem('token');
  sessionStorage.clear();
  location.replace(LOGIN_PAGE);
});

async function loadProfile(){
  try {
    const u = await api(API.profile);
    const name = pick(u, ['fullName', 'name']) || [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || 'Landlord';
    $('ddName').textContent = name;
    $('ddEmail').textContent = u.email || '';
    $('heroSub').textContent = `Welcome back, ${name.split(' ')[0]}. Manage your properties in one place.`;
    avatarBtn.textContent = name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const photo = imageUrl(pick(u, ['profileImage', 'profilePhoto', 'image']));
    if (photo){
      const probe = new Image();
      probe.onload = () => { avatarBtn.style.backgroundImage = `url("${photo}")`; avatarBtn.textContent = ''; };
      probe.src = photo;
    }
  } catch (e) { console.error('Failed to load profile:', e); }
}

loadProfile();
openTab(location.hash.slice(1) || 'overview');