// ===== Settings: CHANGE to match your backend =====
const API_BASE = "http://localhost:8085/api/v1";
const MY_HOSTELS_API = `${API_BASE}/hostel/my-hostels`;   // GET: hostels of the logged-in landlord
const ADD_HOSTEL_API = `${API_BASE}/hostel/add`;          // POST: create a hostel (multipart form)
const IMAGE_BASE_URL = "https://springapplicationstorage.s3.eu-north-1.amazonaws.com/";
const LOGIN_PAGE = "/HTML/Html/login.html";
const MAX_IMAGE_MB = 5;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formatLocation = loc => String(loc || '').replace(/_/g, ' ');

/* ---------- Login guard: landlords only ---------- */
function readSession(){
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (p.exp && p.exp * 1000 < Date.now()) return null;
    return { token, role: p.role };
  } catch { return null; }
}
const session = readSession();
if (!session || session.role !== 'ROLE_LANDLORD'){
  localStorage.removeItem('token');
  location.replace(`${LOGIN_PAGE}?returnUrl=${encodeURIComponent(location.pathname)}`);
  throw new Error('Landlord login required');
}
const authHeader = { 'Authorization': 'Bearer ' + session.token };

function sessionExpired(){
  localStorage.removeItem('token');
  location.replace(`${LOGIN_PAGE}?returnUrl=${encodeURIComponent(location.pathname)}`);
}

/* ---------- Helpers ---------- */
function toast(text, type = 'success'){
  const t = $('toast');
  t.textContent = text;
  t.className = `toast ${type} show`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 5000);
}

function imageUrl(key){
  if (!key) return '';
  if (/^https?:\/\//i.test(key)) return key;
  return IMAGE_BASE_URL + key.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
}

/* ---------- Hostel list ---------- */
async function loadHostels(){
  const statusEl = $('status'), grid = $('hostelGrid');
  statusEl.className = 'status';
  statusEl.textContent = 'Loading your hostels...';
  try {
    const res = await fetch(MY_HOSTELS_API, { headers: authHeader });
    if (res.status === 401 || res.status === 403) return sessionExpired();
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    const hostels = Array.isArray(data) ? data : (data.content || data.data || []);

    if (!hostels.length){
      grid.innerHTML = '';
      statusEl.textContent = 'You have no hostels yet. Choose Add hostel to create your first one.';
      return;
    }
    statusEl.textContent = '';
    grid.innerHTML = hostels.map(h => {
      const img = imageUrl(h.hostelImage || h.hostelPhoto);
      return `<article class="card">
        ${img ? `<img class="card-img" src="${esc(img)}" alt="${esc(h.hostelName)}" loading="lazy" onerror="this.style.visibility='hidden'">` : '<div class="card-img"></div>'}
        <div class="card-body">
          <span class="badge">${esc(formatLocation(h.location))}</span>
          <h3>${esc(h.hostelName)}</h3>
          <p>${esc(h.hostelDescription)}</p>
          <div class="meta">${esc(h.address)}<br>${esc(h.totalRooms)} rooms</div>
        </div>
      </article>`;
    }).join('');
  } catch (err) {
    console.error('Failed to load hostels:', err);
    grid.innerHTML = '';
    statusEl.className = 'status error';
    statusEl.textContent = 'Could not load your hostels. Check that the server is running and try again.';
  }
}

/* ---------- Add hostel popup ---------- */
const dialog = $('hostelDialog'), form = $('hostelForm');
const preview = $('preview'), formError = $('formError'), saveBtn = $('saveHostel');

function openDialog(){
  form.reset();
  clearErrors();
  preview.hidden = true;
  dialog.showModal();
  $('hostelName').focus();
}
function closeDialog(){ dialog.close(); }

$('openHostel').addEventListener('click', openDialog);
$('closeHostel').addEventListener('click', closeDialog);
$('cancelHostel').addEventListener('click', closeDialog);
// Click on the dark area outside the popup closes it
dialog.addEventListener('click', e => { if (e.target === dialog) closeDialog(); });

// Photo preview
$('hostelImage').addEventListener('change', e => {
  const file = e.target.files[0];
  if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
  if (!file){ preview.hidden = true; return; }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

function setError(name, message){
  const field = form.elements[name].closest('.field');
  field.classList.toggle('invalid', !!message);
  form.querySelector(`.err[data-for="${name}"]`).textContent = message || '';
}
function clearErrors(){
  ['hostelName','location','totalRooms','address','hostelDescription','paymentDetails','idNumber','hostelImage']
    .forEach(n => setError(n, ''));
  formError.textContent = '';
}

function validate(){
  clearErrors();
  let ok = true;
  const need = (name, message) => { setError(name, message); ok = false; };
  const v = n => form.elements[n].value.trim();

  if (!v('hostelName')) need('hostelName', 'Enter the hostel name.');
  if (!v('location')) need('location', 'Choose a location.');
  const rooms = Number(v('totalRooms'));
  if (!Number.isInteger(rooms) || rooms < 1) need('totalRooms', 'Enter a whole number of 1 or more.');
  if (!v('address')) need('address', 'Enter the address.');
  if (!v('hostelDescription')) need('hostelDescription', 'Enter a short description.');
  if (!v('paymentDetails')) need('paymentDetails', 'Enter how tenants should pay.');
  if (!/^\d{6,12}$/.test(v('idNumber'))) need('idNumber', 'Enter the ID number using 6 to 12 digits.');

  const file = form.elements.hostelImage.files[0];
  if (!file) need('hostelImage', 'Choose a photo of the hostel.');
  else if (!/^image\/(jpeg|png|webp)$/.test(file.type)) need('hostelImage', 'Use a JPG, PNG or WebP image.');
  else if (file.size > MAX_IMAGE_MB * 1024 * 1024) need('hostelImage', `The photo must be under ${MAX_IMAGE_MB} MB.`);

  if (!ok) form.querySelector('.invalid input, .invalid select, .invalid textarea')?.focus();
  return ok;
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!validate()) return;

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  formError.textContent = '';

  try {
    // Sent as a multipart form so the backend can store the photo in S3.
    const body = new FormData();
    ['hostelName','address','hostelDescription','paymentDetails','location','totalRooms','idNumber']
      .forEach(n => body.append(n, form.elements[n].value.trim()));
    body.append('hostelImage', form.elements.hostelImage.files[0]);

    const res = await fetch(ADD_HOSTEL_API, { method: 'POST', headers: authHeader, body });
    if (res.status === 401 || res.status === 403) return sessionExpired();

    if (!res.ok){
      const data = await res.json().catch(() => ({}));
      formError.textContent = data.message || 'The hostel could not be saved. Check the details and try again.';
      return;
    }

    closeDialog();
    toast('Hostel added successfully.');
    loadHostels();
  } catch (err) {
    console.error('Failed to add hostel:', err);
    formError.textContent = 'Could not reach the server. Check your connection and try again.';
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save hostel';
  }
});

loadHostels();