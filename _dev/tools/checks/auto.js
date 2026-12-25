// A scripted player for the running game (see ../flow.py): AUTO(0.6) shoots at the clever spot, a little off, and bats
// with taps that are up to that share of a bad player's lateness off. Uses the same presses as a finger.
window.AUTO = (bad = 0.5) => {
  const T = window.__tt, now = () => performance.now() / 1000;
  let busy = false, tapped = null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function shoot(D, c) {
    busy = true;
    await sleep(700 + Math.random() * 500);
    const s = c.spot(D), h = s.h + (Math.random() - 0.5) * 9 * bad, z = s.z + (Math.random() - 0.5) * 9 * bad;
    const pull = Math.max(0.02, Math.min(1, (h + 20) / 82)), side = Math.max(-1, Math.min(1, z / 44)), u = T.stick.unit;
    const x = innerWidth * 0.5, y = Math.max(60, innerHeight - 200 / u);
    T.stick.press(1, x, y, now());
    const full = Math.min(150, Math.max(80, T.stick.room - 14));
    for (let k = 1; k <= 14; k++) { await sleep(28); T.stick.move(1, x - (side * 105 * k) / 14 / u, y + ((10 + pull * (full - 10)) * k) / 14 / u, now()); }
    await sleep(250);
    T.stick.release(1, now());
    await sleep(300);
    busy = false;
  }
  return setInterval(() => {
    const e = T.game.ev, D = e?.D;
    if (T.screen() !== 'none' || !D || e.phase !== 'play') return;
    if (D.phase === 'aim' && !busy && e.over == null) shoot(D, e.castle);
    if (D.phase === 'in') { const b = D.balls.find((o) => !o.res); if (b && b !== tapped && D.time > b.at + 0.02 + b.err0 * bad) { tapped = b; T.stick.press(2, 100, 200, now()); setTimeout(() => T.stick.release(2, now()), 40); } else if (b && b.err0 == null) b.err0 = (Math.random() - 0.4) * 0.16; }
  }, 8);
};
