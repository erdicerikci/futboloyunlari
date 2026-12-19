/* =====================================================================
 * FUTBOL ARENASI — kabuk: ana menü, ortak oturum arayüzü, oyun geçişleri
 * Oyun dosyaları (futbol4.js, whoami.js, ucikibir.js) bu globalleri kullanır.
 * ===================================================================== */

let allPlayers = [];
let currentActiveGame = null;
let currentUser = Arena.oturum() ? Arena.oturum().kullanici : null;
let authMode = 'login';
const leagueMultMap = { 1: 1.25, 2: 1.60, 3: 2.00, 4: 2.50 };

const OYUN_BOLUMLERI = {
  whoami: 'game-whoami', value: 'game-value', grid: 'game-grid',
  budget: 'game-budget', chain: 'game-chain', quiz: 'game-quiz'
};
const U321_MODLARI = { '321-tekli': 'tekli', '321-coklu': 'coklu', '54321': '54321' };

// ---------------- ortak yardımcılar ----------------
function calculateTotalMult(isStar, leagueCount) {
  if (isStar) return '1.50';
  const lMult = leagueMultMap[leagueCount] || (leagueCount >= 5 ? 3.00 : 1.25);
  return (Math.round(lMult * 100) / 100).toFixed(2);
}

function escapeHtml(str) {
  return Arena.kacir(str);
}

function maskName(str) {
  if (!str) return '';
  const cleanStr = String(str).trim();
  if (cleanStr.toLowerCase().includes('tahta')) return cleanStr.toUpperCase();
  return cleanStr.split(/[\s_]+/).map(part => {
    if (part.length <= 1) return part.toUpperCase();
    if (/^.\*+$/.test(part)) return part;                       // sunucu zaten maskelemiş
    return part.charAt(0).toUpperCase() + '*'.repeat(part.length - 1);
  }).join(' ');
}

function showResultModal(isWin, descHtml, titleText) {
  const modal = document.getElementById('result-modal');
  document.getElementById('modal-title').innerText = titleText || (isWin ? 'TEBRİKLER!' : 'OYUN BİTTİ!');
  document.getElementById('modal-desc').innerHTML = descHtml;
  modal.style.display = 'flex';
}

function closeResultAndHome() {
  document.getElementById('result-modal').style.display = 'none';
  goHome();
}

// ---------------- oturum arayüzü ----------------
function updateUserUI() {
  const o = Arena.oturum();
  currentUser = o ? o.kullanici : null;
  document.getElementById('logged-user-box').style.display = o ? 'inline-block' : 'none';
  document.getElementById('guest-user-box').style.display = o ? 'none' : 'inline-block';
  document.getElementById('user-display-name').innerText = o ? o.kullanici.toUpperCase() : '';
  document.getElementById('btn-login-open').style.display = o ? 'none' : 'inline-block';
  document.getElementById('btn-register-open').style.display = o ? 'none' : 'inline-block';
  document.getElementById('btn-logout').style.display = o ? 'inline-block' : 'none';
}

function openAuthModal(mode) {
  authMode = mode;
  const giris = mode === 'login';
  document.getElementById('auth-modal-title').innerText = giris ? 'GİRİŞ YAP' : 'MİSAFİR KAYDI';
  document.getElementById('auth-submit-btn').innerText = giris ? 'Giriş Yap' : 'Kayıt Ol';
  document.getElementById('student-info-banner').style.display = giris ? 'block' : 'none';
  const tekrar = document.getElementById('auth-password-repeat');
  tekrar.style.display = giris ? 'none' : 'inline-block';
  document.getElementById('auth-password').setAttribute('autocomplete', giris ? 'current-password' : 'new-password');
  document.getElementById('auth-username').value = '';
  document.getElementById('auth-password').value = '';
  tekrar.value = '';
  document.getElementById('auth-msg').innerText = '';

  const gecis = document.getElementById('auth-switch');
  gecis.textContent = giris ? 'Öğrenci değil misin? ' : 'Zaten hesabın var mı? ';
  const a = document.createElement('a');
  a.textContent = giris ? 'Misafir olarak kayıt ol' : 'Giriş yap';
  a.onclick = () => openAuthModal(giris ? 'register' : 'login');
  gecis.appendChild(a);

  document.getElementById('auth-modal').style.display = 'flex';
  setTimeout(() => document.getElementById('auth-username').focus(), 50);
}

function closeAuthModal() {
  document.getElementById('auth-modal').style.display = 'none';
}

async function submitAuth() {
  const btn = document.getElementById('auth-submit-btn');
  if (btn.disabled) return;
  const u = document.getElementById('auth-username').value.trim();
  const p = document.getElementById('auth-password').value.trim();
  const pRep = document.getElementById('auth-password-repeat').value.trim();
  const msg = document.getElementById('auth-msg');

  if (!u || !p) { msg.innerText = 'Lütfen tüm alanları doldurun!'; return; }
  if (authMode === 'register' && p !== pRep) { msg.innerText = 'Şifreler eşleşmiyor!'; return; }

  msg.style.color = 'var(--text-muted)';
  msg.innerText = 'İşleniyor...';
  btn.disabled = true;
  try {
    const d = authMode === 'login' ? await Arena.girisYap(u, p) : await Arena.kayitOl(u, p);
    closeAuthModal();
    Arena.bildir(authMode === 'login' ? `Hoş geldin, ${d.kullanici}!` : 'Kayıt başarılı, oturum açıldı.');
  } catch (e) {
    msg.style.color = 'var(--accent-red)';
    msg.innerText = e.message;
  } finally {
    btn.disabled = false;
  }
}

function logout() {
  if (confirm('Oturumu kapatmak istediğinizden emin misiniz?')) {
    Arena.cikisYap();
    Arena.bildir('Oturum kapatıldı.');
  }
}

Arena.oturumDinle(updateUserUI);

// ---------------- gezinme ----------------
function zamanlayicilariDurdur() {
  [typeof wTimer !== 'undefined' && wTimer, typeof vCountDownTimer !== 'undefined' && vCountDownTimer,
   typeof gTimer !== 'undefined' && gTimer, typeof bTimer !== 'undefined' && bTimer,
   typeof cTimer !== 'undefined' && cTimer, typeof qTimer !== 'undefined' && qTimer]
    .forEach(t => { if (t) { clearInterval(t); clearTimeout(t); } });
}

function u321Kapat() {
  const kap = document.getElementById('oyun-321');
  if (kap.hidden) return;
  if (typeof STATE !== 'undefined') {
    if (STATE.room && STATE.room.code) leaveRoom();
    else if (typeof clearAllGameTimers === 'function') clearAllGameTimers();
    if (STATE.room) clearInterval(STATE.room.pollInterval);
    if (typeof switchScreen === 'function') switchScreen('lobbyScreen');
  }
  kap.hidden = true;
  document.body.classList.remove('mod-321');
}

function goHome() {
  if (typeof playSound === 'function') playSound('click');
  zamanlayicilariDurdur();
  u321Kapat();
  document.getElementById('landing-menu').style.display = 'flex';
  Object.values(OYUN_BOLUMLERI).forEach(id => {
    const el = document.getElementById(id);
    el.style.display = 'none';
    el.classList.remove('in-gameplay');
  });
  currentActiveGame = null;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);
}

const LIDERLIK_YUKLE = {
  whoami: () => fetchWhoAmILb(), value: () => fetchValueGameLb(), grid: () => fetchGridLb(),
  budget: () => fetchBudgetLb(), chain: () => fetchChainLb(), quiz: () => fetchQuizLb()
};
const FILTRE_KUR = {
  whoami: () => initWhoAmIFilters(), value: () => initValueFilters(), grid: () => initGridFilters(),
  budget: () => initBudgetFilters(), chain: () => initChainFilters(), quiz: () => initQuizFilters()
};
const LOBIYE_DON = {
  whoami: () => returnToWhoAmILobby(), value: () => returnToValueLobby(), grid: () => returnToGridLobby(),
  budget: () => returnToBudgetLobby(), chain: () => returnToChainLobby(), quiz: () => returnToQuizLobby()
};

let u321Yukleniyor = null;
function u321Yukle() {
  if (!u321Yukleniyor) {
    u321Yukleniyor = new Promise((coz, reddet) => {
      const s = document.createElement('script');
      s.src = 'js/oyunlar/ucikibir.js';
      s.onload = coz;
      s.onerror = () => { u321Yukleniyor = null; reddet(new Error('3-2-1 oyunu yüklenemedi.')); };
      document.body.appendChild(s);
    });
  }
  return u321Yukleniyor;
}

async function openGame(gameType) {
  if (typeof playSound === 'function') playSound('click');

  if (U321_MODLARI[gameType]) {
    document.getElementById('landing-menu').style.display = 'none';
    document.body.classList.add('mod-321');
    document.getElementById('oyun-321').hidden = false;
    currentActiveGame = gameType;
    history.replaceState(null, '', '#' + gameType);
    try {
      await u321Yukle();
      switchScreen('lobbyScreen');
      const kart = document.querySelector(`#oyun-321 .mode-card[data-mode="${U321_MODLARI[gameType]}"]`);
      if (kart) selectMode(U321_MODLARI[gameType], kart);
    } catch (e) {
      Arena.bildir(e.message);
      goHome();
    }
    window.scrollTo(0, 0);
    return;
  }

  const bolum = OYUN_BOLUMLERI[gameType];
  if (!bolum) return;
  document.getElementById('landing-menu').style.display = 'none';
  currentActiveGame = gameType;
  document.getElementById(bolum).style.display = 'block';
  history.replaceState(null, '', '#' + gameType);
  LIDERLIK_YUKLE[gameType]();
  FILTRE_KUR[gameType]();
  LOBIYE_DON[gameType]();
  window.scrollTo(0, 0);
}

function restartCurrentGame() {
  document.getElementById('result-modal').style.display = 'none';
  const baslat = {
    whoami: () => startWhoAmIGame(), value: () => startValueGame(), grid: () => startGridGame(),
    budget: () => startBudgetGame(), chain: () => startChainGame(), quiz: () => startQuizGame()
  }[currentActiveGame];
  if (baslat) baslat();
}

// ---------------- açılış ----------------
window.addEventListener('DOMContentLoaded', () => {
  if (typeof updateSoundUI === 'function') updateSoundUI();
  updateUserUI();
  Arena.oturumuDogrula();

  // Giriş formunda Enter ile gönder, modal dışına tıklayınca kapat
  ['auth-username', 'auth-password', 'auth-password-repeat'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', e => { if (e.key === 'Enter') submitAuth(); });
  });
  document.getElementById('auth-modal').addEventListener('click', e => { if (e.target.id === 'auth-modal') closeAuthModal(); });

  Arena.futbolcular().then(liste => {
    allPlayers = liste;
    if (FILTRE_KUR[currentActiveGame]) FILTRE_KUR[currentActiveGame]();
  }).catch(e => Arena.bildir('Futbolcu listesi yüklenemedi: ' + e.message));

  // Doğrudan bağlantı: .../futboloyunlari/#grid gibi
  hashtenAc();
});

function hashtenAc() {
  const hedef = decodeURIComponent(location.hash.slice(1));
  if ((OYUN_BOLUMLERI[hedef] || U321_MODLARI[hedef]) && hedef !== currentActiveGame) {
    goHome();
    openGame(hedef);
  }
}
window.addEventListener('hashchange', hashtenAc);
