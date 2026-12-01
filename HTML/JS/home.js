
// Backend endpoint that returns all hostels (JSON array).
const API_URL = "http://localhost:8085/api/v1/hostel/hostels";

// Base URL where your S3 objects can be read. Must end with "/".
const IMAGE_BASE_URL = "https://springapplicationstorage.s3.eu-north-1.amazonaws.com/";

const grid = document.getElementById('hostelGrid');
const statusEl = document.getElementById('status');
const searchEl = document.getElementById('search');
const locationEl = document.getElementById('locationFilter');
let hostels = [];

const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="180"><rect width="100%" height="100%" fill="#f3f4f6"/><text x="50%" y="50%" fill="#9ca3af" font-family="sans-serif" font-size="16" text-anchor="middle">No image</text></svg>');

const formatLocation = loc => String(loc || '').replace(/_/g, ' ');

function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// NEW: finds the hostel id whatever the backend calls it (this was the missing function).
function getHostelId(h){
  const id = h.hostelId ?? h.id ?? h.hostel_id ?? '';
  if (id === '') console.warn('No hostel id in API response for:', h);
  return id;
}

// Turns an S3 key (e.g. "hostels/abc123.jpg") into a loadable URL.
function getImageUrl(h){
  const key = h.hostelPhoto || h.hostelImage;
  if (!key) return PLACEHOLDER;
  if (/^https?:\/\//i.test(key)) return key;                 // already a full URL
  return IMAGE_BASE_URL + key.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
}

function render(list){
  grid.innerHTML = '';
  statusEl.className = 'status';
  statusEl.textContent = list.length ? '' : 'No hostels found.';
  list.forEach(h => {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <img class="card-img" src="${escapeHtml(getImageUrl(h))}" alt="${escapeHtml(h.hostelName)}" loading="lazy">
      <div class="card-body">
        <span class="badge">${escapeHtml(formatLocation(h.location))}</span>
        <h3>${escapeHtml(h.hostelName)}</h3>
        <p>${escapeHtml(h.hostelDescription)}</p>
        <div class="meta">📍 ${escapeHtml(h.address)}<br>🛏 ${escapeHtml(h.totalRooms)} rooms</div>
        <a class="btn" href="/HTML/Html/room.html?hostelId=${encodeURIComponent(getHostelId(h))}&name=${encodeURIComponent(h.hostelName ?? '')}">View Hostel</a>
      </div>`;
    card.querySelector('img').onerror = e => { e.target.onerror = null; e.target.src = PLACEHOLDER; };
    grid.appendChild(card);
  });
}

function applyFilters(){
  const q = searchEl.value.trim().toLowerCase();
  const loc = locationEl.value;
  render(hostels.filter(h =>
    (!loc || h.location === loc) &&
    (!q || `${h.hostelName} ${h.address}`.toLowerCase().includes(q))
  ));
}

async function loadHostels(){
  statusEl.textContent = 'Loading hostels...';
  try{
    const res = await fetch(API_URL);
    if(!res.ok) throw new Error(res.status);
    const data = await res.json();
    hostels = Array.isArray(data) ? data : (data.data || data.content || []);
    console.log('First hostel from API:', hostels[0]);   // NEW: shows the real field names (remove later)
    applyFilters();
  }catch(err){
    console.error('Failed to load hostels:', err);
    hostels = [];
    grid.innerHTML = '';
    statusEl.className = 'status error';
    statusEl.textContent = 'Could not load hostels. Please try again later.';
  }
}

// NEW: "?." skips the call if an element is missing, so the script no longer crashes
searchEl?.addEventListener('input', applyFilters);
locationEl?.addEventListener('change', applyFilters);
document.getElementById('navToggle')?.addEventListener('click', () =>
  document.getElementById('nav')?.classList.toggle('open'));

const initialQuery = new URLSearchParams(location.search).get('q');
if (initialQuery && searchEl) searchEl.value = initialQuery;

if (grid) loadHostels();  