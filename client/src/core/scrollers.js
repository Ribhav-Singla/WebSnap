// Scrolling boxes inside the page: lists, tables, side panels, or the main area of an app-style layout.

const scrolls = (e) =>
  e.scrollHeight > e.clientHeight + 4 && /^(auto|scroll|overlay)$/.test(getComputedStyle(e).overflowY);

// The nearest box around `e` that scrolls vertically, or null when only the page itself does.
export function scrollParent(e) {
  for (let p = e?.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement)
    if (scrolls(p)) return p;
  return null;
}

// The box that hides the centre of `e` because `e` is scrolled out of it, or null.
export function clippedBy(e) {
  const r = e.getBoundingClientRect();
  const y = r.y + r.height / 2;
  let clip = null;
  for (let p = scrollParent(e); p; p = scrollParent(p)) {
    const box = p.getBoundingClientRect();
    if (y < box.top || y > box.bottom) clip = p; // the outermost one decides whether `e` can be on screen
  }
  return clip;
}

const shownSize = (e) => {
  const r = e.getBoundingClientRect();
  return {
    w: Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)),
    h: Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)),
  };
};

// The boxes a scroll should move, innermost first; when they are all at their end, the page scrolls.
// Prefers the box holding `last`, the element used most recently. Otherwise the largest box on screen that
// holds a control, ignoring narrow or short ones, so a side menu does not take over from the page.
export function activeScrollers(nodes, last) {
  let box = last?.isConnected ? scrollParent(last) : null;
  if (box && shownSize(box).h < 40) box = null;
  if (!box) {
    let best = 0;
    for (const candidate of new Set(nodes.map(scrollParent))) {
      if (!candidate) continue;
      const { w, h } = shownSize(candidate);
      if (w >= innerWidth / 3 && h >= innerHeight / 4 && w * h > best) [box, best] = [candidate, w * h];
    }
  }
  const chain = [];
  for (; box; box = scrollParent(box)) chain.push(box);
  return chain;
}
