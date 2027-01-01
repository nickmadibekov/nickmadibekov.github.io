// it gets dark in the garden when it gets dark for you
window.night = (() => {
  const COLORS = { '--bg': [[185, 207, 152], [62, 88, 84]], '--card': [[255, 250, 240], [248, 240, 223]] };
  const FADE = 15000;
  const dark = () => {
    const h = new Date().getHours();
    return h >= 20 || h < 6 ? 1 : 0;
  };
  let goal = dark(), from = goal, began = 0, timer = null;
  const night = { level: goal };
  const paint = () => {
    for (const [name, [day, late]] of Object.entries(COLORS)) {
      const mix = day.map((v, i) => Math.round(v + (late[i] - v) * night.level));
      document.documentElement.style.setProperty(name, `rgb(${mix})`);
    }
  };
  const fade = () => {
    const u = Math.min(1, (Date.now() - began) / FADE);
    night.level = from + (goal - from) * u * u * (3 - 2 * u);
    paint();
    document.dispatchEvent(new Event('nightfall'));
    if (u === 1) clearInterval(timer);
  };
  const check = () => {
    if (dark() === goal) return;
    goal = dark();
    from = night.level;
    began = Date.now();
    clearInterval(timer);
    timer = setInterval(fade, 40);
  };
  paint();
  setInterval(check, 5000);
  document.addEventListener('visibilitychange', check);
  return night;
})();
