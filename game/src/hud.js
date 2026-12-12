// hud.js — DOM heads-up display: timer, step counter, level, shards, oil bar,
// objective line, toasts and the win card. Kept separate from canvas painting.

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
}

export function formatPar(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

export class Hud {
  constructor() {
    this.el = {};
    for (const id of [
      'hud-time', 'hud-steps', 'hud-level', 'hud-shards', 'hud-oil',
      'oil-fill', 'map-pct', 'objective', 'level-name', 'toast',
      'overlay-start', 'overlay-win', 'win-stars', 'win-time',
      'win-steps', 'win-par', 'win-level', 'win-note', 'btn-next',
    ]) {
      this.el[id] = document.getElementById(id);
    }
    this.toastTimer = 0;
  }

  update(state) {
    this.el['hud-time'].textContent = formatTime(state.elapsed);
    this.el['hud-steps'].textContent = String(state.steps);
    this.el['hud-level'].textContent = `${state.level.n} / 5`;
    this.el['hud-shards'].textContent =
      '◆ '.repeat(state.shardsHeld) + '◇ '.repeat(3 - state.shardsHeld);
    const oilPct = Math.max(0, Math.round(state.oil));
    this.el['hud-oil'].textContent = state.oil > 0 ? oilPct + '%' : 'PADAM!';
    this.el['oil-fill'].style.width = oilPct + '%';
    this.el['oil-fill'].classList.toggle('low', state.oil <= 25);

    const total = state.maze.cols * state.maze.rows;
    const pct = Math.round((state.explored.size / total) * 100);
    this.el['map-pct'].textContent = pct + '% dijelajahi';

    this.el.objective.textContent = state.shardsHeld >= 3
      ? 'Gerbang Fajar terbuka! Capai gerbang emas sebelum minyak habis.'
      : `Kumpulkan 3 pecahan matahari di ujung buntu (${state.shardsHeld}/3), lalu capai Gerbang Fajar.`;
    this.el['level-name'].textContent =
      `Level ${state.level.n} — ${state.level.name} · par ${formatPar(state.level.par)}` +
      (state.level.sentries > 0 ? ` · ${state.level.sentries} penjaga bayangan` : '');
  }

  toast(message, seconds = 2.4) {
    this.el.toast.textContent = message;
    this.el.toast.hidden = false;
    this.toastTimer = seconds;
  }

  tickToast(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.hidden = true;
    }
  }

  showStart(show) { this.el['overlay-start'].hidden = !show; }
  showWin(show) { this.el['overlay-win'].hidden = !show; }

  fillWin(state, stars) {
    this.el['win-stars'].textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.el['win-time'].textContent = formatTime(state.elapsed);
    this.el['win-steps'].textContent = String(state.steps);
    this.el['win-par'].textContent = formatPar(state.level.par);
    this.el['win-level'].textContent = String(state.level.n);
    this.el['win-note'].textContent = stars === 3
      ? 'Secepat fajar itu sendiri — lentera belum sempat redup.'
      : stars === 2
        ? 'Fajar menyambutmu. Sedikit lebih cepat untuk bintang ketiga.'
        : 'Kamu sampai sebelum malam menang. Coba rute yang lebih berani.';
    this.el['btn-next'].textContent = state.levelIndex >= 4
      ? 'Main Lagi dari Level 1 ↺'
      : 'Level Berikutnya →';
  }
}
