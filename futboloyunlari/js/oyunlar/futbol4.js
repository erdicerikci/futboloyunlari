/* Futbol Grid 3x3 · Bütçe Avcısı · Bağlantı Zinciri · Hızlı Kimlik Avı (+ ses motoru)
   Ortak değişkenler ve menü/oturum fonksiyonları js/kabuk.js içindedir. */

    // ----------------------------------------------------
    // WEB AUDIO API SES MOTORU (HARİCİ DOSYA GEREKTİRMEZ)
    // ----------------------------------------------------
    let soundEnabled = localStorage.getItem('futbolSoundEnabled') !== 'false';
    let audioCtx = null;

    function getAudioCtx() {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          audioCtx = new AudioContextClass();
        }
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      return audioCtx;
    }

    function updateSoundUI() {
      const btn = document.getElementById('btn-sound-toggle');
      if (!btn) return;
      if (soundEnabled) {
        btn.innerText = '🔊 Ses Açık';
        btn.classList.remove('muted');
      } else {
        btn.innerText = '🔇 Ses Kapalı';
        btn.classList.add('muted');
      }
    }

    function toggleSound() {
      soundEnabled = !soundEnabled;
      localStorage.setItem('futbolSoundEnabled', soundEnabled);
      updateSoundUI();
      if (soundEnabled) playSound('click');
    }

    function playTone(ctx, freq, type, startTime, duration, peakGain) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    function playSound(type, streakLevel = 0) {
      if (!soundEnabled) return;
      const ctx = getAudioCtx();
      if (!ctx) return;

      const now = ctx.currentTime;
      const pitchShift = Math.min(streakLevel, 6) * 28;

      if (type === 'click') {
        playTone(ctx, 520, 'sine', now, 0.06, 0.07);
      } else if (type === 'tick') {
        playTone(ctx, 880, 'triangle', now, 0.045, 0.055);
      } else if (type === 'correct') {
        playTone(ctx, 523.25 + pitchShift, 'sine', now, 0.14, 0.13);
        playTone(ctx, 659.25 + pitchShift, 'sine', now + 0.08, 0.18, 0.14);
        if (streakLevel >= 2) {
          playTone(ctx, 783.99 + pitchShift, 'triangle', now + 0.15, 0.22, 0.12);
        }
      } else if (type === 'wrong') {
        playTone(ctx, 210, 'sawtooth', now, 0.16, 0.11);
        playTone(ctx, 155, 'sawtooth', now + 0.12, 0.24, 0.11);
      } else if (type === 'win') {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((n, idx) => {
          playTone(ctx, n, 'triangle', now + idx * 0.09, 0.28, 0.14);
        });
      } else if (type === 'gameover') {
        const notes = [392.00, 349.23, 311.13, 261.63];
        notes.forEach((n, idx) => {
          playTone(ctx, n, 'sine', now + idx * 0.12, 0.26, 0.12);
        });
      }
    }

    // ----------------------------------------------------
    // GENEL OYUN DEĞİŞKENLERİ
    // ----------------------------------------------------


    // 1. OYUN: FUTBOL GRID DEĞİŞKENLERİ
    let gPool = [];
    let gSelectedLeagues = [];
    let gMode = 'normal';
    let gRows = [];
    let gCols = [];
    let gCells = Array(9).fill(null);
    let gSelectedCell = 0;
    let gLives = 12;
    let gTimer = null;
    let gSeconds = 0;
    let gLbData = { allTime: [], thisMonth: [] };
    let gActiveLbTab = 'allTime';

    // 2. OYUN: BÜTÇE AVCISI DEĞİŞKENLERİ
    let bPool = [];
    let bSelectedLeagues = [];
    let bMode = 'normal';
    let bCandidates = [];
    let bSelectedIds = [];
    let bLimit = 0;
    let bTimer = null;
    let bSecondsLeft = 30;
    let bIsFinished = false;
    let bLbData = { allTime: [], thisMonth: [] };
    let bActiveLbTab = 'allTime';

    // 3. OYUN: BAĞLANTI ZİNCİRİ DEĞİŞKENLERİ
    let cPool = [];
    let cSelectedLeagues = [];
    let cMode = 'normal';
    let cCurrentPlayer = null;
    let cUsedIds = new Set();
    let cChainCount = 0;
    let cTimer = null;
    let cSecondsLeft = 15;
    let cIsFinished = false;
    let cLbData = { allTime: [], thisMonth: [] };
    let cActiveLbTab = 'allTime';

    // 4. OYUN: HIZLI KİMLİK AVI (QUIZ) DEĞİŞKENLERİ
    let qPool = [];
    let qSelectedLeagues = [];
    let qMode = 'normal';
    let qLives = 3;
    let qCorrectCount = 0;
    let qStreak = 0;
    let qMaxStreak = 0;
    let qRawScore = 0;
    let qAskedPlayerIds = new Set();
    let qCurrentQuestion = null;
    let qTimer = null;
    let qSecondsLeft = 10;
    let qIsLocked = false;
    let qLbData = { allTime: [], thisMonth: [] };
    let qActiveLbTab = 'allTime';



    function formatEuroValue(val) {
      if (!val || val <= 0) return '0 €';
      if (val >= 1000000) {
        const mil = val / 1000000;
        return (Number.isInteger(mil) ? mil : mil.toFixed(2).replace(/\.?0+$/, '')) + ' Mil. €';
      }
      const bin = Math.round(val / 1000);
      return bin + ' Bin €';
    }



    // ----------------------------------------------------
    // OTURUM YÖNETİMİ
    // ----------------------------------------------------





    // ----------------------------------------------------
    // MENÜ & NAVİGASYON
    // ----------------------------------------------------


    // ----------------------------------------------------
    // 1. OYUN: FUTBOL GRID (3x3) MANTIĞI
    // ----------------------------------------------------
    function fetchGridLb() {
      google.script.run.withSuccessHandler(function(data) {
        if (data) {
          gLbData.allTime = data.allTime || [];
          gLbData.thisMonth = data.thisMonth || [];
          renderGridLb();
        }
      }).getLeaderboardGrid();
    }

    function initGridFilters() {
      if (!allPlayers || allPlayers.length === 0) return;
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      if (gSelectedLeagues.length === 0) gSelectedLeagues = [...uniqueLeagues];
      renderGridFilters();
      updateGridPool();
    }

    function setModeG(mode) {
      playSound('click');
      gMode = mode;
      document.getElementById('mode-g-normal').className = 'btn-mode' + (mode === 'normal' ? ' active' : '');
      document.getElementById('mode-g-star').className = 'btn-mode' + (mode === 'star' ? ' active' : '');

      if (mode === 'star') {
        const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
        gSelectedLeagues = [...uniqueLeagues];
      }
      renderGridFilters();
      updateGridPool();
    }

    function renderGridFilters() {
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      const chipsBox = document.getElementById('league-chips-g');
      chipsBox.innerHTML = '';

      uniqueLeagues.forEach(l => {
        const chip = document.createElement('div');
        chip.className = 'league-chip' + (gSelectedLeagues.includes(l) ? ' active' : '') + (gMode === 'star' ? ' locked' : '');
        chip.innerText = l;
        chip.onclick = () => {
          if (gMode === 'star') return;
          if (gSelectedLeagues.includes(l)) {
            if (gSelectedLeagues.length === 1) return alert("En az 1 lig kalmalıdır!");
            gSelectedLeagues = gSelectedLeagues.filter(x => x !== l);
            chip.classList.remove('active');
          } else {
            gSelectedLeagues.push(l);
            chip.classList.add('active');
          }
          playSound('click');
          updateGridPool();
        };
        chipsBox.appendChild(chip);
      });
    }

    function updateGridPool() {
      if (gMode === 'star') {
        gPool = allPlayers.filter(p => p.piyasaDegeriSayisal >= 20000000);
      } else {
        gPool = allPlayers.filter(p => gSelectedLeagues.includes(p.lig));
      }
      const mult = calculateTotalMult(gMode === 'star', gSelectedLeagues.length);
      document.getElementById('mult-badge-g').innerText = `🏆 Toplam Katsayı: ${mult}x`;
    }

    function returnToGridLobby() {
      if (gTimer) clearInterval(gTimer);
      document.getElementById('game-grid').classList.remove('in-gameplay');
      document.getElementById('g-lobby').style.display = 'flex';
      document.getElementById('g-gameplay').style.display = 'none';
    }

    function canAssignDistinctPlayers(cellCandidateIds) {
      const used = new Set();
      function backtrack(idx) {
        if (idx === 9) return true;
        const list = cellCandidateIds[idx];
        for (let i = 0; i < list.length; i++) {
          const pid = list[i];
          if (!used.has(pid)) {
            used.add(pid);
            if (backtrack(idx + 1)) return true;
            used.delete(pid);
          }
        }
        return false;
      }
      return backtrack(0);
    }

    function generateSolvableGrid(pool) {
      const rowCandidates = [];
      const clubCounts = {};
      pool.forEach(p => { if (p.takim) clubCounts[p.takim] = (clubCounts[p.takim] || 0) + 1; });
      Object.keys(clubCounts).forEach(club => {
        if (clubCounts[club] >= 3) {
          rowCandidates.push({ type: 'KULÜP', label: club, test: p => p.takim === club });
        }
      });

      const leagueCounts = {};
      pool.forEach(p => { if (p.lig) leagueCounts[p.lig] = (leagueCounts[p.lig] || 0) + 1; });
      Object.keys(leagueCounts).forEach(lg => {
        if (leagueCounts[lg] >= 4) {
          rowCandidates.push({ type: 'LİG', label: lg, test: p => p.lig === lg });
        }
      });

      rowCandidates.push(
        { type: 'DEĞER', label: '20M€ ve Üzeri', test: p => p.piyasaDegeriSayisal >= 20000000 },
        { type: 'DEĞER', label: '10M€ ve Üzeri', test: p => p.piyasaDegeriSayisal >= 10000000 },
        { type: 'DEĞER', label: '5M€ ve Altı', test: p => p.piyasaDegeriSayisal > 0 && p.piyasaDegeriSayisal <= 5000000 }
      );

      const colCandidates = [];
      const posCounts = {};
      pool.forEach(p => { if (p.pozisyon) posCounts[p.pozisyon] = (posCounts[p.pozisyon] || 0) + 1; });
      Object.keys(posCounts).forEach(pos => {
        if (posCounts[pos] >= 3) {
          colCandidates.push({ type: 'MEVKİ', label: pos, test: p => p.pozisyon === pos });
        }
      });

      colCandidates.push(
        { type: 'YAŞ', label: '23 Yaş ve Altı', test: p => p.yas > 0 && p.yas <= 23 },
        { type: 'YAŞ', label: '24 - 28 Yaş', test: p => p.yas >= 24 && p.yas <= 28 },
        { type: 'YAŞ', label: '29 Yaş ve Üzeri', test: p => p.yas >= 29 },
        { type: 'FORMA', label: '1 - 11 Forma No', test: p => p.formaNo >= 1 && p.formaNo <= 11 },
        { type: 'FORMA', label: '12+ Forma No', test: p => p.formaNo >= 12 }
      );

      const shuffle = arr => [...arr].sort(() => Math.random() - 0.5);

      for (let attempt = 0; attempt < 400; attempt++) {
        const rPick = shuffle(rowCandidates).slice(0, 3);
        const cPick = shuffle(colCandidates).slice(0, 3);
        if (rPick.length < 3 || cPick.length < 3) break;

        if (rPick[0].type === 'DEĞER' && rPick[1].type === 'DEĞER' && rPick[2].type === 'DEĞER') continue;
        if (cPick[0].type === 'FORMA' && cPick[1].type === 'FORMA') continue;

        const cellCandidateIds = [];
        let possible = true;

        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const matches = pool.filter(p => rPick[r].test(p) && cPick[c].test(p)).map(p => p.id);
            if (matches.length === 0) {
              possible = false;
              break;
            }
            cellCandidateIds.push(matches);
          }
          if (!possible) break;
        }

        if (possible && canAssignDistinctPlayers(cellCandidateIds)) {
          return { rows: rPick, cols: cPick };
        }
      }
      return null;
    }

    function startGridGame() {
      if (gPool.length < 9) return alert("Bu filtrede 3x3 tablo kurmak için yeterli oyuncu yok! Lütfen daha fazla lig seçin.");
      
      const generated = generateSolvableGrid(gPool);
      if (!generated) {
        return alert("Seçilen filtrelerde 9 benzersiz kesişim oluşturulamadı. Lütfen lig seçimini genişletin.");
      }

      playSound('click');
      gRows = generated.rows;
      gCols = generated.cols;
      gCells = Array(9).fill(null);
      gSelectedCell = 0;
      gLives = 12;

      document.getElementById('result-modal').style.display = 'none';
      document.getElementById('game-grid').classList.add('in-gameplay');
      document.getElementById('g-lobby').style.display = 'none';
      document.getElementById('g-gameplay').style.display = 'flex';

      document.getElementById('g-filled-count').innerText = '0';
      document.getElementById('g-lives-count').innerText = gLives;
      document.getElementById('grid-search').value = '';
      document.getElementById('grid-autocomplete').innerHTML = '';
      setGridFeedback("1. kutu seçili! Kriterlere uyan futbolcuyu aşağıdan arayın.", "var(--accent-green)");

      renderGridBoard();

      gSeconds = 0;
      document.getElementById('g-timer').innerText = '0s';
      if (gTimer) clearInterval(gTimer);
      gTimer = setInterval(() => {
        gSeconds++;
        document.getElementById('g-timer').innerText = gSeconds + 's';
      }, 1000);
    }

    function setGridFeedback(msg, color) {
      const el = document.getElementById('g-feedback');
      el.innerText = msg;
      el.style.color = color || 'var(--text-main)';
    }

    function renderGridBoard() {
      const board = document.getElementById('grid-board');
      board.innerHTML = '';

      const corner = document.createElement('div');
      corner.className = 'grid-corner';
      corner.innerText = '⚽';
      board.appendChild(corner);

      for (let c = 0; c < 3; c++) {
        const ch = document.createElement('div');
        ch.className = 'grid-header';
        ch.innerHTML = `<small>${escapeHtml(gCols[c].type)}</small><span>${escapeHtml(gCols[c].label)}</span>`;
        board.appendChild(ch);
      }

      for (let r = 0; r < 3; r++) {
        const rh = document.createElement('div');
        rh.className = 'grid-header';
        rh.innerHTML = `<small>${escapeHtml(gRows[r].type)}</small><span>${escapeHtml(gRows[r].label)}</span>`;
        board.appendChild(rh);

        for (let c = 0; c < 3; c++) {
          const idx = r * 3 + c;
          const cellData = gCells[idx];
          const cell = document.createElement('div');
          cell.id = 'g-cell-' + idx;
          cell.className = 'grid-cell' + (cellData ? ' filled' : '') + (!cellData && gSelectedCell === idx ? ' active-cell' : '');

          if (cellData) {
            cell.innerHTML = `
              <div class="grid-cell-player">${escapeHtml(cellData.isim)}</div>
              <div class="grid-cell-sub">${escapeHtml(cellData.takim)} • #${cellData.formaNo}</div>
            `;
          } else {
            cell.innerHTML = `<span style="font-size:0.72rem; color:var(--text-muted);">+ Seç</span>`;
            cell.onclick = () => {
              playSound('click');
              gSelectedCell = idx;
              renderGridBoard();
              document.getElementById('grid-search').focus();
            };
          }
          board.appendChild(cell);
        }
      }
    }

    const gridSearchInput = document.getElementById('grid-search');
    const gridAutoList = document.getElementById('grid-autocomplete');

    gridSearchInput.addEventListener('input', function() {
      const val = this.value.toLowerCase().trim();
      gridAutoList.innerHTML = '';
      if (val.length < 3) return;

      const usedIds = new Set(gCells.filter(x => x !== null).map(x => x.id));
      const matches = gPool.filter(p => !usedIds.has(p.id) && p.isim.toLowerCase().includes(val));

      matches.forEach(p => {
        const item = document.createElement('div');
        item.innerHTML = `<span><strong>${escapeHtml(p.isim)}</strong></span><span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(p.takim)}</span>`;
        item.onclick = () => {
          submitGridGuess(p);
          gridSearchInput.value = '';
          gridAutoList.innerHTML = '';
        };
        gridAutoList.appendChild(item);
      });
    });

    function submitGridGuess(player) {
      if (gSelectedCell === null || gCells[gSelectedCell] !== null) return;

      const r = Math.floor(gSelectedCell / 3);
      const c = gSelectedCell % 3;

      const rowOk = gRows[r].test(player);
      const colOk = gCols[c].test(player);

      gLives--;
      document.getElementById('g-lives-count').innerText = gLives;

      if (rowOk && colOk) {
        gCells[gSelectedCell] = player;
        const filledCount = gCells.filter(x => x !== null).length;
        document.getElementById('g-filled-count').innerText = filledCount;
        setGridFeedback(`✅ Doğru! ${player.isim} tabloya yerleşti.`, "var(--accent-green)");

        const nextEmpty = gCells.findIndex(x => x === null);
        gSelectedCell = nextEmpty !== -1 ? nextEmpty : null;
        renderGridBoard();

        if (filledCount === 9) {
          playSound('win');
          finishGridGame(true);
          return;
        } else {
          playSound('correct', filledCount);
        }
      } else {
        playSound('wrong');
        const cellEl = document.getElementById('g-cell-' + gSelectedCell);
        if (cellEl) {
          cellEl.classList.add('wrong-flash');
          setTimeout(() => cellEl.classList.remove('wrong-flash'), 450);
        }
        setGridFeedback(`❌ ${player.isim} bu kutunun şartlarını sağlamıyor!`, "var(--accent-red)");
      }

      if (gLives <= 0 && gCells.filter(x => x !== null).length < 9) {
        finishGridGame(false);
      }
    }

    function giveUpGrid() {
      if (confirm("Oyunu sonlandırmak istediğinizden emin misiniz?")) {
        finishGridGame(false, true);
      }
    }

    function finishGridGame(isWin, isGiveUp) {
      if (gTimer) clearInterval(gTimer);
      const filledCount = gCells.filter(x => x !== null).length;

      if (isWin) {
        const mult = calculateTotalMult(gMode === 'star', gSelectedLeagues.length);
        let baseScore = 1000 + (gLives * 400) - (gSeconds * 2);
        if (baseScore < 250) baseScore = 250;
        const totalScore = Math.round(baseScore * mult);

        if (currentUser) {
          showResultModal(true, `9/9 kutuyu ${gSeconds} saniyede tamamladın!<br><strong>Kazanılan Puan: ${totalScore}</strong> (${mult}x Katsayı)<br><br><span id="modal-score-note" style="color:var(--text-muted);">Skor durumu kontrol ediliyor...</span>`, "TABLO TAMAMLANDI!");

          const lCount = gSelectedLeagues ? gSelectedLeagues.length : 1;
          google.script.run.withSuccessHandler(res => {
            if (res && res.success) {
              gLbData.allTime = res.leaderboard.allTime;
              gLbData.thisMonth = res.leaderboard.thisMonth;
              renderGridLb();

              const noteEl = document.getElementById('modal-score-note');
              if (noteEl) {
                if (res.isNewRecord) {
                  noteEl.innerHTML = `<span style="color:var(--accent-green); font-weight:bold;">🎉 Yeni Rekor! Skorunuz Liderlik Tablosuna Kaydedildi.</span>`;
                } else {
                  noteEl.innerHTML = `<span style="color:var(--accent-yellow);">Mevcut rekorunuz (${res.currentHighScore} Puan) daha yüksek olduğu için korundu.</span>`;
                }
              }
            }
          }).saveScoreGrid(currentUser, gSeconds, gLives, lCount, (gMode === 'star'));
        } else {
          const noteText = `<span style="color:var(--accent-yellow); font-size:0.82rem;">⚠️ Misafir modundasınız. Skor kaydı için giriş yapabilirsiniz.</span>`;
          showResultModal(true, `9/9 kutuyu ${gSeconds} saniyede tamamladın!<br><strong>Kazanılan Puan: ${totalScore}</strong> (${mult}x Katsayı)<br><br>${noteText}`, "TABLO TAMAMLANDI!");
        }
      } else {
        playSound('gameover');
        const title = isGiveUp ? "OYUN SONLANDIRILDI" : "HAKKINIZ BİTTİ!";
        showResultModal(false, `Tamamlanan Kutu: <strong>${filledCount}/9</strong><br>Tüm kutuları doldurarak rekor puan kazanabilirsiniz.`, title);
      }
    }

    function switchLbG(tab) {
      gActiveLbTab = tab;
      document.getElementById('tab-g-alltime').className = 'lb-tab' + (tab === 'allTime' ? ' active' : '');
      document.getElementById('tab-g-thismonth').className = 'lb-tab' + (tab === 'thisMonth' ? ' active' : '');
      renderGridLb();
    }

    function renderGridLb() {
      const box = document.getElementById('lb-g-content');
      box.innerHTML = '';
      const items = gLbData[gActiveLbTab] || [];
      if (items.length === 0) return box.innerHTML = '<div style="color:var(--text-muted); padding:15px; text-align:center;">Kayıt Yok.</div>';

      items.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = 'lb-item';
        div.innerHTML = `
          <div>
            <strong style="color:#fff;">${idx + 1}. ${escapeHtml(maskName(item.name))}</strong>
            <span class="league-count-badge">${item.leagueCount}</span>
            <div style="font-size:0.7rem; color:var(--text-muted);">${item.remLives} Kalan Hak • ${item.duration}s</div>
          </div>
          <div style="text-align:right;">
            <div class="score-tag">${item.score} P</div>
          </div>
        `;
        box.appendChild(div);
      });
    }

    // ----------------------------------------------------
    // 2. OYUN: BÜTÇE AVCISI MANTIĞI
    // ----------------------------------------------------
    function fetchBudgetLb() {
      google.script.run.withSuccessHandler(function(data) {
        if (data) {
          bLbData.allTime = data.allTime || [];
          bLbData.thisMonth = data.thisMonth || [];
          renderBudgetLb();
        }
      }).getLeaderboardBudget();
    }

    function initBudgetFilters() {
      if (!allPlayers || allPlayers.length === 0) return;
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      if (bSelectedLeagues.length === 0) bSelectedLeagues = [...uniqueLeagues];
      renderBudgetFilters();
      updateBudgetPool();
    }

    function setModeB(mode) {
      playSound('click');
      bMode = mode;
      document.getElementById('mode-b-normal').className = 'btn-mode' + (mode === 'normal' ? ' active' : '');
      document.getElementById('mode-b-star').className = 'btn-mode' + (mode === 'star' ? ' active' : '');

      if (mode === 'star') {
        const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
        bSelectedLeagues = [...uniqueLeagues];
      }
      renderBudgetFilters();
      updateBudgetPool();
    }

    function renderBudgetFilters() {
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      const chipsBox = document.getElementById('league-chips-b');
      chipsBox.innerHTML = '';

      uniqueLeagues.forEach(l => {
        const chip = document.createElement('div');
        chip.className = 'league-chip' + (bSelectedLeagues.includes(l) ? ' active' : '') + (bMode === 'star' ? ' locked' : '');
        chip.innerText = l;
        chip.onclick = () => {
          if (bMode === 'star') return;
          if (bSelectedLeagues.includes(l)) {
            if (bSelectedLeagues.length === 1) return alert("En az 1 lig kalmalıdır!");
            bSelectedLeagues = bSelectedLeagues.filter(x => x !== l);
            chip.classList.remove('active');
          } else {
            bSelectedLeagues.push(l);
            chip.classList.add('active');
          }
          playSound('click');
          updateBudgetPool();
        };
        chipsBox.appendChild(chip);
      });
    }

    function updateBudgetPool() {
      if (bMode === 'star') {
        bPool = allPlayers.filter(p => p.piyasaDegeriSayisal >= 20000000);
      } else {
        bPool = allPlayers.filter(p => bSelectedLeagues.includes(p.lig) && p.piyasaDegeriSayisal > 0);
      }
      const mult = calculateTotalMult(bMode === 'star', bSelectedLeagues.length);
      document.getElementById('mult-badge-b').innerText = `🏆 Toplam Katsayı: ${mult}x`;
    }

    function returnToBudgetLobby() {
      if (bTimer) clearInterval(bTimer);
      document.getElementById('game-budget').classList.remove('in-gameplay');
      document.getElementById('b-lobby').style.display = 'flex';
      document.getElementById('b-gameplay').style.display = 'none';
    }

    function startBudgetGame() {
      if (bPool.length < 8) return alert("Bu filtrede yeterli oyuncu yok! Lütfen daha fazla lig seçin.");

      playSound('click');
      const shuffled = [...bPool].sort(() => Math.random() - 0.5);
      bCandidates = shuffled.slice(0, 8);
      bSelectedIds = [];
      bIsFinished = false;

      const secretCombo = [...bCandidates].sort(() => Math.random() - 0.5).slice(0, 3);
      bLimit = secretCombo.reduce((acc, p) => acc + p.piyasaDegeriSayisal, 0);

      document.getElementById('result-modal').style.display = 'none';
      document.getElementById('game-budget').classList.add('in-gameplay');
      document.getElementById('b-lobby').style.display = 'none';
      document.getElementById('b-gameplay').style.display = 'flex';

      document.getElementById('b-limit-display').innerText = formatEuroValue(bLimit);
      updateBudgetSelectionUI();
      renderBudgetCards(false);

      bSecondsLeft = 30;
      document.getElementById('b-timer').innerText = bSecondsLeft + 's';
      if (bTimer) clearInterval(bTimer);
      bTimer = setInterval(() => {
        bSecondsLeft--;
        document.getElementById('b-timer').innerText = bSecondsLeft + 's';
        if (bSecondsLeft > 0 && bSecondsLeft <= 5) {
          playSound('tick');
        }
        if (bSecondsLeft <= 0) {
          clearInterval(bTimer);
          onBudgetTimeout();
        }
      }, 1000);
    }

    function renderBudgetCards(revealValues) {
      const grid = document.getElementById('b-cards-grid');
      grid.innerHTML = '';

      bCandidates.forEach(p => {
        const isSelected = bSelectedIds.includes(p.id);
        const card = document.createElement('div');
        card.className = 'b-player-card' + (isSelected ? ' selected' : '');
        card.innerHTML = `
          <div class="b-player-name">${escapeHtml(p.isim)}</div>
          <div class="b-player-meta">${escapeHtml(p.takim)}</div>
          <div class="b-player-meta">${escapeHtml(p.pozisyon)} • ${p.yas} Yaş</div>
          <div class="b-player-val ${revealValues ? 'revealed' : ''}">
            ${revealValues ? escapeHtml(p.piyasaDegeriStr) : '❓ Gizli Değer'}
          </div>
        `;
        card.onclick = () => toggleBudgetPlayer(p.id);
        grid.appendChild(card);
      });
    }

    function toggleBudgetPlayer(playerId) {
      if (bIsFinished) return;
      if (bSelectedIds.includes(playerId)) {
        bSelectedIds = bSelectedIds.filter(id => id !== playerId);
        playSound('click');
      } else {
        if (bSelectedIds.length >= 3) return;
        bSelectedIds.push(playerId);
        playSound('click');
      }
      updateBudgetSelectionUI();
      renderBudgetCards(false);
    }

    function updateBudgetSelectionUI() {
      const count = bSelectedIds.length;
      document.getElementById('b-selected-count').innerText = count;
      const btn = document.getElementById('btn-confirm-budget');
      btn.disabled = (count !== 3);
      btn.innerText = `✅ Kadroyu Onayla (${count}/3)`;
    }

    function onBudgetTimeout() {
      if (bIsFinished) return;
      bIsFinished = true;
      playSound('gameover');
      renderBudgetCards(true);
      showResultModal(false, `⏳ 30 saniyelik süreniz doldu!<br>Hedef Limit: <strong>${formatEuroValue(bLimit)}</strong>`, "SÜRE DOLDU!");
    }

    function confirmBudgetSquad() {
      if (bIsFinished || bSelectedIds.length !== 3) return;
      bIsFinished = true;
      if (bTimer) clearInterval(bTimer);

      renderBudgetCards(true);

      const chosenPlayers = bCandidates.filter(p => bSelectedIds.includes(p.id));
      const totalSpent = chosenPlayers.reduce((sum, p) => sum + p.piyasaDegeriSayisal, 0);
      const duration = 30 - bSecondsLeft;

      const squadSummary = chosenPlayers
        .map(p => `${escapeHtml(p.isim)} (${escapeHtml(p.piyasaDegeriStr)})`)
        .join('<br>');

      if (totalSpent > bLimit) {
        playSound('wrong');
        const overAmount = totalSpent - bLimit;
        showResultModal(
          false,
          `Bütçe limitini <strong>${formatEuroValue(overAmount)}</strong> aştınız!<br><br>Limit: <strong>${formatEuroValue(bLimit)}</strong><br>Kadro Değeri: <strong style="color:var(--accent-red);">${formatEuroValue(totalSpent)}</strong><br><br><small>${squadSummary}</small>`,
          "BÜTÇE AŞILDI!"
        );
        return;
      }

      playSound('win');
      const accuracyPct = (totalSpent / bLimit) * 100;
      const mult = calculateTotalMult(bMode === 'star', bSelectedLeagues.length);
      const baseScore = Math.round((accuracyPct * 15) + (bSecondsLeft * 20));
      const totalScore = Math.round(baseScore * mult);

      const baseDesc = `Hedef Limit: <strong>${formatEuroValue(bLimit)}</strong><br>Kurulan Kadro: <strong style="color:var(--accent-green);">${formatEuroValue(totalSpent)}</strong> (%${accuracyPct.toFixed(1)} İsabet)<br><strong>Kazanılan Puan: ${totalScore}</strong> (${mult}x Katsayı)<br><br><small>${squadSummary}</small>`;

      if (currentUser) {
        showResultModal(true, `${baseDesc}<br><br><span id="modal-score-note" style="color:var(--text-muted);">Skor durumu kontrol ediliyor...</span>`, "BÜTÇE BAŞARILI!");

        const lCount = bSelectedLeagues ? bSelectedLeagues.length : 1;
        google.script.run.withSuccessHandler(res => {
          if (res && res.success) {
            bLbData.allTime = res.leaderboard.allTime;
            bLbData.thisMonth = res.leaderboard.thisMonth;
            renderBudgetLb();

            const noteEl = document.getElementById('modal-score-note');
            if (noteEl) {
              if (res.isNewRecord) {
                noteEl.innerHTML = `<span style="color:var(--accent-green); font-weight:bold;">🎉 Yeni Rekor! Skorunuz Liderlik Tablosuna Kaydedildi.</span>`;
              } else {
                noteEl.innerHTML = `<span style="color:var(--accent-yellow);">Mevcut rekorunuz (${res.currentHighScore} Puan) daha yüksek olduğu için korundu.</span>`;
              }
            }
          }
        }).saveScoreBudget(currentUser, accuracyPct, duration, bSecondsLeft, lCount, (bMode === 'star'));
      } else {
        const noteText = `<span style="color:var(--accent-yellow); font-size:0.82rem;">⚠️ Misafir modundasınız. Skor kaydı için giriş yapabilirsiniz.</span>`;
        showResultModal(true, `${baseDesc}<br><br>${noteText}`, "BÜTÇE BAŞARILI!");
      }
    }

    function switchLbB(tab) {
      bActiveLbTab = tab;
      document.getElementById('tab-b-alltime').className = 'lb-tab' + (tab === 'allTime' ? ' active' : '');
      document.getElementById('tab-b-thismonth').className = 'lb-tab' + (tab === 'thisMonth' ? ' active' : '');
      renderBudgetLb();
    }

    function renderBudgetLb() {
      const box = document.getElementById('lb-b-content');
      box.innerHTML = '';
      const items = bLbData[bActiveLbTab] || [];
      if (items.length === 0) return box.innerHTML = '<div style="color:var(--text-muted); padding:15px; text-align:center;">Kayıt Yok.</div>';

      items.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = 'lb-item';
        div.innerHTML = `
          <div>
            <strong style="color:#fff;">${idx + 1}. ${escapeHtml(maskName(item.name))}</strong>
            <span class="league-count-badge">${item.leagueCount}</span>
            <div style="font-size:0.7rem; color:var(--text-muted);">%${item.accuracy} İsabet • ${item.duration}s</div>
          </div>
          <div style="text-align:right;">
            <div class="score-tag">${item.score} P</div>
          </div>
        `;
        box.appendChild(div);
      });
    }

    // ----------------------------------------------------
    // 3. OYUN: BAĞLANTI ZİNCİRİ MANTIĞI
    // ----------------------------------------------------
    function fetchChainLb() {
      google.script.run.withSuccessHandler(function(data) {
        if (data) {
          cLbData.allTime = data.allTime || [];
          cLbData.thisMonth = data.thisMonth || [];
          renderChainLb();
        }
      }).getLeaderboardChain();
    }

    function initChainFilters() {
      if (!allPlayers || allPlayers.length === 0) return;
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      if (cSelectedLeagues.length === 0) cSelectedLeagues = [...uniqueLeagues];
      renderChainFilters();
      updateChainPool();
    }

    function setModeC(mode) {
      playSound('click');
      cMode = mode;
      document.getElementById('mode-c-normal').className = 'btn-mode' + (mode === 'normal' ? ' active' : '');
      document.getElementById('mode-c-star').className = 'btn-mode' + (mode === 'star' ? ' active' : '');

      if (mode === 'star') {
        const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
        cSelectedLeagues = [...uniqueLeagues];
      }
      renderChainFilters();
      updateChainPool();
    }

    function renderChainFilters() {
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      const chipsBox = document.getElementById('league-chips-c');
      chipsBox.innerHTML = '';

      uniqueLeagues.forEach(l => {
        const chip = document.createElement('div');
        chip.className = 'league-chip' + (cSelectedLeagues.includes(l) ? ' active' : '') + (cMode === 'star' ? ' locked' : '');
        chip.innerText = l;
        chip.onclick = () => {
          if (cMode === 'star') return;
          if (cSelectedLeagues.includes(l)) {
            if (cSelectedLeagues.length === 1) return alert("En az 1 lig kalmalıdır!");
            cSelectedLeagues = cSelectedLeagues.filter(x => x !== l);
            chip.classList.remove('active');
          } else {
            cSelectedLeagues.push(l);
            chip.classList.add('active');
          }
          playSound('click');
          updateChainPool();
        };
        chipsBox.appendChild(chip);
      });
    }

    function updateChainPool() {
      if (cMode === 'star') {
        cPool = allPlayers.filter(p => p.piyasaDegeriSayisal >= 20000000);
      } else {
        cPool = allPlayers.filter(p => cSelectedLeagues.includes(p.lig));
      }
      const mult = calculateTotalMult(cMode === 'star', cSelectedLeagues.length);
      document.getElementById('mult-badge-c').innerText = `🏆 Toplam Katsayı: ${mult}x`;
    }

    function returnToChainLobby() {
      if (cTimer) clearInterval(cTimer);
      document.getElementById('game-chain').classList.remove('in-gameplay');
      document.getElementById('c-lobby').style.display = 'flex';
      document.getElementById('c-gameplay').style.display = 'none';
    }

    function getChainConnections(playerA, playerB) {
      const matches = [];
      if (playerA.takim && playerA.takim === playerB.takim) {
        matches.push(`Aynı Kulüp (${playerB.takim})`);
      }
      if (playerA.pozisyon && playerA.pozisyon === playerB.pozisyon) {
        matches.push(`Aynı Mevki (${playerB.pozisyon})`);
      }
      if (playerA.formaNo > 0 && playerA.formaNo === playerB.formaNo) {
        matches.push(`Aynı Forma (#${playerB.formaNo})`);
      }
      if (playerA.yas > 0 && playerA.yas === playerB.yas) {
        matches.push(`Aynı Yaş (${playerB.yas})`);
      }
      return matches;
    }

    function pickConnectedStarter(pool, usedSet) {
      const unused = pool.filter(p => !usedSet.has(p.id));
      const shuffled = [...unused].sort(() => Math.random() - 0.5);
      for (let i = 0; i < shuffled.length; i++) {
        const candidate = shuffled[i];
        const hasPartner = unused.some(other => other.id !== candidate.id && getChainConnections(candidate, other).length > 0);
        if (hasPartner) return candidate;
      }
      return shuffled.length > 0 ? shuffled[0] : null;
    }

    function startChainGame() {
      if (cPool.length < 4) return alert("Bu filtrede zincir kurmak için yeterli oyuncu yok! Lütfen daha fazla lig seçin.");

      playSound('click');
      cUsedIds = new Set();
      cChainCount = 0;
      cIsFinished = false;

      cCurrentPlayer = pickConnectedStarter(cPool, cUsedIds);
      if (!cCurrentPlayer) return alert("Başlangıç futbolcusu seçilemedi.");
      cUsedIds.add(cCurrentPlayer.id);

      document.getElementById('result-modal').style.display = 'none';
      document.getElementById('game-chain').classList.add('in-gameplay');
      document.getElementById('c-lobby').style.display = 'none';
      document.getElementById('c-gameplay').style.display = 'flex';

      document.getElementById('c-chain-count').innerText = '0';
      document.getElementById('chain-search').value = '';
      document.getElementById('chain-autocomplete').innerHTML = '';
      document.getElementById('c-history-list').innerHTML = '';
      setChainFeedback("Aynı kulüp, mevki, forma no veya yaştan yeni bir futbolcu yaz!", "var(--accent-green)");

      renderCurrentChainCard();
      startChainTurnTimer();
    }

    function setChainFeedback(msg, color) {
      const el = document.getElementById('c-feedback');
      el.innerText = msg;
      el.style.color = color || 'var(--text-main)';
    }

    function renderCurrentChainCard() {
      if (!cCurrentPlayer) return;
      document.getElementById('c-player-name').innerText = cCurrentPlayer.isim;
      document.getElementById('c-player-team').innerText = `${cCurrentPlayer.takim} (${cCurrentPlayer.lig})`;
      document.getElementById('c-player-pos').innerText = cCurrentPlayer.pozisyon || '-';
      document.getElementById('c-player-num').innerText = cCurrentPlayer.formaNo > 0 ? '#' + cCurrentPlayer.formaNo : '-';
      document.getElementById('c-player-age').innerText = cCurrentPlayer.yas > 0 ? cCurrentPlayer.yas + ' Yaş' : '-';
    }

    function startChainTurnTimer() {
      if (cTimer) clearInterval(cTimer);
      cSecondsLeft = 15;
      document.getElementById('c-timer').innerText = cSecondsLeft + 's';

      cTimer = setInterval(() => {
        cSecondsLeft--;
        document.getElementById('c-timer').innerText = cSecondsLeft + 's';
        if (cSecondsLeft > 0 && cSecondsLeft <= 4) {
          playSound('tick');
        }
        if (cSecondsLeft <= 0) {
          clearInterval(cTimer);
          finishChainGame(`⏳ 15 saniyelik süreniz doldu! (${cCurrentPlayer.isim} için bağlantı kurulamadı)`, "SÜRE DOLDU!", true);
        }
      }, 1000);
    }

    const chainSearchInput = document.getElementById('chain-search');
    const chainAutoList = document.getElementById('chain-autocomplete');

    chainSearchInput.addEventListener('input', function() {
      const val = this.value.toLowerCase().trim();
      chainAutoList.innerHTML = '';
      if (val.length < 3) return;

      const matches = cPool.filter(p => !cUsedIds.has(p.id) && p.isim.toLowerCase().includes(val));

      matches.forEach(p => {
        const item = document.createElement('div');
        item.innerHTML = `<span><strong>${escapeHtml(p.isim)}</strong></span>`;
        item.onclick = () => {
          submitChainGuess(p);
          chainSearchInput.value = '';
          chainAutoList.innerHTML = '';
        };
        chainAutoList.appendChild(item);
      });
    });

    function submitChainGuess(guessedPlayer) {
      if (cIsFinished || !cCurrentPlayer) return;

      const connections = getChainConnections(cCurrentPlayer, guessedPlayer);

      if (connections.length === 0) {
        if (cTimer) clearInterval(cTimer);
        finishChainGame(
          `❌ <strong>${escapeHtml(guessedPlayer.isim)}</strong> ile <strong>${escapeHtml(cCurrentPlayer.isim)}</strong> arasında ortak özellik yok!<br><small>(${escapeHtml(guessedPlayer.takim)} • ${escapeHtml(guessedPlayer.pozisyon)} • #${guessedPlayer.formaNo} • ${guessedPlayer.yas} Yaş)</small>`,
          "ZİNCİR KOPTU!",
          true
        );
        return;
      }

      const prevPlayer = cCurrentPlayer;
      cChainCount++;
      cUsedIds.add(guessedPlayer.id);
      cCurrentPlayer = guessedPlayer;
      document.getElementById('c-chain-count').innerText = cChainCount;
      playSound('correct', cChainCount);

      const histList = document.getElementById('c-history-list');
      const stepDiv = document.createElement('div');
      stepDiv.className = 'chain-step-item';
      stepDiv.innerHTML = `
        <span><strong>#${cChainCount}</strong> ${escapeHtml(prevPlayer.isim)} ➔ <strong>${escapeHtml(guessedPlayer.isim)}</strong></span>
        <span class="chain-match-pill">${escapeHtml(connections.join(' + '))}</span>
      `;
      histList.insertBefore(stepDiv, histList.firstChild);

      const hasNextPartner = cPool.some(other => !cUsedIds.has(other.id) && getChainConnections(cCurrentPlayer, other).length > 0);
      if (!hasNextPartner) {
        const freshStarter = pickConnectedStarter(cPool, cUsedIds);
        if (!freshStarter) {
          if (cTimer) clearInterval(cTimer);
          playSound('win');
          finishChainGame(`🏆 İnanılmaz! Seçili havuzdaki tüm olası bağlantıları tükettiniz!`, "HAVUZ TAMAMLANDI!", false);
          return;
        }
        cCurrentPlayer = freshStarter;
        cUsedIds.add(cCurrentPlayer.id);
        setChainFeedback(`⚡ Önceki oyuncunun tüm bağlantıları tükendi! Yeni halka: ${cCurrentPlayer.isim}`, "var(--accent-yellow)");
      } else {
        setChainFeedback(`✅ Bağlandı! (${connections.join(', ')})`, "var(--accent-green)");
      }

      renderCurrentChainCard();
      startChainTurnTimer();
    }

    function giveUpChain() {
      if (confirm("Zinciri sonlandırıp mevcut skorunuzu kaydetmek istiyor musunuz?")) {
        if (cTimer) clearInterval(cTimer);
        finishChainGame(`Oyunu kendi isteğinizle sonlandırdınız.`, "ZİNCİR TAMAMLANDI!", false);
      }
    }

    function finishChainGame(reasonHtml, titleText, isFailure) {
      if (cIsFinished) return;
      cIsFinished = true;
      if (cTimer) clearInterval(cTimer);

      if (isFailure) {
        playSound('wrong');
      } else if (cChainCount > 0) {
        playSound('win');
      }

      const mult = calculateTotalMult(cMode === 'star', cSelectedLeagues.length);
      const totalScore = Math.round(cChainCount * 120 * mult);
      const baseDesc = `${reasonHtml}<br><br><strong>Toplam Zincir: ${cChainCount} Halka</strong><br><strong>Kazanılan Puan: ${totalScore}</strong> (${mult}x Katsayı)`;

      if (currentUser && cChainCount > 0) {
        showResultModal(true, `${baseDesc}<br><br><span id="modal-score-note" style="color:var(--text-muted);">Skor durumu kontrol ediliyor...</span>`, titleText);

        const lCount = cSelectedLeagues ? cSelectedLeagues.length : 1;
        google.script.run.withSuccessHandler(res => {
          if (res && res.success) {
            cLbData.allTime = res.leaderboard.allTime;
            cLbData.thisMonth = res.leaderboard.thisMonth;
            renderChainLb();

            const noteEl = document.getElementById('modal-score-note');
            if (noteEl) {
              if (res.isNewRecord) {
                noteEl.innerHTML = `<span style="color:var(--accent-green); font-weight:bold;">🎉 Yeni Rekor! Skorunuz Liderlik Tablosuna Kaydedildi.</span>`;
              } else {
                noteEl.innerHTML = `<span style="color:var(--accent-yellow);">Mevcut rekorunuz (${res.currentHighScore} Puan) daha yüksek olduğu için korundu.</span>`;
              }
            }
          }
        }).saveScoreChain(currentUser, cChainCount, lCount, (cMode === 'star'));
      } else {
        let noteText = "";
        if (!currentUser && cChainCount > 0) {
          noteText = `<br><br><span style="color:var(--accent-yellow); font-size:0.82rem;">⚠️ Misafir modundasınız. Skor kaydı için giriş yapabilirsiniz.</span>`;
        }
        showResultModal(cChainCount > 0, `${baseDesc}${noteText}`, titleText);
      }
    }

    function switchLbC(tab) {
      cActiveLbTab = tab;
      document.getElementById('tab-c-alltime').className = 'lb-tab' + (tab === 'allTime' ? ' active' : '');
      document.getElementById('tab-c-thismonth').className = 'lb-tab' + (tab === 'thisMonth' ? ' active' : '');
      renderChainLb();
    }

    function renderChainLb() {
      const box = document.getElementById('lb-c-content');
      box.innerHTML = '';
      const items = cLbData[cActiveLbTab] || [];
      if (items.length === 0) return box.innerHTML = '<div style="color:var(--text-muted); padding:15px; text-align:center;">Kayıt Yok.</div>';

      items.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = 'lb-item';
        div.innerHTML = `
          <div>
            <strong style="color:#fff;">${idx + 1}. ${escapeHtml(maskName(item.name))}</strong>
            <span class="league-count-badge">${item.leagueCount}</span>
            <div style="font-size:0.7rem; color:var(--text-muted);">${item.chain} Halka</div>
          </div>
          <div style="text-align:right;">
            <div class="score-tag">${item.score} P</div>
          </div>
        `;
        box.appendChild(div);
      });
    }

    // ----------------------------------------------------
    // 4. OYUN: HIZLI KİMLİK AVI (QUIZ) MANTIĞI (COMBO + SES)
    // ----------------------------------------------------
    function fetchQuizLb() {
      google.script.run.withSuccessHandler(function(data) {
        if (data) {
          qLbData.allTime = data.allTime || [];
          qLbData.thisMonth = data.thisMonth || [];
          renderQuizLb();
        }
      }).getLeaderboardQuiz();
    }

    function initQuizFilters() {
      if (!allPlayers || allPlayers.length === 0) return;
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      if (qSelectedLeagues.length === 0) qSelectedLeagues = [...uniqueLeagues];
      renderQuizFilters();
      updateQuizPool();
    }

    function setModeQ(mode) {
      playSound('click');
      qMode = mode;
      document.getElementById('mode-q-normal').className = 'btn-mode' + (mode === 'normal' ? ' active' : '');
      document.getElementById('mode-q-star').className = 'btn-mode' + (mode === 'star' ? ' active' : '');

      if (mode === 'star') {
        const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
        qSelectedLeagues = [...uniqueLeagues];
      }
      renderQuizFilters();
      updateQuizPool();
    }

    function renderQuizFilters() {
      const uniqueLeagues = [...new Set(allPlayers.map(p => p.lig))].filter(l => l);
      const chipsBox = document.getElementById('league-chips-q');
      chipsBox.innerHTML = '';

      uniqueLeagues.forEach(l => {
        const chip = document.createElement('div');
        chip.className = 'league-chip' + (qSelectedLeagues.includes(l) ? ' active' : '') + (qMode === 'star' ? ' locked' : '');
        chip.innerText = l;
        chip.onclick = () => {
          if (qMode === 'star') return;
          if (qSelectedLeagues.includes(l)) {
            if (qSelectedLeagues.length === 1) return alert("En az 1 lig kalmalıdır!");
            qSelectedLeagues = qSelectedLeagues.filter(x => x !== l);
            chip.classList.remove('active');
          } else {
            qSelectedLeagues.push(l);
            chip.classList.add('active');
          }
          playSound('click');
          updateQuizPool();
        };
        chipsBox.appendChild(chip);
      });
    }

    function updateQuizPool() {
      if (qMode === 'star') {
        qPool = allPlayers.filter(p => p.piyasaDegeriSayisal >= 20000000);
      } else {
        qPool = allPlayers.filter(p => qSelectedLeagues.includes(p.lig));
      }
      const mult = calculateTotalMult(qMode === 'star', qSelectedLeagues.length);
      document.getElementById('mult-badge-q').innerText = `🏆 Toplam Katsayı: ${mult}x`;
    }

    function returnToQuizLobby() {
      if (qTimer) clearInterval(qTimer);
      document.getElementById('game-quiz').classList.remove('in-gameplay');
      document.getElementById('q-lobby').style.display = 'flex';
      document.getElementById('q-gameplay').style.display = 'none';
    }

    function getQuizComboMultiplier(streak) {
      if (streak >= 5) return 2.0;
      if (streak === 4) return 1.7;
      if (streak === 3) return 1.4;
      if (streak === 2) return 1.2;
      return 1.0;
    }

    function startQuizGame() {
      if (qPool.length < 6) return alert("Bu filtrede quiz başlatmak için yeterli oyuncu yok! Lütfen daha fazla lig seçin.");

      playSound('click');
      qLives = 3;
      qCorrectCount = 0;
      qStreak = 0;
      qMaxStreak = 0;
      qRawScore = 0;
      qAskedPlayerIds = new Set();
      qIsLocked = false;

      document.getElementById('result-modal').style.display = 'none';
      document.getElementById('game-quiz').classList.add('in-gameplay');
      document.getElementById('q-lobby').style.display = 'none';
      document.getElementById('q-gameplay').style.display = 'flex';

      updateQuizStatusBar();
      nextQuizQuestion();
    }

    function updateQuizStatusBar() {
      const comboMult = getQuizComboMultiplier(qStreak);
      document.getElementById('q-lives-count').innerText = qLives;
      document.getElementById('q-correct-count').innerText = qCorrectCount;
      document.getElementById('q-raw-score').innerText = qRawScore;
      document.getElementById('q-streak-display').innerText = `${qStreak} 🔥 (${comboMult.toFixed(1)}x)`;

      const comboBadge = document.getElementById('q-combo-badge');
      if (comboBadge) {
        comboBadge.innerText = qStreak >= 2 ? `🔥 ${qStreak} Seri • ${comboMult.toFixed(1)}x Combo` : `Combo: 1.0x`;
        comboBadge.className = 'quiz-combo-badge' + (qStreak >= 2 ? ' hot' : '');
      }
    }

    function buildQuizQuestion(pool) {
      const shuffle = arr => [...arr].sort(() => Math.random() - 0.5);

      let availableTargets = pool.filter(p => !qAskedPlayerIds.has(p.id));
      if (availableTargets.length === 0) {
        qAskedPlayerIds.clear();
        availableTargets = pool;
      }
      const target = availableTargets[Math.floor(Math.random() * availableTargets.length)];
      qAskedPlayerIds.add(target.id);

      const types = ['identity'];
      const distinctTeams = [...new Set(pool.map(p => p.takim).filter(Boolean))];
      const distinctNums = [...new Set(pool.map(p => p.formaNo).filter(n => n > 0))];
      const distinctAges = [...new Set(pool.map(p => p.yas).filter(a => a > 0))];
      const distinctValues = [...new Set(pool.filter(p => p.piyasaDegeriSayisal > 0).map(p => p.piyasaDegeriStr))];

      if (distinctTeams.length >= 4 && target.takim) types.push('club');
      if (distinctNums.length >= 4 && target.formaNo > 0) types.push('number');
      if (distinctAges.length >= 4 && target.yas > 0) types.push('age');
      if (distinctValues.length >= 4 && target.piyasaDegeriSayisal > 0) types.push('value');

      const chosenType = types[Math.floor(Math.random() * types.length)];

      // 1. KULÜP SORGUSU
      if (chosenType === 'club') {
        const sameLeagueTeams = [...new Set(
          pool.filter(p => p.lig === target.lig && p.takim && p.takim !== target.takim).map(p => p.takim)
        )];
        const otherTeams = distinctTeams.filter(t => t !== target.takim && !sameLeagueTeams.includes(t));
        const distractors = [
          ...shuffle(sameLeagueTeams),
          ...shuffle(otherTeams)
        ].slice(0, 3);

        const options = shuffle([target.takim, ...distractors]);
        return {
          badge: 'KULÜP SORGUSU',
          prompt: `${target.isim} hangi kulüpte forma giymektedir?`,
          clues: [
            `Mevki: ${target.pozisyon}`,
            `Forma: #${target.formaNo}`,
            `Yaş: ${target.yas}`
          ],
          options: options,
          correctAnswer: target.takim
        };
      }

      // 2. FORMA NUMARASI
      if (chosenType === 'number') {
        const sameTeamNums = [...new Set(
          pool.filter(p => p.takim === target.takim && p.formaNo > 0 && p.formaNo !== target.formaNo).map(p => p.formaNo)
        )];
        const closeNums = distinctNums
          .filter(n => n !== target.formaNo && !sameTeamNums.includes(n))
          .sort((a, b) => Math.abs(a - target.formaNo) - Math.abs(b - target.formaNo));

        const distractors = [
          ...shuffle(sameTeamNums),
          ...shuffle(closeNums.slice(0, 12)),
          ...shuffle(closeNums)
        ];
        const uniqueNumDistractors = [...new Set(distractors)].slice(0, 3).map(n => `#${n}`);
        const correctStr = `#${target.formaNo}`;
        const options = shuffle([correctStr, ...uniqueNumDistractors]);

        return {
          badge: 'FORMA NUMARASI',
          prompt: `${target.isim} hangi forma numarasını giymektedir?`,
          clues: [
            `Kulüp: ${target.takim}`,
            `Mevki: ${target.pozisyon}`,
            `Yaş: ${target.yas}`
          ],
          options: options,
          correctAnswer: correctStr
        };
      }

      // 3. YAŞ TAHMİNİ
      if (chosenType === 'age') {
        const nearbyAges = distinctAges
          .filter(a => a !== target.yas)
          .sort((a, b) => Math.abs(a - target.yas) - Math.abs(b - target.yas));

        const distractors = shuffle(nearbyAges.slice(0, 5)).slice(0, 3).map(a => `${a} Yaş`);
        const correctStr = `${target.yas} Yaş`;
        const options = shuffle([correctStr, ...distractors]);

        return {
          badge: 'YAŞ TAHMİNİ',
          prompt: `${target.isim} kaç yaşındadır?`,
          clues: [
            `Kulüp: ${target.takim}`,
            `Mevki: ${target.pozisyon}`,
            `Forma: #${target.formaNo}`
          ],
          options: options,
          correctAnswer: correctStr
        };
      }

      // 4. PİYASA DEĞERİ
      if (chosenType === 'value') {
        const valueMap = new Map();
        pool.forEach(p => {
          if (p.piyasaDegeriSayisal > 0 && p.piyasaDegeriStr !== target.piyasaDegeriStr) {
            valueMap.set(p.piyasaDegeriStr, p.piyasaDegeriSayisal);
          }
        });
        const sortedVals = [...valueMap.entries()]
          .sort((a, b) => Math.abs(a[1] - target.piyasaDegeriSayisal) - Math.abs(b[1] - target.piyasaDegeriSayisal))
          .map(entry => entry[0]);

        const distractors = shuffle(sortedVals.slice(0, 6)).slice(0, 3);
        const options = shuffle([target.piyasaDegeriStr, ...distractors]);

        return {
          badge: 'PİYASA DEĞERİ',
          prompt: `${target.isim} güncel piyasa değeri nedir?`,
          clues: [
            `Kulüp: ${target.takim}`,
            `Mevki: ${target.pozisyon}`,
            `Yaş: ${target.yas}`
          ],
          options: options,
          correctAnswer: target.piyasaDegeriStr
        };
      }

      // 5. KİMLİK AVI
      const isValidDistractor = p =>
        p.id !== target.id &&
        !(p.takim === target.takim && p.pozisyon === target.pozisyon && p.formaNo === target.formaNo);

      const sameClubSamePos = shuffle(pool.filter(p => isValidDistractor(p) && p.takim === target.takim && p.pozisyon === target.pozisyon));
      const sameClubDiffPos = shuffle(pool.filter(p => isValidDistractor(p) && p.takim === target.takim && p.pozisyon !== target.pozisyon));
      const sameLeagueSamePos = shuffle(pool.filter(p => isValidDistractor(p) && p.takim !== target.takim && p.lig === target.lig && p.pozisyon === target.pozisyon));
      const restPool = shuffle(pool.filter(p => isValidDistractor(p)));

      const combined = [...sameClubSamePos, ...sameClubDiffPos, ...sameLeagueSamePos, ...restPool];
      const uniqueDistractors = [];
      const seenIds = new Set([target.id]);

      for (let i = 0; i < combined.length && uniqueDistractors.length < 3; i++) {
        if (!seenIds.has(combined[i].id)) {
          seenIds.add(combined[i].id);
          uniqueDistractors.push(combined[i]);
        }
      }

      const options = shuffle([target, ...uniqueDistractors]).map(p => p.isim);
      return {
        badge: 'KİMLİK AVI',
        prompt: 'Bu özelliklere sahip futbolcu kimdir?',
        clues: [
          `Kulüp: ${target.takim}`,
          `Mevki: ${target.pozisyon}`,
          `Forma: #${target.formaNo}`,
          `Yaş: ${target.yas}`
        ],
        options: options,
        correctAnswer: target.isim
      };
    }

    function nextQuizQuestion() {
      qIsLocked = false;
      qCurrentQuestion = buildQuizQuestion(qPool);

      document.getElementById('q-type-badge').innerText = qCurrentQuestion.badge;
      document.getElementById('q-prompt-text').innerText = qCurrentQuestion.prompt;

      const cluesRow = document.getElementById('q-clues-row');
      cluesRow.innerHTML = '';
      qCurrentQuestion.clues.forEach(c => {
        const span = document.createElement('span');
        span.className = 'quiz-clue-chip';
        span.innerText = c;
        cluesRow.appendChild(span);
      });

      const optsGrid = document.getElementById('q-options-grid');
      optsGrid.innerHTML = '';
      qCurrentQuestion.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'quiz-option-btn';
        btn.innerText = opt;
        btn.onclick = () => submitQuizAnswer(opt, btn);
        optsGrid.appendChild(btn);
      });

      updateQuizStatusBar();
      startQuizTimer();
    }

    function startQuizTimer() {
      if (qTimer) clearInterval(qTimer);
      qSecondsLeft = 10;
      document.getElementById('q-timer').innerText = qSecondsLeft + 's';

      qTimer = setInterval(() => {
        qSecondsLeft--;
        document.getElementById('q-timer').innerText = qSecondsLeft + 's';
        if (qSecondsLeft > 0 && qSecondsLeft <= 3) {
          playSound('tick');
        }
        if (qSecondsLeft <= 0) {
          clearInterval(qTimer);
          handleQuizTimeout();
        }
      }, 1000);
    }

    function highlightQuizAnswers(selectedBtn, isCorrect) {
      const buttons = document.querySelectorAll('#q-options-grid .quiz-option-btn');
      buttons.forEach(b => {
        b.disabled = true;
        if (b.innerText === qCurrentQuestion.correctAnswer) {
          b.classList.add('opt-correct');
        }
      });
      if (!isCorrect && selectedBtn) {
        selectedBtn.classList.add('opt-wrong');
      }
    }

    function handleQuizTimeout() {
      if (qIsLocked) return;
      qIsLocked = true;
      playSound('wrong');
      highlightQuizAnswers(null, false);

      qStreak = 0;
      qLives--;
      updateQuizStatusBar();

      setTimeout(() => {
        if (qLives <= 0) {
          finishQuizGame("⏳ Süre doldu ve tüm canlarınız tükendi!");
        } else {
          nextQuizQuestion();
        }
      }, 1150);
    }

    function submitQuizAnswer(selectedOption, btnEl) {
      if (qIsLocked) return;
      qIsLocked = true;
      if (qTimer) clearInterval(qTimer);

      const isCorrect = (selectedOption === qCurrentQuestion.correctAnswer);
      highlightQuizAnswers(btnEl, isCorrect);

      if (isCorrect) {
        qCorrectCount++;
        qStreak++;
        if (qStreak > qMaxStreak) qMaxStreak = qStreak;

        const comboMult = getQuizComboMultiplier(qStreak);
        const baseQuestionPoints = 100 + (qSecondsLeft * 10);
        const earned = Math.round(baseQuestionPoints * comboMult);
        qRawScore += earned;

        playSound('correct', qStreak);
        updateQuizStatusBar();

        setTimeout(() => {
          nextQuizQuestion();
        }, 850);
      } else {
        playSound('wrong');
        qStreak = 0;
        qLives--;
        updateQuizStatusBar();

        setTimeout(() => {
          if (qLives <= 0) {
            finishQuizGame(`❌ Yanlış cevap! Doğru yanıt: <strong>${escapeHtml(qCurrentQuestion.correctAnswer)}</strong>`);
          } else {
            nextQuizQuestion();
          }
        }, 1150);
      }
    }

    function finishQuizGame(reasonHtml) {
      if (qTimer) clearInterval(qTimer);
      playSound('gameover');

      const mult = calculateTotalMult(qMode === 'star', qSelectedLeagues.length);
      const totalScore = Math.round(qRawScore * mult);
      const baseDesc = `${reasonHtml}<br><br><strong>Doğru Sayısı: ${qCorrectCount}</strong> • <strong>En Yüksek Seri: ${qMaxStreak} 🔥</strong><br><strong>Kazanılan Puan: ${totalScore}</strong> (${mult}x Katsayı)`;

      if (currentUser && totalScore > 0) {
        showResultModal(true, `${baseDesc}<br><br><span id="modal-score-note" style="color:var(--text-muted);">Skor durumu kontrol ediliyor...</span>`, "MARATON BİTTİ!");

        const lCount = qSelectedLeagues ? qSelectedLeagues.length : 1;
        google.script.run.withSuccessHandler(res => {
          if (res && res.success) {
            qLbData.allTime = res.leaderboard.allTime;
            qLbData.thisMonth = res.leaderboard.thisMonth;
            renderQuizLb();

            const noteEl = document.getElementById('modal-score-note');
            if (noteEl) {
              if (res.isNewRecord) {
                noteEl.innerHTML = `<span style="color:var(--accent-green); font-weight:bold;">🎉 Yeni Rekor! Skorunuz Liderlik Tablosuna Kaydedildi.</span>`;
              } else {
                noteEl.innerHTML = `<span style="color:var(--accent-yellow);">Mevcut rekorunuz (${res.currentHighScore} Puan) daha yüksek olduğu için korundu.</span>`;
              }
            }
          }
        }).saveScoreQuiz(currentUser, qCorrectCount, qRawScore, lCount, (qMode === 'star'));
      } else {
        let noteText = "";
        if (!currentUser && totalScore > 0) {
          noteText = `<br><br><span style="color:var(--accent-yellow); font-size:0.82rem;">⚠️ Misafir modundasınız. Skor kaydı için giriş yapabilirsiniz.</span>`;
        }
        showResultModal(totalScore > 0, `${baseDesc}${noteText}`, "MARATON BİTTİ!");
      }
    }

    function switchLbQ(tab) {
      qActiveLbTab = tab;
      document.getElementById('tab-q-alltime').className = 'lb-tab' + (tab === 'allTime' ? ' active' : '');
      document.getElementById('tab-q-thismonth').className = 'lb-tab' + (tab === 'thisMonth' ? ' active' : '');
      renderQuizLb();
    }

    function renderQuizLb() {
      const box = document.getElementById('lb-q-content');
      box.innerHTML = '';
      const items = qLbData[qActiveLbTab] || [];
      if (items.length === 0) return box.innerHTML = '<div style="color:var(--text-muted); padding:15px; text-align:center;">Kayıt Yok.</div>';

      items.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = 'lb-item';
        div.innerHTML = `
          <div>
            <strong style="color:#fff;">${idx + 1}. ${escapeHtml(maskName(item.name))}</strong>
            <span class="league-count-badge">${item.leagueCount}</span>
            <div style="font-size:0.7rem; color:var(--text-muted);">${item.correctCount} Doğru Cevap</div>
          </div>
          <div style="text-align:right;">
            <div class="score-tag">${item.score} P</div>
          </div>
        `;
        box.appendChild(div);
      });
    }

    // ----------------------------------------------------
    // MODAL YÖNETİMİ
    // ----------------------------------------------------

  