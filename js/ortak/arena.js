/* =====================================================================
 * FUTBOL ARENASI — ortak katman (window.Arena)
 *  - Apps Script JSON API'si ile konuşur (oturum anahtarıyla)
 *  - Tek oturum: giriş / kayıt / çıkış, tüm oyunlarda geçerli
 *  - Eski Apps Script oyun kodlarındaki google.script.run çağrılarını
 *    yeni API'ye yönlendiren uyum katmanı
 * ===================================================================== */
(function () {
  'use strict';

  const API_URL = (window.ARENA_CONFIG && window.ARENA_CONFIG.API_URL) || '';
  const OTURUM_ANAHTARI = 'futbolArena.oturum';
  const dinleyiciler = [];

  let oturum = null;
  try { oturum = JSON.parse(localStorage.getItem(OTURUM_ANAHTARI) || 'null'); } catch (e) { oturum = null; }

  // ---------------- yardımcılar ----------------
  function kacir(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  let bildirimZamanlayici = null;
  function bildir(mesaj) {
    let el = document.getElementById('arena-bildirim');
    if (!el) {
      el = document.createElement('div');
      el.id = 'arena-bildirim';
      el.className = 'arena-bildirim';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = mesaj;
    el.classList.add('goster');
    clearTimeout(bildirimZamanlayici);
    bildirimZamanlayici = setTimeout(() => el.classList.remove('goster'), 3200);
  }

  // ---------------- API ----------------
  async function ham(yontem, veri) {
    if (!API_URL || API_URL.indexOf('http') !== 0) {
      return { ok: false, hata: 'Sunucu adresi ayarlanmamış (js/config.js).' };
    }
    const govde = Object.assign({}, veri || {});
    if (oturum && oturum.token && !govde.token) govde.token = oturum.token;
    let yanit;
    try {
      if (yontem === 'GET') {
        const qs = new URLSearchParams(govde).toString();
        yanit = await fetch(API_URL + '?' + qs);
      } else {
        yanit = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // CORS ön kontrolü olmasın
          body: JSON.stringify(govde)
        });
      }
      const j = await yanit.json();
      if (!j.ok && j.kod === 'OTURUM') oturumuKapat(true);
      return j;
    } catch (e) {
      return { ok: false, hata: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.' };
    }
  }

  async function api(yontem, veri) {
    const j = await ham(yontem, veri);
    if (!j.ok) throw new Error(j.hata || 'İşlem başarısız.');
    return j.data;
  }

  /** 3-2-1 kodunun beklediği eski yanıt biçimi: { status:'ok', ... } / { status:'error', message } */
  function eskiBicim(j) {
    if (!j) return null;
    if (!j.ok) return { status: 'error', message: j.hata };
    const d = j.data || {};
    if (d.durum === 'ayni_takim') return Object.assign({}, d, { status: 'ayni_takim', message: d.mesaj });
    return Object.assign({ status: 'ok' }, d);
  }

  // ---------------- oturum ----------------
  function oturumAyarla(yeni) {
    oturum = yeni;
    try {
      if (yeni) localStorage.setItem(OTURUM_ANAHTARI, JSON.stringify(yeni));
      else localStorage.removeItem(OTURUM_ANAHTARI);
    } catch (e) { /* gizli sekme */ }
    dinleyiciler.forEach(fn => { try { fn(oturum); } catch (e) { console.error(e); } });
  }

  function oturumuKapat(suresiDoldu) {
    if (!oturum) return;
    oturumAyarla(null);
    if (suresiDoldu) bildir('Oturumun sona erdi, lütfen tekrar giriş yap.');
  }

  async function girisYap(kullanici, sifre) {
    const d = await api('POST', { action: 'girisYap', kullanici, sifre });
    oturumAyarla({ token: d.token, kullanici: d.kullanici, tip: d.tip });
    return d;
  }

  async function kayitOl(kullanici, sifre) {
    const d = await api('POST', { action: 'kayitOl', kullanici, sifre });
    oturumAyarla({ token: d.token, kullanici: d.kullanici, tip: d.tip });
    return d;
  }

  /** Açılışta oturum hâlâ geçerli mi? (sessizce kontrol eder) */
  async function oturumuDogrula() {
    if (!oturum) return;
    const j = await ham('POST', { action: 'oturum' });
    if (j.ok && j.data) {
      if (j.data.kullanici !== oturum.kullanici || j.data.tip !== oturum.tip) {
        oturumAyarla(Object.assign({}, oturum, j.data));
      }
    }
  }

  // ---------------- futbolcular ----------------
  let futbolcuSozu = null;
  function futbolcular() {
    if (!futbolcuSozu) {
      futbolcuSozu = api('GET', { action: 'futbolcular' }).then(d => d.liste.map(r => ({
        id: r[0], formaNo: r[1], isim: r[2], pozisyon: r[3], dogumTarihi: '', yas: r[4],
        piyasaDegeriStr: r[5], piyasaDegeriSayisal: r[6], takim: r[7], lig: r[8]
      }))).catch(e => { futbolcuSozu = null; throw e; });
    }
    return futbolcuSozu;
  }

  // ---------------- skorlar ----------------
  /** Sunucu kaydı → eski oyunların liderlik satırı */
  function eskiSatir(s) {
    const d = s.detay || {};
    const sayi = v => (v == null || v === '' ? '-' : kacir(v));
    return {
      name: s.ad, ben: !!s.ben, score: Number(s.puan) || 0, leagueCount: kacir(s.mod || '-'),
      player: d.futbolcu || '', lives: sayi(d.hak), remLives: sayi(d.hak), duration: sayi(d.sure),
      streak: sayi(d.seri), accuracy: sayi(d.isabet), chain: sayi(d.zincir), correctCount: sayi(d.dogru)
    };
  }

  function eskiLiderlik(l) {
    return { allTime: (l.tum || []).map(eskiSatir), thisMonth: (l.ay || []).map(eskiSatir) };
  }

  async function liderlik(oyun) {
    return api('GET', { action: 'liderlik', oyun });
  }

  /** 3-2-1 modülü için: kaydeder ve bildirim metni döndürür */
  async function skorKaydet(oyun, veri) {
    if (!oturum) return 'Misafir modundasın; skor kaydı için giriş yapmalısın.';
    try {
      const r = await api('POST', { action: 'skorKaydet', oyun, veri });
      if (oyun === '321-coklu') return `Maç sonucu kaydedildi (${r.puan} puan).`;
      return r.yeniRekor ? `🎉 Yeni rekor! ${r.puan} puan liderlik tablosuna yazıldı.` : `Bu ayki rekorun (${r.ayEnIyi} puan) daha yüksek, korundu.`;
    } catch (e) {
      return e.message;
    }
  }

  /** 3-2-1 liderlik ekranının beklediği anahtarlar */
  async function u321Liderlik() {
    const [tekli, coklu, bes] = await Promise.all(['321-tekli', '321-coklu', '54321'].map(liderlik));
    const satir = (s, i, ekstra) => ({ sira: i + 1, kullanici: s.ad, skor: s.puan, ekstra });
    const tek = s => (s.mod || '-');
    const gal = s => s.galibiyet || 0;
    return {
      tekliBuAy: tekli.ay.map((s, i) => satir(s, i, tek(s))),
      tekliTum: tekli.tum.map((s, i) => satir(s, i, tek(s))),
      g54321BuAy: bes.ay.map((s, i) => satir(s, i, tek(s))),
      g54321Tum: bes.tum.map((s, i) => satir(s, i, tek(s))),
      cokluBuAy: coklu.ay.map((s, i) => satir(s, i, gal(s))),
      cokluTum: coklu.tum.map((s, i) => satir(s, i, gal(s)))
    };
  }

  // ---------------- google.script.run uyum katmanı ----------------
  const ESKI_LIDERLIK = {
    getLeaderboardWhoAmI: 'whoami', getLeaderboardValueGame: 'deger', getLeaderboardGrid: 'grid',
    getLeaderboardBudget: 'butce', getLeaderboardChain: 'zincir', getLeaderboardQuiz: 'quiz'
  };

  // Eski imzalar: ilk parametre her zaman kullanıcı adıydı; artık sunucu oturumdan alıyor.
  const ESKI_KAYIT = {
    saveScoreWhoAmI: (u, futbolcu, sure, kalanHak, ligSayisi, yildiz) => ['whoami', { futbolcu, sure, kalanHak, ligSayisi, yildiz }],
    saveScoreValueGame: (u, seri, ligSayisi, yildiz) => ['deger', { seri, ligSayisi, yildiz }],
    saveScoreGrid: (u, sure, kalanHak, ligSayisi, yildiz) => ['grid', { sure, kalanHak, ligSayisi, yildiz }],
    saveScoreBudget: (u, isabet, sure, kalanSure, ligSayisi, yildiz) => ['butce', { isabet, kalanSure, ligSayisi, yildiz }],
    saveScoreChain: (u, zincir, ligSayisi, yildiz) => ['zincir', { zincir, ligSayisi, yildiz }],
    saveScoreQuiz: (u, dogru, hamPuan, ligSayisi, yildiz) => ['quiz', { dogru, hamPuan, ligSayisi, yildiz }]
  };

  function skorNotu(mesaj) {
    const el = document.getElementById('modal-score-note');
    if (el) { el.textContent = '⚠️ ' + mesaj; el.style.color = 'var(--accent-red)'; }
    else bildir(mesaj);
  }

  async function eskiCagri(ad, args) {
    if (ad === 'getPlayersData') return futbolcular();
    if (ad === 'getDailyPlayer') {
      const [liste, d] = await Promise.all([futbolcular(), api('GET', { action: 'gununFutbolcusu' })]);
      return liste.find(p => p.id === d.id) || null;
    }
    if (ESKI_LIDERLIK[ad]) return eskiLiderlik(await liderlik(ESKI_LIDERLIK[ad]));
    if (ESKI_KAYIT[ad]) {
      const [oyun, veri] = ESKI_KAYIT[ad].apply(null, args);
      try {
        const r = await api('POST', { action: 'skorKaydet', oyun, veri });
        return {
          success: true, isNewRecord: r.yeniRekor, currentHighScore: r.ayEnIyi,
          calculatedScore: r.puan, leaderboard: eskiLiderlik(r.liderlik)
        };
      } catch (e) {
        skorNotu(e.message);
        return { success: false, error: e.message };
      }
    }
    throw new Error('Bilinmeyen sunucu çağrısı: ' + ad);
  }

  function yeniCalistirici() {
    let basari = () => {};
    let hataFn = null;
    const vekil = new Proxy({}, {
      get(_, ad) {
        if (ad === 'withSuccessHandler') return fn => { basari = fn; return vekil; };
        if (ad === 'withFailureHandler') return fn => { hataFn = fn; return vekil; };
        if (ad === 'withUserObject') return () => vekil;
        return (...args) => {
          eskiCagri(ad, args).then(
            sonuc => basari(sonuc),
            e => { if (hataFn) hataFn(e); else bildir(e.message); }
          );
        };
      }
    });
    return vekil;
  }

  window.google = window.google || {};
  window.google.script = { get run() { return yeniCalistirici(); } };

  // ---------------- dışa açılan ----------------
  window.Arena = {
    api, ham, eskiBicim, kacir, bildir,
    oturum: () => oturum,
    oturumDinle: fn => dinleyiciler.push(fn),
    girisYap, kayitOl, oturumuDogrula,
    cikisYap: () => oturumAyarla(null),
    futbolcular, liderlik, skorKaydet, u321Liderlik,
    girisAc: () => window.openAuthModal && window.openAuthModal('login'),
    menuyeDon: () => window.goHome && window.goHome()
  };
})();
