// ===== Settings: CHANGE to match your backend =====
const PROFILE_API = "http://localhost:8085/api/v1/user/me";        
const PROFILE_IMAGE_BASE = "https://springapplicationstorage.s3.eu-north-1.amazonaws.com/";
const LOGIN_URL_PAGE = "/HTML/Html/login.html";
const DASHBOARDS = {
  ROLE_USER: "/HTML/Html/user_dashboard.html",
  ROLE_LANDLORD: "/HTML/Html/Landlord_dashboard.html"
};

(function () {
  const headerInner = document.querySelector('.header-inner');
  if (!headerInner) return;

  const token = localStorage.getItem('token');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // Not logged in: show a Login link on the right instead.
  if (!token) {
    const a = document.createElement('a');
    a.href = `${LOGIN_URL_PAGE}?returnUrl=${encodeURIComponent(location.pathname + location.search)}`;
    a.className = 'profile-login';
    a.textContent = 'Login';
    headerInner.append(a);
    return;
  }

  // Build the menu markup
  const wrap = document.createElement('div');
  wrap.className = 'profile';
  wrap.innerHTML = `
    <button type="button" class="profile-trigger" id="profileBtn" aria-haspopup="true" aria-expanded="false" aria-label="Account menu">
      <span class="avatar" id="avatarSmall">?</span>
    </button>
    <div class="profile-drawer" id="profileDrawer" hidden>
      <div class="pd-head">
        <span class="avatar avatar-lg" id="avatarLarge">?</span>
        <div>
          <div class="pd-name" id="pdName">Loading...</div>
          <div class="pd-role" id="pdRole"></div>
        </div>
      </div>
      <ul class="pd-list" id="pdList"></ul>
      <a class="pd-link" id="pdDash" href="#" hidden>My Dashboard</a>
      <button type="button" class="pd-logout" id="pdLogout">Log out</button>
    </div>`;
  headerInner.append(wrap);

  const btn = wrap.querySelector('#profileBtn');
  const drawer = wrap.querySelector('#profileDrawer');
  let loaded = false;

  function setOpen(open) {
    drawer.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open && !loaded) loadProfile();
  }
  btn.addEventListener('click', e => { e.stopPropagation(); setOpen(drawer.hidden); });
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });

  wrap.querySelector('#pdLogout').addEventListener('click', () => {
    localStorage.removeItem('token');
    location.reload();
  });

  function imageUrl(key) {
    if (!key) return null;
    if (/^https?:\/\//i.test(key)) return key;
    return PROFILE_IMAGE_BASE + key.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
  }

  function setAvatar(el, name, img) {
    const initials = (name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    if (img) {
      el.textContent = '';
      el.style.backgroundImage = `url("${img}")`;
      // If the picture fails to load, fall back to initials.
      const probe = new Image();
      probe.onerror = () => { el.style.backgroundImage = ''; el.textContent = initials; };
      probe.src = img;
    } else {
      el.style.backgroundImage = '';
      el.textContent = initials;
    }
  }

  async function loadProfile() {
    const list = wrap.querySelector('#pdList');
    try {
      const res = await fetch(PROFILE_API, { headers: { 'Authorization': 'Bearer ' + token } });
      if (res.status === 401 || res.status === 403) {          // token expired
        localStorage.removeItem('token');
        location.reload();
        return;
      }
      if (!res.ok) throw new Error(res.status);
      const u = await res.json();

      const name = u.fullName || u.name || [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || 'User';
      const role = (u.role || '').replace('ROLE_', '');
      const phone = u.phoneNumber || u.phone || u.contact;
      const img = imageUrl(u.profileImage || u.profilePhoto || u.image);

      wrap.querySelector('#pdName').textContent = name;
      wrap.querySelector('#pdRole').textContent = role ? role.charAt(0) + role.slice(1).toLowerCase() : '';
      setAvatar(wrap.querySelector('#avatarSmall'), name, img);
      setAvatar(wrap.querySelector('#avatarLarge'), name, img);

      const rows = [['Email', u.email], ['Phone', phone], ['ID number', u.idNumber]].filter(r => r[1]);
      list.innerHTML = rows.map(([k, v]) => `<li><span>${k}</span><strong>${esc(v)}</strong></li>`).join('');

      const dash = wrap.querySelector('#pdDash');
      const dashUrl = DASHBOARDS[u.role];
      if (dashUrl) { dash.href = dashUrl; dash.hidden = false; }
      loaded = true;
    } catch (err) {
      console.error('Failed to load profile:', err);
      wrap.querySelector('#pdName').textContent = 'Could not load profile';
      list.innerHTML = '';
    }
  }

  // Show the avatar right away (works even before the drawer is opened).
  loadProfile();
})();