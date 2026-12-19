/**
 * FUTBOL ARENASI — Birleşik Backend (JSON API)
 * ------------------------------------------------------------
 * 9 oyun tek tabloda: Who Am I?, Hangisi Değerli?, Grid 3x3, Bütçe Avcısı,
 * Bağlantı Zinciri, Hızlı Kimlik Avı, 3-2-1 (Bot / 1v1), 5-4-3-2-1.
 *
 * Sayfalar: FutbolcuBilgileri · Kullanicilar · Skorlar · Odalar
 *
 * Dağıtım: Dağıt → Yeni dağıtım → Web uygulaması → Yürüten: Ben · Erişim: Herkes
 * Güncellerken: Dağıtımları yönet → Düzenle (kalem) → Sürüm: Yeni sürüm
 *
 * İLK KURULUMDA editörden bir kez çalıştır: tumSifreleriHashle
 */

// ==================== AYARLAR ====================

var AYAR = {
  OTURUM_GUN: 30,             // giriş kaç gün hatırlansın
  MAX_HATALI_GIRIS: 8,        // bu kadar hatalı denemeden sonra...
  KILIT_DK: 15,               // ...bu kadar dakika bekletilir
  YILDIZ_ESIK: 20000000,
  ODA_OMUR_SAAT: 48
};

var CARPAN_LIG = { 1: 1.25, 2: 1.60, 3: 2.00, 4: 2.50 };   // 5+ lig: 3.00 · Yıldız modu: 1.50

var OYUNLAR = {
  'whoami':    'Who Am I?',
  'deger':     'Hangisi Değerli?',
  'grid':      'Futbol Grid 3x3',
  'butce':     'Bütçe Avcısı',
  'zincir':    'Bağlantı Zinciri',
  'quiz':      'Hızlı Kimlik Avı',
  '321-tekli': '3-2-1 vs Bot',
  '321-coklu': '3-2-1 Çoklu 1v1',
  '54321':     '5-4-3-2-1'
};

// ==================== ROUTER ====================

function doGet(e) {
  var p = (e && e.parameter) || {};
  return yanit(function () {
    switch (p.action) {
      case 'futbolcular':      return futbolcular();
      case 'gununFutbolcusu':  return { id: gununFutbolcusuId() };
      case 'liderlik':         return liderlik(p.oyun, p.token);
      case 'odaDurumu':        return odaDurumu(oturumZorunlu(p.token), p.odaKodu);
      default:                 return { servis: 'futbol-arenasi', durum: 'çalışıyor' };
    }
  });
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, hata: 'Geçersiz istek' }); }
  return yanit(function () {
    switch (d.action) {
      case 'girisYap':  return girisYap(d.kullanici, d.sifre);
      case 'kayitOl':   return kilitle(function () { return kayitOl(d.kullanici, d.sifre); });
      case 'oturum':    return oturumZorunlu(d.token);
      case 'skorKaydet':return kilitle(function () { return skorKaydet(oturumZorunlu(d.token), d.oyun, d.veri || {}); });
      // 3-2-1 çoklu oyuncu odaları
      case 'odaKur':            return kilitle(function () { return odaKur(oturumZorunlu(d.token), d); });
      case 'odayaKatil':        return kilitle(function () { return odayaKatil(oturumZorunlu(d.token), d); });
      case 'takimSecVeHazirOl': return kilitle(function () { return takimSec(oturumZorunlu(d.token), d); });
      case 'tahminSonucuBildir':return kilitle(function () { return tahminBildir(oturumZorunlu(d.token), d); });
      case 'sureDoldu':         return kilitle(function () { return sureDoldu(oturumZorunlu(d.token), d); });
      case 'sonrakiRound':      return kilitle(function () { return sonrakiRound(oturumZorunlu(d.token), d); });
      case 'odadanCik':         return kilitle(function () { return odadanCik(oturumZorunlu(d.token), d); });
      default: throw hata('Bilinmeyen işlem');
    }
  });
}

function yanit(fn) {
  try {
    return json({ ok: true, data: fn() });
  } catch (err) {
    if (!err.kullanici) console.error(err && err.stack || err);
    return json({ ok: false, hata: err.kullanici ? err.message : 'Sunucu hatası, tekrar dene.', kod: err.kod || null });
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function hata(mesaj, kod) {
  var e = new Error(mesaj);
  e.kullanici = true;
  e.kod = kod || null;
  return e;
}

function kilitle(fn) {
  var k = LockService.getScriptLock();
  k.waitLock(15000);
  try { return fn(); } finally { k.releaseLock(); }
}

// ==================== YARDIMCILAR ====================

function ss() { return SpreadsheetApp.getActiveSpreadsheet(); }
function tz() { return Session.getScriptTimeZone() || 'Europe/Istanbul'; }

function sayfa(ad, basliklar) {
  var s = ss().getSheetByName(ad);
  if (!s && basliklar) {
    s = ss().insertSheet(ad);
    s.appendRow(basliklar);
    s.setFrozenRows(1);
  }
  if (!s) throw new Error('Sayfa yok: ' + ad);
  return s;
}

function simdiStr() { return Utilities.formatDate(new Date(), tz(), 'yyyy-MM-dd HH:mm:ss'); }
function ayStr(d) { return Utilities.formatDate(d || new Date(), tz(), 'yyyy-MM'); }

/** Sheets'ten gelen tarih: Date nesnesi ya da "yyyy-MM-dd HH:mm:ss" / "dd.MM.yyyy HH:mm" metni */
function tarihCoz(v) {
  if (v instanceof Date) return v;
  var s = String(v || '').trim();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
  return null;
}

function metin(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 80);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function sayi(v, min, max) {
  var n = Number(String(v).replace(',', '.'));
  if (!isFinite(n) || n < min || n > max) throw hata('Geçersiz skor verisi.');
  return n;
}

function hex(bytes) {
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

// ==================== ŞİFRE VE OTURUM ====================

function sifreHashle(sifre) {
  var tuz = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var ozet = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tuz + String(sifre), Utilities.Charset.UTF_8);
  return 'h1$' + tuz + '$' + hex(ozet);
}

function sifreDogru(kayitli, girilen) {
  kayitli = String(kayitli == null ? '' : kayitli).trim().replace(/^'/, '');
  girilen = String(girilen == null ? '' : girilen).trim();
  if (kayitli.indexOf('h1$') === 0) {
    var p = kayitli.split('$');
    var ozet = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, p[1] + girilen, Utilities.Charset.UTF_8);
    return hex(ozet) === p[2];
  }
  return kayitli !== '' && kayitli === girilen;            // eski düz metin kayıt
}

function sir() {
  var pr = PropertiesService.getScriptProperties();
  var s = pr.getProperty('OTURUM_SIRRI');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    pr.setProperty('OTURUM_SIRRI', s);
  }
  return s;
}

function b64(s) { return Utilities.base64EncodeWebSafe(s, Utilities.Charset.UTF_8).replace(/=+$/, ''); }
function b64coz(s) { return Utilities.newBlob(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4))).getDataAsString('UTF-8'); }

function imza(govde) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(govde, sir(), Utilities.Charset.UTF_8)).replace(/=+$/, '');
}

function oturumOlustur(kullanici, tip) {
  var govde = b64(JSON.stringify({ k: kullanici, t: tip, e: Date.now() + AYAR.OTURUM_GUN * 86400000 }));
  return govde + '.' + imza(govde);
}

/** Geçerli oturum → {kullanici, tip}; değilse null */
function oturumCoz(token) {
  var parca = String(token || '').split('.');
  if (parca.length !== 2 || imza(parca[0]) !== parca[1]) return null;
  try {
    var o = JSON.parse(b64coz(parca[0]));
    if (!o.k || o.e < Date.now()) return null;
    return { kullanici: o.k, tip: o.t || 'Ogrenci' };
  } catch (e) { return null; }
}

function oturumZorunlu(token) {
  var o = oturumCoz(token);
  if (!o) throw hata('Oturumun sona erdi, lütfen tekrar giriş yap.', 'OTURUM');
  return o;
}

function kullaniciBul(ad) {
  var s = sayfa('Kullanicilar');
  var veri = s.getDataRange().getValues();
  var aranan = String(ad || '').trim().toLowerCase();
  for (var i = 1; i < veri.length; i++) {
    if (String(veri[i][0]).trim().toLowerCase() === aranan) {
      return { satir: i + 1, ad: String(veri[i][0]).trim(), sifre: veri[i][1], tip: String(veri[i][3] || 'Ogrenci').trim() || 'Ogrenci' };
    }
  }
  return null;
}

function girisYap(kullanici, sifre) {
  var ad = String(kullanici || '').trim();
  if (!ad || !String(sifre || '').trim()) throw hata('Kullanıcı adı ve şifre gerekli.');

  var cache = CacheService.getScriptCache();
  var anahtar = 'hatali_' + ad.toLowerCase();
  var hataliSayisi = Number(cache.get(anahtar) || 0);
  if (hataliSayisi >= AYAR.MAX_HATALI_GIRIS) throw hata('Çok fazla hatalı deneme. ' + AYAR.KILIT_DK + ' dakika sonra tekrar dene.');

  var k = kullaniciBul(ad);
  if (!k || !sifreDogru(k.sifre, sifre)) {
    cache.put(anahtar, String(hataliSayisi + 1), AYAR.KILIT_DK * 60);
    throw hata('Kullanıcı adı veya şifre hatalı.');
  }
  cache.remove(anahtar);

  // Eski düz metin şifreyi ilk girişte hash'e çevir
  if (String(k.sifre).replace(/^'/, '').indexOf('h1$') !== 0) {
    kilitle(function () { sayfa('Kullanicilar').getRange(k.satir, 2).setValue(sifreHashle(String(sifre).trim())); });
  }
  return { token: oturumOlustur(k.ad, k.tip), kullanici: k.ad, tip: k.tip };
}

function kayitOl(kullanici, sifre) {
  var ad = String(kullanici || '').trim();
  var s = String(sifre || '').trim();
  if (ad.length < 3 || ad.length > 24) throw hata('Kullanıcı adı 3–24 karakter olmalı.');
  if (!/^[a-zA-Z0-9_.-]+$/.test(ad)) throw hata('Kullanıcı adında sadece harf, rakam, _ . - kullanılabilir.');
  if (/tahta/i.test(ad)) throw hata('Bu kullanıcı adı kullanılamaz.');
  if (s.length < 4) throw hata('Şifre en az 4 karakter olmalı.');
  if (kullaniciBul(ad)) throw hata('Bu kullanıcı adı alınmış, başka bir ad seç.');

  sayfa('Kullanicilar').appendRow([ad, sifreHashle(s), simdiStr(), 'Misafir']);
  return { token: oturumOlustur(ad, 'Misafir'), kullanici: ad, tip: 'Misafir' };
}

// ==================== FUTBOLCULAR ====================

function piyasaDegeri(s) {
  s = String(s || '');
  var v = parseFloat(s.replace(',', '.').replace(/[^0-9.]/g, ''));
  if (!isFinite(v)) return 0;
  if (s.indexOf('mil') !== -1) return Math.round(v * 1000000);
  if (s.indexOf('bin') !== -1) return Math.round(v * 1000);
  return 0;
}

/** [id, formaNo, isim, pozisyon, yas, pdMetin, pdSayi, takim, lig] — parça parça önbellekli */
function futbolcular() {
  var cache = CacheService.getScriptCache();
  var adet = Number(cache.get('fut_adet') || 0);
  if (adet) {
    var anahtarlar = [];
    for (var i = 0; i < adet; i++) anahtarlar.push('fut_' + i);
    var parcalar = cache.getAll(anahtarlar);
    if (Object.keys(parcalar).length === adet) {
      return { surum: cache.get('fut_surum'), liste: JSON.parse(anahtarlar.map(function (k) { return parcalar[k]; }).join('')) };
    }
  }
  var yil = new Date().getFullYear();
  var veri = sayfa('FutbolcuBilgileri').getDataRange().getValues().slice(1);
  var liste = [];
  veri.forEach(function (r, i) {
    var isim = String(r[1] || '').trim();
    if (!isim) return;
    var dt = String(r[3] instanceof Date ? r[3].getFullYear() : r[3] || '');
    var m = dt.match(/\d{4}/);
    liste.push([i + 1, parseInt(r[0], 10) || 0, isim, String(r[2] || '').trim(), m ? yil - parseInt(m[0], 10) : 0,
      String(r[4] || '').trim(), piyasaDegeri(r[4]), String(r[5] || '').trim(), String(r[6] || '').trim() || 'Diğer']);
  });
  var j = JSON.stringify(liste);
  var surum = String(Date.now());
  var parca = {}, n = 0;
  for (var k = 0; k < j.length; k += 90000) parca['fut_' + (n++)] = j.slice(k, k + 90000);
  parca.fut_adet = String(n);
  parca.fut_surum = surum;
  try { cache.putAll(parca, 21600); } catch (e) { /* önbellek dolu olabilir */ }
  return { surum: surum, liste: liste };
}

/** Futbolcu listesini değiştirdikten sonra hemen yansısın istersen editörden çalıştır. */
function onbellegiTemizle() {
  CacheService.getScriptCache().remove('fut_adet');
}

function gununFutbolcusuId() {
  var liste = futbolcular().liste;
  if (!liste.length) return null;
  var tarih = Utilities.formatDate(new Date(), tz(), 'yyyyMMdd');
  var tohum = 0;
  for (var i = 0; i < tarih.length; i++) tohum = (tohum * 31 + tarih.charCodeAt(i)) % 2147483647;
  return liste[Math.abs(tohum) % liste.length][0];
}

// ==================== SKORLAR ====================

function carpan(ligSayisi, yildiz) {
  if (yildiz) return 1.5;
  var n = Math.max(1, Math.round(Number(ligSayisi) || 1));
  return CARPAN_LIG[n] || 3.0;
}

function modEtiketi(v) {
  return v.yildiz ? '⭐ Yıldızlar' : (Math.max(1, Math.round(Number(v.ligSayisi) || 1)) + ' Lig');
}

/**
 * Puanı istemci değil sunucu hesaplar. İmkânsız değerler reddedilir.
 * Döndürür: { puan, mod, detay }
 */
function puanHesapla(oyun, v) {
  var c = carpan(v.ligSayisi, v.yildiz);
  switch (oyun) {
    case 'whoami': {
      var hak = sayi(v.kalanHak, 0, 7), sure = sayi(v.sure, 0, 7200);
      return { puan: Math.round(Math.max(0, hak * 500 - sure * 2) * c), mod: modEtiketi(v), detay: { futbolcu: metin(v.futbolcu, 60), sure: sure, hak: hak } };
    }
    case 'deger': {
      var seri = sayi(v.seri, 0, 2000);
      return { puan: Math.round(seri * 100 * c), mod: modEtiketi(v), detay: { seri: seri } };
    }
    case 'grid': {
      var gHak = sayi(v.kalanHak, 0, 3), gSure = sayi(v.sure, 0, 7200);      // 12 hak, en az 9 tahmin
      return { puan: Math.round(Math.max(250, 1000 + gHak * 400 - gSure * 2) * c), mod: modEtiketi(v), detay: { hak: gHak, sure: gSure } };
    }
    case 'butce': {
      var isabet = sayi(v.isabet, 0, 100), kalan = sayi(v.kalanSure, 0, 30);
      return { puan: Math.round(Math.round(isabet * 15 + kalan * 20) * c), mod: modEtiketi(v), detay: { isabet: Math.round(isabet * 10) / 10, sure: 30 - kalan } };
    }
    case 'zincir': {
      var z = sayi(v.zincir, 0, 1000);
      return { puan: Math.round(z * 120 * c), mod: modEtiketi(v), detay: { zincir: z } };
    }
    case 'quiz': {
      var dogru = sayi(v.dogru, 0, 2000), ham = sayi(v.hamPuan, 0, 2000 * 400);
      if (ham > dogru * 400) throw hata('Geçersiz skor verisi.');               // soru başı en fazla (100+100)×2
      return { puan: Math.round(ham * c), mod: modEtiketi(v), detay: { dogru: dogru } };
    }
    case '321-tekli': {
      var zorluk = ['Kolay', 'Orta', 'Zor'].indexOf(v.zorluk) !== -1 ? v.zorluk : 'Kolay';
      return { puan: sayi(v.skor, 0, 300), mod: zorluk, detay: {} };          // 3 round × en fazla 100
    }
    case '54321': {
      return { puan: sayi(v.skor, 0, 2500), mod: String(v.zorluk || ''), detay: {} };
    }
    default:
      throw hata('Bilinmeyen oyun.');
  }
}

function skorKaydet(o, oyun, v) {
  if (!OYUNLAR[oyun]) throw hata('Bilinmeyen oyun.');
  var cache = CacheService.getScriptCache();
  var sinir = 'skor_' + o.kullanici.toLowerCase() + '_' + oyun;
  if (cache.get(sinir)) throw hata('Çok hızlı! Birkaç saniye sonra tekrar dene.');
  cache.put(sinir, '1', 3);

  var s = sayfa('Skorlar', ['Tarih', 'Oyun', 'Kullanici', 'Tip', 'Puan', 'Mod', 'Detay']);
  var sonuc;
  if (oyun === '321-coklu') sonuc = odaSkoru(o, v.odaKodu);
  else sonuc = puanHesapla(oyun, v);

  var enIyi = kullaniciEnIyi(s, oyun, o.kullanici);
  var yeniRekor = sonuc.puan > enIyi.ay;
  if (sonuc.puan > 0 && (yeniRekor || oyun === '321-coklu')) {
    s.appendRow([simdiStr(), oyun, o.kullanici, o.tip, sonuc.puan, sonuc.mod, JSON.stringify(sonuc.detay)]);
  }
  return {
    puan: sonuc.puan,
    yeniRekor: yeniRekor && sonuc.puan > 0,
    enIyi: Math.max(enIyi.tum, sonuc.puan),
    ayEnIyi: Math.max(enIyi.ay, sonuc.puan),
    detay: sonuc.detay,
    liderlik: liderlik(oyun, null, o.kullanici)
  };
}

function kullaniciEnIyi(s, oyun, kullanici) {
  var bu = ayStr(), ad = kullanici.toLowerCase(), tum = 0, ay = 0;
  var veri = s.getLastRow() > 1 ? s.getRange(2, 1, s.getLastRow() - 1, 5).getValues() : [];
  veri.forEach(function (r) {
    if (r[1] !== oyun || String(r[2]).toLowerCase() !== ad) return;
    var p = Number(r[4]) || 0;
    tum = Math.max(tum, p);
    var d = tarihCoz(r[0]);
    if (d && ayStr(d) === bu) ay = Math.max(ay, p);
  });
  return { tum: tum, ay: ay };
}

function maskele(ad, tip) {
  ad = String(ad || '').trim();
  if (/tahta/i.test(ad) || String(tip) === 'Tahta') return ad.toUpperCase();
  return ad.split(/[\s_.]+/).filter(Boolean).map(function (p) {
    return p.length <= 1 ? p.toUpperCase() : p.charAt(0).toUpperCase() + new Array(p.length).join('*');
  }).join(' ');
}

/** Oyun için ilk 10: tüm zamanlar ve bu ay — her oyuncunun en iyi skoru */
function liderlik(oyun, token, kullaniciAdi) {
  if (!OYUNLAR[oyun]) throw hata('Bilinmeyen oyun.');
  var ben = kullaniciAdi ? { kullanici: kullaniciAdi } : oturumCoz(token);
  var benAd = ben ? ben.kullanici.toLowerCase() : null;
  var s = ss().getSheetByName('Skorlar');
  var veri = s && s.getLastRow() > 1 ? s.getRange(2, 1, s.getLastRow() - 1, 7).getValues() : [];
  var bu = ayStr();
  var tum = {}, ay = {};

  veri.forEach(function (r) {
    if (r[1] !== oyun) return;
    var ad = String(r[2] || '').trim();
    if (!ad) return;
    var anahtar = ad.toLowerCase();
    var d = tarihCoz(r[0]);
    var detay = {};
    try { detay = JSON.parse(r[6] || '{}'); } catch (e) { /* bozuk detay */ }
    var aktarim = !!detay.aktarim;
    var kayit = { ad: ad, tip: r[3], puan: Number(r[4]) || 0, mod: String(r[5] || ''), detay: detay, tarih: d ? d.getTime() : 0, galibiyet: 0 };

    [[tum, true], [ay, d && ayStr(d) === bu && !(aktarim && oyun === '321-coklu')]].forEach(function (cift) {
      var tablo = cift[0];
      if (!cift[1]) return;
      var onceki = tablo[anahtar];
      var kazanim = oyun === '321-coklu' ? (aktarim ? Number(detay.galibiyet) || 0 : (detay.kazandi ? 1 : 0)) : 0;
      if (!onceki || kayit.puan > onceki.puan) {
        var yeni = JSON.parse(JSON.stringify(kayit));
        yeni.galibiyet = (onceki ? onceki.galibiyet : 0) + kazanim;
        tablo[anahtar] = yeni;
      } else {
        onceki.galibiyet += kazanim;
      }
    });
  });

  function liste(t) {
    return Object.keys(t).map(function (k) { return t[k]; })
      .sort(function (a, b) { return b.puan - a.puan || a.tarih - b.tarih; })
      .slice(0, 10)
      .map(function (k, i) {
        return { sira: i + 1, ad: maskele(k.ad, k.tip), puan: k.puan, mod: k.mod, detay: k.detay, galibiyet: k.galibiyet, ben: k.ad.toLowerCase() === benAd };
      });
  }
  return { oyun: oyun, tum: liste(tum), ay: liste(ay) };
}

// ==================== 3-2-1 ÇOKLU OYUNCU ODALARI ====================
// Sütunlar (1'den): 1 Kod · 2 Oluşturma · 3 Kurucu · 4 Misafir · 5 Mod · 6 Filtre · 7 Round · 8 KurucuTakım
// 9 MisafirTakım · 10 KurucuHazır · 11 MisafirHazır · 12 KurucuTahmin · 13 MisafirTahmin · 14 RoundBaşlangıçMs
// 15 Durum · 16 KurucuPuan · 17 MisafirPuan · 18 RoundKazananlar · 19 KurucuSonMs · 20 MisafirSonMs
// 21 ToplamRound · 22 KurucuSkorKaydı · 23 MisafirSkorKaydı

var ODA_BASLIK = ['OdaKodu', 'OlusturmaZamani', 'KurucuKullanici', 'MisafirKullanici', 'OyunModu', 'Filtre', 'MevcutRound',
  'KurucuTakim', 'MisafirTakim', 'KurucuHazir', 'MisafirHazir', 'KurucuTahminDurumu', 'MisafirTahminDurumu', 'RoundBaslangicMs',
  'Durum', 'KurucuPuan', 'MisafirPuan', 'RoundKazananlar', 'KurucuSonGorulmeMs', 'MisafirSonGorulmeMs', 'ToplamRound',
  'KurucuSkorKaydi', 'MisafirSkorKaydi'];

function odaBul(kod) {
  var s = sayfa('Odalar', ODA_BASLIK);
  var veri = s.getDataRange().getValues();
  kod = String(kod || '').trim().toUpperCase();
  for (var i = veri.length - 1; i >= 1; i--) {
    if (String(veri[i][0]).toUpperCase() === kod) {
      var r = veri[i];
      while (r.length < 23) r.push('');
      return { s: s, satir: i + 1, r: r };
    }
  }
  throw hata('Oda bulunamadı.');
}

function rolu(o, oda) {
  var ad = o.kullanici.toLowerCase();
  if (String(oda.r[2]).toLowerCase() === ad) return 'kurucu';
  if (String(oda.r[3]).toLowerCase() === ad) return 'misafir';
  throw hata('Bu odada değilsin.');
}

function hucre(oda, sutun, deger) { oda.s.getRange(oda.satir, sutun).setValue(deger); oda.r[sutun - 1] = deger; }

function eskiOdalariTemizle() {
  var s = sayfa('Odalar', ODA_BASLIK);
  var veri = s.getDataRange().getValues();
  var sinir = Date.now() - AYAR.ODA_OMUR_SAAT * 3600000;
  for (var i = veri.length - 1; i >= 1; i--) {
    var d = tarihCoz(veri[i][1]);
    if (d && d.getTime() < sinir) s.deleteRow(i + 1);
  }
}

function odaKur(o, d) {
  if (Math.random() < 0.1) eskiOdalariTemizle();
  var kod = Math.random().toString(36).substring(2, 7).toUpperCase();
  var toplam = Math.max(3, Math.min(15, Number(d.toplamRound) || 7));
  var simdi = Date.now();
  sayfa('Odalar', ODA_BASLIK).appendRow([kod, simdiStr(), o.kullanici, '', '1v1', metin(d.filtre || 'Hepsi', 30), 1, '', '',
    'HAYIR', 'HAYIR', 'bekliyor', 'bekliyor', 0, 'bekliyor', 0, 0, '', simdi, 0, toplam, '', '']);
  return { odaKodu: kod, rol: 'kurucu', toplamRound: toplam };
}

function odayaKatil(o, d) {
  var oda = odaBul(d.odaKodu);
  var durum = oda.r[14];
  if (['rakip_cikti', 'oyun_bitti', 'iptal'].indexOf(durum) !== -1) throw hata('Bu oda kapanmış.');
  if (String(oda.r[2]).toLowerCase() === o.kullanici.toLowerCase()) throw hata('Kendi odana rakip olarak katılamazsın.');
  if (oda.r[3] && String(oda.r[3]).toLowerCase() !== o.kullanici.toLowerCase()) throw hata('Bu oda dolu.');
  var simdi = Date.now();
  hucre(oda, 4, o.kullanici);
  hucre(oda, 15, 'takim_secimi');
  hucre(oda, 19, simdi);
  hucre(oda, 20, simdi);
  return { odaKodu: oda.r[0], rol: 'misafir', filtre: oda.r[5], toplamRound: Number(oda.r[20]) || 7 };
}

function takimSec(o, d) {
  var oda = odaBul(d.odaKodu);
  var rol = rolu(o, oda);
  var takim = metin(d.takim, 80);
  if (!takim) throw hata('Takım seçmelisin.');
  var simdi = Date.now();
  if (rol === 'kurucu') { hucre(oda, 8, takim); hucre(oda, 10, 'EVET'); hucre(oda, 19, simdi); }
  else { hucre(oda, 9, takim); hucre(oda, 11, 'EVET'); hucre(oda, 20, simdi); }

  if (oda.r[9] === 'EVET' && oda.r[10] === 'EVET') {
    if (String(oda.r[7]).toLowerCase() === String(oda.r[8]).toLowerCase()) {
      hucre(oda, 10, 'HAYIR'); hucre(oda, 11, 'HAYIR');
      hucre(oda, 15, 'ayni_takim_uyarisi');
      return { durum: 'ayni_takim', mesaj: 'İkiniz de aynı takımı seçtiniz! Farklı bir takım seçin.' };
    }
    var basla = Date.now() + 3200;
    hucre(oda, 14, basla);
    hucre(oda, 15, 'oynaniyor');
    hucre(oda, 19, basla);
    hucre(oda, 20, basla);
  }
  return { durum: 'ok' };
}

function tahminBildir(o, d) {
  var oda = odaBul(d.odaKodu);
  var rol = rolu(o, oda);
  if (oda.r[14] !== 'oynaniyor') return { durum: oda.r[14] };
  var durumSutunu = rol === 'kurucu' ? 12 : 13;
  if (oda.r[durumSutunu - 1] !== 'bekliyor') return { sonuc: 'zaten_tahmin_edildi' };      // round başına tek tahmin
  var gecmis = oda.r[17] ? oda.r[17] + ', ' : '';

  if (d.dogruMu) {
    // Kalan süreyi istemciden değil, round başlangıç zamanından hesapla
    var kalan = Math.max(1, Math.min(30, 30 - Math.floor((Date.now() - Number(oda.r[13])) / 1000)));
    var kazanilan = 100 + kalan * 10;
    var puanSutunu = rol === 'kurucu' ? 16 : 17;
    hucre(oda, durumSutunu, 'dogru');
    hucre(oda, puanSutunu, Number(oda.r[puanSutunu - 1] || 0) + kazanilan);
    hucre(oda, 15, 'round_bitti');
    hucre(oda, 18, gecmis + 'R' + oda.r[6] + ':' + o.kullanici + ' (' + metin(d.tahmin, 60) + ')');
    return { sonuc: 'dogru', kazanan: o.kullanici, puan: kazanilan };
  }
  hucre(oda, durumSutunu, 'yanlis');
  var diger = rol === 'kurucu' ? oda.r[12] : oda.r[11];
  if (diger === 'yanlis') {
    hucre(oda, 15, 'round_gecersiz');
    hucre(oda, 18, gecmis + 'R' + oda.r[6] + ':Gecersiz');
    return { sonuc: 'gecersiz' };
  }
  return { sonuc: 'yanlis_bekle' };
}

function sureDoldu(o, d) {
  var oda = odaBul(d.odaKodu);
  rolu(o, oda);
  if (oda.r[14] === 'oynaniyor' && Date.now() - Number(oda.r[13]) >= 29000) {
    hucre(oda, 15, 'round_gecersiz');
    hucre(oda, 18, (oda.r[17] ? oda.r[17] + ', ' : '') + 'R' + oda.r[6] + ':SureDoldu');
  }
  return {};
}

function odadanCik(o, d) {
  var oda;
  try { oda = odaBul(d.odaKodu); } catch (e) { return {}; }
  rolu(o, oda);
  var durum = oda.r[14];
  if (['oyun_bitti', 'rakip_cikti', 'iptal'].indexOf(durum) === -1) {
    if (!oda.r[3]) hucre(oda, 15, 'iptal');
    else { hucre(oda, 15, 'rakip_cikti'); hucre(oda, 18, 'Cikan:' + o.kullanici); }
  }
  return {};
}

function sonrakiRound(o, d) {
  var oda = odaBul(d.odaKodu);
  rolu(o, oda);
  var durum = oda.r[14];
  if (durum !== 'round_bitti' && durum !== 'round_gecersiz') return { durum: durum };
  var mevcut = Number(oda.r[6]);
  var toplam = Number(oda.r[20]) || 7;
  if (mevcut >= toplam) {
    hucre(oda, 15, 'oyun_bitti');
    return { durum: 'oyun_bitti', toplamRound: toplam };
  }
  var simdi = Date.now();
  oda.s.getRange(oda.satir, 7, 1, 7).setValues([[mevcut + 1, '', '', 'HAYIR', 'HAYIR', 'bekliyor', 'bekliyor']]);
  hucre(oda, 15, 'takim_secimi');
  hucre(oda, 19, simdi);
  hucre(oda, 20, simdi);
  return { yeniRound: mevcut + 1, toplamRound: toplam };
}

function odaDurumu(o, kod) {
  var oda = odaBul(kod);
  var rol = rolu(o, oda);
  var r = oda.r, simdi = Date.now(), durum = r[14];
  var kilit = LockService.getScriptLock();
  var kilitli = kilit.tryLock(2000);
  try {
    if (kilitli) hucre(oda, rol === 'kurucu' ? 19 : 20, simdi);
    var rakipSon = Number(rol === 'kurucu' ? r[19] : r[18]) || 0;
    if (durum === 'oynaniyor' && r[3] && rakipSon > 0 && simdi - rakipSon > 45000) {
      durum = 'rakip_cikti';
      if (kilitli) { hucre(oda, 15, 'rakip_cikti'); hucre(oda, 18, 'Cikan:' + (rol === 'kurucu' ? r[3] : r[2])); }
    }
  } finally {
    if (kilitli) kilit.releaseLock();
  }
  var gizli = ['bekliyor', 'takim_secimi', 'ayni_takim_uyarisi'].indexOf(durum) !== -1;
  return {
    odaKodu: r[0], kurucu: r[2], misafir: r[3], filtre: r[5], round: r[6], toplamRound: Number(r[20]) || 7,
    kurucuTakim: gizli && rol !== 'kurucu' ? '???' : r[7],
    misafirTakim: gizli && rol !== 'misafir' ? '???' : r[8],
    kurucuHazir: r[9], misafirHazir: r[10], kurucuTahminDurumu: r[11], misafirTahminDurumu: r[12],
    roundBaslangicMs: r[13], durum: durum, kurucuPuan: r[15], misafirPuan: r[16], roundKazananlar: r[17], rol: rol
  };
}

/** 1v1 skoru istemciden değil odanın kendi kaydından alınır; her oyuncu bir kez kaydedebilir. */
function odaSkoru(o, kod) {
  var oda = odaBul(kod);
  var rol = rolu(o, oda);
  if (oda.r[14] !== 'oyun_bitti') throw hata('Maç henüz bitmedi.');
  var kayitSutunu = rol === 'kurucu' ? 22 : 23;
  if (oda.r[kayitSutunu - 1]) throw hata('Bu maçın skoru zaten kaydedildi.');
  hucre(oda, kayitSutunu, 'EVET');
  var benim = Number(rol === 'kurucu' ? oda.r[15] : oda.r[16]) || 0;
  var rakip = Number(rol === 'kurucu' ? oda.r[16] : oda.r[15]) || 0;
  return { puan: benim, mod: '1v1', detay: { kazandi: benim > rakip, rakip: rol === 'kurucu' ? oda.r[3] : oda.r[2], oda: oda.r[0] } };
}

// ==================== YÖNETİM (editörden çalıştır) ====================

/** İLK KURULUM: Kullanicilar sayfasındaki düz metin şifreleri hash'e çevirir. */
function tumSifreleriHashle() {
  var s = sayfa('Kullanicilar');
  var veri = s.getDataRange().getValues();
  var say = 0;
  for (var i = 1; i < veri.length; i++) {
    var sifre = String(veri[i][1] == null ? '' : veri[i][1]).trim().replace(/^'/, '');
    if (!veri[i][0] || !sifre || sifre.indexOf('h1$') === 0) continue;
    s.getRange(i + 1, 2).setValue(sifreHashle(sifre));
    say++;
  }
  ss().toast(say + ' şifre hash\'lendi.');
}

/** Öğrenci şifresini sıfırla: editörde sifreSifirla('ahmet_yilmaz', '101') */
function sifreSifirla(kullanici, yeniSifre) {
  var k = kullaniciBul(kullanici);
  if (!k) throw new Error('Kullanıcı bulunamadı: ' + kullanici);
  sayfa('Kullanicilar').getRange(k.satir, 2).setValue(sifreHashle(String(yeniSifre).trim()));
  CacheService.getScriptCache().remove('hatali_' + k.ad.toLowerCase());
  return 'Şifre güncellendi: ' + k.ad;
}

/** Kullanicilar sayfasına yeni öğrenci ekle: ogrenciEkle('ayse_kaya', '205') */
function ogrenciEkle(kullanici, sifre, tip) {
  if (kullaniciBul(kullanici)) throw new Error('Zaten var: ' + kullanici);
  sayfa('Kullanicilar').appendRow([String(kullanici).trim(), sifreHashle(String(sifre).trim()), simdiStr(), tip || 'Ogrenci']);
  return 'Eklendi: ' + kullanici;
}

/** Tüm oturumları geçersiz kıl (örneğin bir tahta hesabının şifresi sızdıysa). */
function tumOturumlariKapat() {
  PropertiesService.getScriptProperties().deleteProperty('OTURUM_SIRRI');
  return 'Herkesin tekrar giriş yapması gerekecek.';
}
