const AUTH_KEY = 'token';
const PENDING_KEY = 'pendingBooking';
const LOGIN_PAGE = '/HTML/Html/login.html';   

function getToken(){
  try { return localStorage.getItem(AUTH_KEY); } catch { return null; }
}

function parseJwt(token){
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  } catch { return null; }
}

function isLoggedIn(){
  const token = getToken();
  if (!token) return false;
  const payload = parseJwt(token);
  if (payload && payload.exp && payload.exp * 1000 < Date.now()){   // expired token
    logout();
    return false;
  }
  return true;
}

function saveSession(token){ localStorage.setItem(AUTH_KEY, token); }
function logout(){ localStorage.removeItem(AUTH_KEY); }

function authHeaders(){
  return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getToken() };
}

// Sends the user to login and remembers which page to come back to.
function goToLogin(){
  const returnUrl = location.pathname + location.search;
  location.href = `${LOGIN_PAGE}?returnUrl=${encodeURIComponent(returnUrl)}`;
}

// Only allows returning to a page on this same site (prevents open-redirect attacks).
function safeReturnUrl(url){
  if (!url) return null;
  try {
    const u = new URL(url, location.origin);
    return u.origin === location.origin ? u.pathname + u.search + u.hash : null;
  } catch { return null; }
}