// ✨ 畫面特效（DOM）：星星爆開、飄字、彩帶
const FX = (() => {
  let layer = null;
  function L() { if (!layer) { layer = document.createElement('div'); layer.id = 'fx-layer'; document.body.appendChild(layer); } return layer; }
  function burst(x, y, opt = {}) {
    const n = opt.n || 14, em = opt.emoji || ['⭐', '✨', '🌟', '💫'];
    for (let k = 0; k < n; k++) {
      const s = document.createElement('span'); s.className = 'fx-p';
      const a = (Math.PI * 2 * k) / n + Math.random() * 0.5, d = (opt.dist || 120) * (0.6 + Math.random() * 0.7);
      s.textContent = em[k % em.length];
      s.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 30}px;--r:${(Math.random() * 2 - 1) * 260}deg;font-size:${(opt.size || 26) * (0.7 + Math.random() * 0.6)}px;animation-duration:${0.7 + Math.random() * 0.5}s`;
      L().appendChild(s); setTimeout(() => s.remove(), 1400);
    }
  }
  function text(x, y, t, color = '#e8590c', size = 40) {
    const s = document.createElement('span'); s.className = 'fx-t'; s.textContent = t;
    s.style.cssText = `left:${x}px;top:${y}px;color:${color};font-size:${size}px`;
    L().appendChild(s); setTimeout(() => s.remove(), 1500);
  }
  function at(el, fn) { if (!el) return; const r = el.getBoundingClientRect(); fn(r.left + r.width / 2, r.top + r.height / 2, r); }
  return { burst, text, at };
})();
