/* Who Am I? · Hangisi Değerli?
   Ortak değişkenler ve menü/oturum fonksiyonları js/kabuk.js içindedir. */



    let wPool = [];
    let wSelectedLeagues = [];
    let wMode = 'normal';
    let wTarget = null;
    let wAttempts = 0;
    const wMaxAttempts = 8;
    let wTimer = null;
    let wSeconds = 0;
    let wLbData = { allTime: [], thisMonth: [] };
    let wActiveLbTab = 'allTime';

    let vPool = [];
    let vSelectedLeagues = [];
    let vMode = 'normal';
    let vPlayerA = null;
    let vPlayerB = null;
    let vStreak = 0;
    let vLbData = { allTime: [], thisMonth: [] };
    let vActiveLbTab = 'allTime';
    let vCountDownTimer = null;
    let vSecondsLeft = 5;
    let isProcessingGuess = false;

    // MEVKİ EŞLEŞME (YEŞİL, TURUNCU, KIRMIZI) KONTROLÜ
    function getPositionMatchClass(guessedPos, targetPos) {
      if (!guessedPos || !targetPos) return 'bg-red';
      const g = String(guessedPos).trim().toLowerCase();
      const t = String(targetPos).trim().toLowerCase();
      
      if (g === t) return 'bg-green';
      
      const getGroup = (pos) => {
        if (pos.includes('kaleci')) return 'gk';
        if (pos.includes('bek') || pos.includes('stoper') || pos.includes('defans')) return 'def';
        if (pos.includes('orta') || pos.includes('libero')) return 'mid';
        if (pos.includes('kanat') || pos.includes('santrafor') || pos.includes('forvet')) return 'att';
        return pos;
      };
      
      if (getGroup(g) === getGroup(t)) {
        return 'bg-orange';
      }
      
      return 'bg-red';
    }












    function fetchWhoAmILb() {
      google.script.run.withSuccessHandler(function(data) {
        if (data) {
          wLbData.allTime = data.allTime || [];
          wLbData.thisMonth = data.thisMonth || [];
          renderWhoAmILb();
        }
      }).getLeaderboardWhoAmI();
    }

    function initWhoAmIFilters() {
      if (!allPlayers || allPlayers.length === 0) return;
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      if (wSelectedLeagues.length === 0) wSelectedLeagues = [...uniqueLeagues];
      renderWhoAmIFilters();
      updateWhoAmIPool();
    }

    function setModeW(mode) {
      wMode = mode;
      document.getElementById('mode-w-normal').className = 'btn-mode' + (mode === 'normal' ? ' active' : '');
      document.getElementById('mode-w-star').className = 'btn-mode' + (mode === 'star' ? ' active' : '');
      document.getElementById('mode-w-daily').className = 'btn-mode' + (mode === 'daily' ? ' active' : '');

      if (mode === 'star' || mode === 'daily') {
        const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
        wSelectedLeagues = [...uniqueLeagues];
      }
      renderWhoAmIFilters();
      updateWhoAmIPool();
    }

    function renderWhoAmIFilters() {
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      const chipsBox = document.getElementById('league-chips-w');
      chipsBox.innerHTML = '';

      if (wMode === 'daily') {
        chipsBox.innerHTML = '<div style="font-size:0.85rem; color:var(--accent-green); font-weight:bold;">📅 Her gün 00:00\'da yenilenen ortak futbolcu!</div>';
        return;
      }

      uniqueLeagues.forEach(l => {
        const chip = document.createElement('div');
        chip.className = 'league-chip' + (wSelectedLeagues.includes(l) ? ' active' : '') + (wMode === 'star' ? ' locked' : '');
        chip.innerText = l;
        chip.onclick = () => {
          if (wMode === 'star') return;
          if (wSelectedLeagues.includes(l)) {
            if (wSelectedLeagues.length === 1) return alert("En az 1 lig kalmalıdır!");
            wSelectedLeagues = wSelectedLeagues.filter(x => x !== l);
            chip.classList.remove('active');
          } else {
            wSelectedLeagues.push(l);
            chip.classList.add('active');
          }
          updateWhoAmIPool();
        };
        chipsBox.appendChild(chip);
      });
    }

    function updateWhoAmIPool() {
      if (wMode === 'daily') {
        wPool = allPlayers;
        document.getElementById('mult-badge-w').innerText = `📅 Günün Modu (Bireysel)`;
        return;
      }
      if (wMode === 'star') {
        wPool = allPlayers.filter(p => p.piyasaDegeriSayisal >= 20000000);
      } else {
        wPool = allPlayers.filter(p => wSelectedLeagues.includes(p.lig));
      }
      const mult = calculateTotalMult(wMode === 'star', wSelectedLeagues.length);
      document.getElementById('mult-badge-w').innerText = `🏆 Toplam Katsayı: ${mult}x`;
    }

    function returnToWhoAmILobby() {
      if (wTimer) clearInterval(wTimer);
      document.getElementById('game-whoami').classList.remove('in-gameplay');
      document.getElementById('w-lobby').style.display = 'flex';
      document.getElementById('w-gameplay').style.display = 'none';
    }

    function startWhoAmIGame() {
      if (wPool.length === 0) return alert("Seçilen kriterlerde oyuncu bulunamadı!");
      document.getElementById('result-modal').style.display = 'none';
      document.getElementById('game-whoami').classList.add('in-gameplay');
      document.getElementById('w-lobby').style.display = 'none';
      document.getElementById('w-gameplay').style.display = 'flex';
      resetWhoAmIUI();
    }

    function resetWhoAmIUI() {
      wAttempts = 0;
      document.getElementById('lives-count').innerText = wMaxAttempts;
      document.getElementById('attempts').innerHTML = '';
      document.getElementById('player-search').value = '';
      
      const giveUpBtn = document.getElementById('btn-give-up-w');
      if (giveUpBtn) giveUpBtn.style.display = (wMode === 'daily') ? 'none' : 'inline-block';

      document.getElementById('result-modal').style.display = 'none';

      if (wMode === 'daily') {
        google.script.run.withSuccessHandler(function(p) {
          if (p) wTarget = p;
        }).getDailyPlayer();
      } else {
        wTarget = wPool[Math.floor(Math.random() * wPool.length)];
      }

      wSeconds = 0;
      if (wTimer) clearInterval(wTimer);
      wTimer = setInterval(() => {
        wSeconds++;
        document.getElementById('timer').innerText = wSeconds + 's';
      }, 1000);
    }

    function giveUpWhoAmI() {
      if (wMode === 'daily' || !wTarget) return;
      if (confirm("Pes edip gizli futbolcuyu görmek istediğinizden emin misiniz?")) {
        clearInterval(wTimer);
        showResultModal(false, `Aranan Oyuncu: ${wTarget.isim} (${wTarget.takim} - ${wTarget.lig})`, "PES ETTİNİZ!");
      }
    }

    const searchInput = document.getElementById('player-search');
    const autoList = document.getElementById('autocomplete-list');

    searchInput.addEventListener('input', function() {
      const val = this.value.toLowerCase().trim();
      autoList.innerHTML = '';
      if (val.length < 3) return;

      const matches = wPool.filter(p => p.isim.toLowerCase().includes(val));
      matches.forEach(p => {
        const item = document.createElement('div');
        item.innerHTML = `<span><strong>${escapeHtml(p.isim)}</strong></span><span style="color:var(--text-muted); font-size:0.8rem;">${escapeHtml(p.takim)}</span>`;
        item.onclick = () => {
          makeGuessWhoAmI(p);
          searchInput.value = '';
          autoList.innerHTML = '';
        };
        autoList.appendChild(item);
      });
    });

    function makeGuessWhoAmI(guessed) {
      if (!wTarget) return;
      wAttempts++;
      document.getElementById('lives-count').innerText = wMaxAttempts - wAttempts;

      const isCorrect = (guessed.id === wTarget.id);
      const teamMatch = guessed.takim === wTarget.takim;
      const leagueMatch = guessed.lig === wTarget.lig;
      const posMatchClass = getPositionMatchClass(guessed.pozisyon, wTarget.pozisyon);
      const ageMatch = guessed.yas === wTarget.yas;
      const ageArrow = guessed.yas < wTarget.yas ? '↑' : (guessed.yas > wTarget.yas ? '↓' : '');
      const numMatch = guessed.formaNo === wTarget.formaNo;
      const numArrow = guessed.formaNo < wTarget.formaNo ? '↑' : (guessed.formaNo > wTarget.formaNo ? '↓' : '');
      const valMatch = guessed.piyasaDegeriSayisal === wTarget.piyasaDegeriSayisal;
      const valArrow = guessed.piyasaDegeriSayisal < wTarget.piyasaDegeriSayisal ? '↑' : (guessed.piyasaDegeriSayisal > wTarget.piyasaDegeriSayisal ? '↓' : '');

      const card = document.createElement('div');
      card.className = 'attempt-card';
      card.innerHTML = `
        <div class="attempt-header">Deneme ${wAttempts}/${wMaxAttempts}: ${escapeHtml(guessed.isim).toUpperCase()}</div>
        <div class="tiles-grid">
          <div class="tile ${leagueMatch ? 'bg-green' : 'bg-red'}"><span class="tile-label">LİG</span><span class="tile-val">${escapeHtml(guessed.lig)}</span></div>
          <div class="tile ${teamMatch ? 'bg-green' : 'bg-red'}"><span class="tile-label">KULÜP</span><span class="tile-val">${escapeHtml(guessed.takim)}</span></div>
          <div class="tile ${posMatchClass}"><span class="tile-label">MEVKİ</span><span class="tile-val">${escapeHtml(guessed.pozisyon)}</span></div>
          <div class="tile ${ageMatch ? 'bg-green' : 'bg-red'}"><span class="tile-label">YAŞ</span><span class="tile-val">${guessed.yas} ${ageArrow}</span></div>
          <div class="tile ${numMatch ? 'bg-green' : 'bg-red'}"><span class="tile-label">FORMA</span><span class="tile-val">#${guessed.formaNo} ${numArrow}</span></div>
          <div class="tile ${valMatch ? 'bg-green' : 'bg-red'}"><span class="tile-label">PD</span><span class="tile-val">${escapeHtml(guessed.piyasaDegeriStr)} ${valArrow}</span></div>
        </div>
      `;

      const container = document.getElementById('attempts');
      container.insertBefore(card, container.firstChild);

      if (isCorrect || wAttempts >= wMaxAttempts) {
        clearInterval(wTimer);
        const remLives = wMaxAttempts - wAttempts;
        if (isCorrect) {
          if (wMode === 'daily') {
            showResultModal(true, `🎉 Tebrikler! Günün Futbolcusunu ${wAttempts}. denemede ${wSeconds} saniyede bildiniz!`);
          } else {
            const mult = calculateTotalMult(wMode === 'star', wSelectedLeagues.length);
            let base = (remLives * 500) - (wSeconds * 2);
            if (base < 0) base = 0;
            const score = Math.round(base * mult);

            if (currentUser) {
              showResultModal(true, `${wAttempts}. denemede ${wSeconds} saniyede bildin!<br><strong>Kazanılan Puan: ${score}</strong> (${mult}x Katsayı)<br><br><span id="modal-score-note" style="color:var(--text-muted);">Skor durumu kontrol ediliyor...</span>`);
              
              const lCount = wSelectedLeagues ? wSelectedLeagues.length : 1;
              google.script.run.withSuccessHandler(res => {
                if (res && res.success) {
                  wLbData.allTime = res.leaderboard.allTime;
                  wLbData.thisMonth = res.leaderboard.thisMonth;
                  renderWhoAmILb();

                  const noteEl = document.getElementById('modal-score-note');
                  if (noteEl) {
                    if (res.isNewRecord) {
                      noteEl.innerHTML = `<span style="color:var(--accent-green); font-weight:bold;">🎉 Yeni Rekor! Skorunuz Liderlik Tablosuna Kaydedildi.</span>`;
                    } else {
                      noteEl.innerHTML = `<span style="color:var(--accent-yellow);">Mevcut rekorunuz (${res.currentHighScore} Puan) daha yüksek olduğu için korundu.</span>`;
                    }
                  }
                }
              }).saveScoreWhoAmI(currentUser, wTarget.isim, wSeconds, remLives, lCount, (wMode === 'star'));
            } else {
              const noteText = `<span style="color:var(--accent-yellow); font-size:0.82rem;">⚠️ Misafir modundasınız. Skor kaydı için giriş yapabilirsiniz.</span>`;
              showResultModal(true, `${wAttempts}. denemede ${wSeconds} saniyede bildin!<br><strong>Kazanılan Puan: ${score}</strong> (${mult}x Katsayı)<br><br>${noteText}`);
            }
          }
        } else {
          showResultModal(false, `Aranan Oyuncu: ${wTarget.isim} (${wTarget.takim})`);
        }
      }
    }

    function switchLbW(tab) {
      wActiveLbTab = tab;
      document.getElementById('tab-w-alltime').className = 'lb-tab' + (tab === 'allTime' ? ' active' : '');
      document.getElementById('tab-w-thismonth').className = 'lb-tab' + (tab === 'thisMonth' ? ' active' : '');
      renderWhoAmILb();
    }

    function renderWhoAmILb() {
      const box = document.getElementById('lb-w-content');
      box.innerHTML = '';
      const items = wLbData[wActiveLbTab] || [];
      if (items.length === 0) return box.innerHTML = '<div style="color:var(--text-muted); padding:15px; text-align:center;">Kayıt Yok.</div>';

      items.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = 'lb-item';
        div.innerHTML = `
          <div>
            <strong style="color:#fff;">${idx + 1}. ${escapeHtml(maskName(item.name))}</strong>
            <span class="league-count-badge">${item.leagueCount}</span>
            <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(item.player)}</div>
          </div>
          <div style="text-align:right;">
            <div class="score-tag">${item.score} P</div>
            <div style="font-size:0.7rem; color:var(--text-muted);">${item.lives} Hak / ${item.duration}s</div>
          </div>
        `;
        box.appendChild(div);
      });
    }

    function fetchValueGameLb() {
      google.script.run.withSuccessHandler(function(data) {
        if (data) { vLbData = data; renderValueGameLb(); }
      }).getLeaderboardValueGame();
    }

    function initValueFilters() {
      if (!allPlayers || allPlayers.length === 0) return;
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      if (vSelectedLeagues.length === 0) vSelectedLeagues = [...uniqueLeagues];
      renderValueFilters();
      updateValueGamePool();
    }

    function setModeV(mode) {
      vMode = mode;
      document.getElementById('mode-v-normal').className = 'btn-mode' + (mode === 'normal' ? ' active' : '');
      document.getElementById('mode-v-star').className = 'btn-mode' + (mode === 'star' ? ' active' : '');

      if (mode === 'star') {
        const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
        vSelectedLeagues = [...uniqueLeagues];
      }
      renderValueFilters();
      updateValueGamePool();
    }

    function renderValueFilters() {
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      const chipsBox = document.getElementById('league-chips-v');
      chipsBox.innerHTML = '';

      uniqueLeagues.forEach(l => {
        const chip = document.createElement('div');
        chip.className = 'league-chip' + (vSelectedLeagues.includes(l) ? ' active' : '') + (vMode === 'star' ? ' locked' : '');
        chip.innerText = l;
        chip.onclick = () => {
          if (vMode === 'star') return;
          if (vSelectedLeagues.includes(l)) {
            if (vSelectedLeagues.length === 1) return alert("En az 1 lig kalmalıdır!");
            vSelectedLeagues = vSelectedLeagues.filter(x => x !== l);
            chip.classList.remove('active');
          } else {
            vSelectedLeagues.push(l);
            chip.classList.add('active');
          }
          updateValueGamePool();
        };
        chipsBox.appendChild(chip);
      });
    }

    function updateValueGamePool() {
      if (vMode === 'star') {
        vPool = allPlayers.filter(p => p.piyasaDegeriSayisal >= 20000000);
      } else {
        vPool = allPlayers.filter(p => vSelectedLeagues.includes(p.lig));
      }
      const mult = calculateTotalMult(vMode === 'star', vSelectedLeagues.length);
      document.getElementById('mult-badge-v').innerText = `🏆 Toplam Katsayı: ${mult}x`;
    }

    function returnToValueLobby() {
      if (vCountDownTimer) clearInterval(vCountDownTimer);
      document.getElementById('game-value').classList.remove('in-gameplay');
      document.getElementById('v-lobby').style.display = 'flex';
      document.getElementById('v-gameplay').style.display = 'none';
    }

    function startValueGame() {
      if (vPool.length < 2) return alert("Seçilen filtrelerde yeterli oyuncu yok!");
      document.getElementById('result-modal').style.display = 'none';
      document.getElementById('game-value').classList.add('in-gameplay');
      document.getElementById('v-lobby').style.display = 'none';
      document.getElementById('v-gameplay').style.display = 'flex';
      
      vStreak = 0;
      document.getElementById('current-streak').innerText = vStreak;
      vPlayerA = vPool[Math.floor(Math.random() * vPool.length)];
      pickNewPlayerB();
      renderValueCards();
      enableValueButtons(true);
      startValueTimer();
    }

    function startValueTimer() {
      if (vCountDownTimer) clearInterval(vCountDownTimer);
      vSecondsLeft = 5;
      document.getElementById('v-timer-sec').innerText = vSecondsLeft;

      vCountDownTimer = setInterval(() => {
        vSecondsLeft--;
        document.getElementById('v-timer-sec').innerText = vSecondsLeft;
        if (vSecondsLeft <= 0) {
          clearInterval(vCountDownTimer);
          finishValueGame(true);
        }
      }, 1000);
    }

    function pickNewPlayerB() {
      let candidate;
      let attempts = 0;
      do {
        candidate = vPool[Math.floor(Math.random() * vPool.length)];
        attempts++;
        if (attempts > 100) break;
      } while (
        candidate.id === vPlayerA.id || 
        candidate.piyasaDegeriSayisal === vPlayerA.piyasaDegeriSayisal
      );
      vPlayerB = candidate;
    }

    function renderValueCards() {
      document.getElementById('card-a-name').innerText = vPlayerA.isim;
      document.getElementById('card-a-team').innerText = `${vPlayerA.takim} (${vPlayerA.lig})`;
      document.getElementById('card-a-mv').innerText = vPlayerA.piyasaDegeriStr;

      document.getElementById('card-b-name').innerText = vPlayerB.isim;
      document.getElementById('card-b-team').innerText = `${vPlayerB.takim} (${vPlayerB.lig})`;
      document.getElementById('card-b-mv').innerText = '?';
    }

    function enableValueButtons(enable) {
      document.getElementById('btn-higher').disabled = !enable;
      document.getElementById('btn-lower').disabled = !enable;
      isProcessingGuess = !enable;
    }

    function guessValue(choice) {
      if (!vPlayerA || !vPlayerB || isProcessingGuess) return;
      isProcessingGuess = true;
      if (vCountDownTimer) clearInterval(vCountDownTimer);
      enableValueButtons(false);

      const valA = vPlayerA.piyasaDegeriSayisal;
      const valB = vPlayerB.piyasaDegeriSayisal;

      let isCorrect = false;
      if (choice === 'higher' && valB > valA) isCorrect = true;
      if (choice === 'lower' && valB < valA) isCorrect = true;

      document.getElementById('card-b-mv').innerText = vPlayerB.piyasaDegeriStr;

      if (isCorrect) {
        vStreak++;
        document.getElementById('current-streak').innerText = vStreak;
        setTimeout(() => {
          vPlayerA = vPlayerB;
          pickNewPlayerB();
          renderValueCards();
          enableValueButtons(true);
          startValueTimer();
        }, 1200);
      } else {
        setTimeout(() => {
          finishValueGame(false);
        }, 1200);
      }
    }

    function finishValueGame(isTimeout) {
      enableValueButtons(false);
      document.getElementById('card-b-mv').innerText = vPlayerB.piyasaDegeriStr;
      const mult = calculateTotalMult(vMode === 'star', vSelectedLeagues.length);
      const score = Math.round(vStreak * 100 * mult);
      const titleText = isTimeout ? "SÜRE DOLDU!" : "OYUN BİTTİ!";
      const reasonText = isTimeout ? `⏳ 5 Saniyelik Süreniz Doldu!<br>${vPlayerB.isim} değeri: ${vPlayerB.piyasaDegeriStr}` : `Yanlış Tahmin! ${vPlayerB.isim} değeri: ${vPlayerB.piyasaDegeriStr}`;

      if (currentUser && vStreak > 0) {
        showResultModal(vStreak > 0, `${reasonText}<br><br><strong>Seri: ${vStreak}</strong> | <strong>Puan: ${score}</strong><br><br><span id="modal-score-note" style="color:var(--text-muted);">Skor durumu kontrol ediliyor...</span>`, titleText);

        const lCount = vSelectedLeagues ? vSelectedLeagues.length : 1;
        google.script.run.withSuccessHandler(res => {
          if (res && res.success) {
            vLbData = res.leaderboard;
            renderValueGameLb();

            const noteEl = document.getElementById('modal-score-note');
            if (noteEl) {
              if (res.isNewRecord) {
                noteEl.innerHTML = `<span style="color:var(--accent-green); font-weight:bold;">🎉 Yeni Rekor! Skorunuz Liderlik Tablosuna Kaydedildi.</span>`;
              } else {
                noteEl.innerHTML = `<span style="color:var(--accent-yellow);">Mevcut rekorunuz (${res.currentHighScore} Puan) daha yüksek olduğu için korundu.</span>`;
              }
            }
          }
        }).saveScoreValueGame(currentUser, vStreak, lCount, (vMode === 'star'));
      } else {
        let noteText = "";
        if (!currentUser && vStreak > 0) {
          noteText = `<br><br><span style="color:var(--accent-yellow); font-size:0.82rem;">⚠️ Misafir modundasınız. Kayıt için giriş yapabilirsiniz.</span>`;
        }
        showResultModal(vStreak > 0, `${reasonText}<br><br><strong>Seri: ${vStreak}</strong> | <strong>Puan: ${score}</strong>${noteText}`, titleText);
      }
    }

    function switchLbV(tab) {
      vActiveLbTab = tab;
      document.getElementById('tab-v-alltime').className = 'lb-tab' + (tab === 'allTime' ? ' active' : '');
      document.getElementById('tab-v-thismonth').className = 'lb-tab' + (tab === 'thisMonth' ? ' active' : '');
      renderValueGameLb();
    }

    function renderValueGameLb() {
      const box = document.getElementById('lb-v-content');
      box.innerHTML = '';
      const items = vLbData[vActiveLbTab] || [];
      if (items.length === 0) return box.innerHTML = '<div style="color:var(--text-muted); padding:15px; text-align:center;">Kayıt Yok.</div>';

      items.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = 'lb-item';
        div.innerHTML = `
          <div>
            <strong style="color:#fff;">${idx + 1}. ${escapeHtml(maskName(item.name))}</strong>
            <span class="league-count-badge">${item.leagueCount}</span>
            <div style="font-size:0.72rem; color:var(--text-muted);">Seri: ${item.streak}</div>
          </div>
          <div style="text-align:right;">
            <div class="score-tag">${item.score} P</div>
          </div>
        `;
        box.appendChild(div);
      });
    }


  