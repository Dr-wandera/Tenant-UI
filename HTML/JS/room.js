const ROOMS_API = "http://localhost:8085/api/v1/room/all";
const PAGE_SIZE = 100;

const IMAGE_BASE_URL = "https://springapplicationstorage.s3.eu-north-1.amazonaws.com/";

// NEW: booking endpoint. The room id is added to the end of this URL.
// Result: http://localhost:8085/api/v1/booking/5  (5 = room id)
const BOOKING_URL = "http://localhost:8085/api/v1/booking/room";
const LOGIN_PAGE = "/HTML/Html/login.html";   // NEW: adjust to where your login page is

// Hostel id comes from the URL: rooms.html?hostelId=1
const params = new URLSearchParams(window.location.search);
const hostelId = params.get('hostelId') || params.get('id');
const hostelName = params.get('name');

const grid = document.getElementById('roomGrid');
const statusEl = document.getElementById('status');
const statusFilter = document.getElementById('statusFilter');
const summaryEl = document.getElementById('summary');
let rooms = [];

const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="270"><rect width="100%" height="100%" fill="#1f2937"/><text x="50%" y="50%" fill="#6b7280" font-family="sans-serif" font-size="16" text-anchor="middle">No image</text></svg>');

/* ================= NEW: token handling ================= */

// Sends the visitor to the login page and brings them back to this room page afterwards.
function redirectToLogin(){
  localStorage.removeItem('token');
  location.replace(`${LOGIN_PAGE}?returnUrl=${encodeURIComponent(location.pathname + location.search)}`);
}

// Returns the token if it exists and has not expired, otherwise null.
function getValidToken(){
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;   // token has expired
  } catch {
    return null;                                                        // not a valid token
  }
  return token;
}

/* ======================================================== */

function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function getImageUrl(key) {

    // Handle missing image
    if (!key || typeof key !== "string" || !key.trim()) {
        return PLACEHOLDER;
    }

    key = key.trim();

    // If backend already returns a complete URL
    if (/^https?:\/\//i.test(key)) {
        return key;
    }

    // Remove leading slashes
    key = key.replace(/^\/+/, "");

    // Encode individual S3 key segments
    const encodedKey = key
        .split("/")
        .map(segment => encodeURIComponent(segment))
        .join("/");

    return IMAGE_BASE_URL + encodedKey;
}

const formatMoney = n => 'Ksh ' + Number(n || 0).toLocaleString('en-KE');
const formatStatus = s => String(s || '').toUpperCase();
const statusClass = s => ({AVAILABLE:'pill-available', OCCUPIED:'pill-occupied'}[s] || 'pill-processing');

function render(list){
  grid.innerHTML = '';
  statusEl.className = 'status';
  statusEl.textContent = list.length ? '' : 'No rooms found.';

  list.forEach(r => {
    const available = r.roomStatus === 'AVAILABLE';
    const roomId = r.id ?? r.roomId;
    const details = r.description || [r.roomType, r.furnished ? 'Furnished' : ''].filter(Boolean).join(' · ');
    const hasPhoto = !!r.roomImage;

    const card = document.createElement('article');
    card.className = 'room-card';
    card.innerHTML = `
      <img class="room-img" src="${escapeHtml(getImageUrl(r.roomImage))}" alt="Room ${escapeHtml(r.roomNumber)}" loading="lazy">
      <div class="room-body">
        <div class="room-top">
          <h3>Room ${escapeHtml(r.roomNumber)}</h3>
          <span class="pill ${statusClass(r.roomStatus)}">${escapeHtml(formatStatus(r.roomStatus))}</span>
        </div>
        ${details ? `<p class="room-details">${escapeHtml(details)}</p>` : ''}
        <div class="room-price">${escapeHtml(formatMoney(r.monthlyRent))} <small>/ month</small></div>
        <div class="room-footer">
          <span class="room-id">${roomId !== undefined ? 'Room ID: ' + escapeHtml(roomId) : ''}</span>
          <span class="pill ${hasPhoto ? 'pill-available' : 'pill-processing'}">${hasPhoto ? 'Photo available' : 'No photo'}</span>
        </div>
        ${available && roomId !== undefined
          ? `<button type="button" class="room-btn book-btn" data-room-id="${escapeHtml(roomId)}">Book Room</button>`
          : ''}
      </div>`;
    card.querySelector('img').onerror = e => { e.target.onerror = null; e.target.src = PLACEHOLDER; };
    grid.appendChild(card);
  });
}

function renderSummary(){
  const counts = {};
  rooms.forEach(r => counts[r.roomStatus] = (counts[r.roomStatus] || 0) + 1);
  const parts = Object.entries(counts).map(([s, n]) => `${n} ${s.charAt(0) + s.slice(1).toLowerCase()}`);
  summaryEl.textContent = rooms.length ? `${rooms.length} rooms: ${parts.join(' · ')}` : '';
}

function applyFilters(){
  const s = statusFilter.value;
  render(s ? rooms.filter(r => r.roomStatus === s) : rooms);
}

async function fetchAllRooms(){
  // NEW: the rooms endpoint needs the token, so check it before every load
  const token = getValidToken();
  if (!token){
    redirectToLogin();
    throw new Error('Login required');
  }

  const all = [];
  for (let page = 0; page < 200; page++){
    const url = `${ROOMS_API}?hostelId=${encodeURIComponent(hostelId)}&page=${page}&size=${PAGE_SIZE}`;

    // NEW: the token is sent with the request
    const res = await fetch(url, {
      headers: { 'Authorization': 'Bearer ' + token }
    });

    // NEW: the server rejected the token (expired or invalid) -> back to login
    if (res.status === 401 || res.status === 403){
      redirectToLogin();
      throw new Error('Session expired');
    }
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();

    const batch = Array.isArray(data) ? data : (data.content || data.data || []);
    all.push(...batch);

    const isLast = Array.isArray(data)
      ? batch.length < PAGE_SIZE
      : (data.last !== undefined ? data.last : batch.length < PAGE_SIZE);
    if (isLast || batch.length === 0) break;
  }
  return all;
}

// NEW: pop-up message at the bottom-left corner
function showToast(text, type = 'success', ms = 6000){
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.setAttribute('role', 'status');
  toast.textContent = text;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, ms);
}

// NEW: Book Room click -> takes the room id and adds it to the booking URL
grid.addEventListener('click', async e => {
  const btn = e.target.closest('.book-btn');
  if (!btn) return;

  const roomId = btn.dataset.roomId;
  const token = getValidToken();                 // UPDATED: also rejects an expired token

  // Not logged in, or token expired -> open the login page, then come back to this room page
  if (!token){
    redirectToLogin();
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Booking...';

  try{
    // The room id goes at the end of the URL: .../booking/{roomId}
    const res = await fetch(`${BOOKING_URL}/${encodeURIComponent(roomId)}`, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token }
    });

    if (res.status === 401 || res.status === 403){       // token expired or rejected
      redirectToLogin();
      return;
    }
    if (!res.ok) throw new Error(res.status);

    showToast('Room booked successfully. Please wait for an email.');
    loadRooms();                                          // refresh the room statuses
  }catch(err){
    console.error('Booking failed:', err);
    showToast('Could not complete the booking. Please try again.', 'error');
    btn.disabled = false;
    btn.textContent = 'Book Room';
  }
});

async function loadRooms(){
  if (!hostelId){
    statusEl.className = 'status error';
    statusEl.textContent = 'No hostel selected.';
    return;
  }
  if (hostelName) document.getElementById('hostelTitle').textContent = hostelName + ' – Rooms';
  statusEl.textContent = 'Loading rooms...';
  try{
    rooms = await fetchAllRooms();
    renderSummary();
    applyFilters();
  }catch(err){
    if (err.message === 'Login required' || err.message === 'Session expired') return;   // NEW: already redirecting
    console.error('Failed to load rooms:', err);
    grid.innerHTML = '';
    statusEl.className = 'status error';
    statusEl.textContent = 'Could not load rooms. Please try again later.';
  }
}

statusFilter.addEventListener('change', applyFilters);
document.getElementById('navToggle').addEventListener('click', () =>
  document.getElementById('nav').classList.toggle('open'));

loadRooms();