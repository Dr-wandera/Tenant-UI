const ROOMS_API = "http://localhost:8085/api/v1/room/all";
const PAGE_SIZE = 100;

const IMAGE_BASE_URL = "https://YOUR-BUCKET.s3.YOUR-REGION.amazonaws.com/";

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

function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function getImageUrl(key){
  if (!key) return PLACEHOLDER;
  if (/^https?:\/\//i.test(key)) return key;
  return IMAGE_BASE_URL + key.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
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
        ${available
          ? `<a class="room-btn" href="book-room.html?hostelId=${encodeURIComponent(hostelId)}&room=${encodeURIComponent(r.roomNumber)}">Book Room</a>`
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
  const all = [];
  for (let page = 0; page < 200; page++){
    const url = `${ROOMS_API}?hostelId=${encodeURIComponent(hostelId)}&page=${page}&size=${PAGE_SIZE}`;
    const res = await fetch(url);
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