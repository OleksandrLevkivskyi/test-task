const input = document.getElementById("text-input");
const applyBtn = document.getElementById("apply");
const canvas = document.getElementById("canvas");
const inlineHolder = document.getElementById("letters-inline");

let letters = [];
let selRectEl = null;
let isRectSelecting = false;
let rectStart = null;

function renderString(str) {
  inlineHolder.innerHTML = "";

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const span = document.createElement("span");
    span.className = "char-inline";
    span.textContent = ch;
    inlineHolder.appendChild(span);
  }

  const inlines = Array.from(inlineHolder.children);
  inlines.forEach((node, idx) => {
    const rect = node.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "char";
    el.textContent = node.textContent;

    const left = rect.left + window.scrollX;
    const top = rect.top + window.scrollY;

    el.style.left = left + "px";
    el.style.top = top + "px";
    el.style.width = rect.width + "px";
    el.style.height = rect.height + "px";
    el.dataset.index = idx;

    document.body.appendChild(el);

    const letter = {
      ch: node.textContent,
      el,
      x: left,
      y: top,
      w: rect.width,
      h: rect.height,
      selected: false,
      index: idx,
    };

    letters.push(letter);
    attachLetterEvents(letter);
  });

  inlineHolder.innerHTML = "";
}

applyBtn.addEventListener("click", () => {
  letters = letters.filter((l) => {
    if (l.moved) return true;
    l.el.remove();
    return false;
  });

  renderString(input.value || "");
  input.value = "";
});

function letterAtPoint(x, y, excludeSet = new Set()) {
  for (let i = letters.length - 1; i >= 0; i--) {
    const L = letters[i];
    if (excludeSet.has(L)) continue;
    const r = L.el.getBoundingClientRect();
    const lx1 = r.left + window.scrollX;
    const lx2 = r.right + window.scrollX;
    const ly1 = r.top + window.scrollY;
    const ly2 = r.bottom + window.scrollY;
    if (x >= lx1 && x <= lx2 && y >= ly1 && y <= ly2) return L;
  }
  return null;
}

function setSelected(letter, val) {
  letter.selected = !!val;
  letter.el.classList.toggle("selected", !!val);
}

function toggleSelected(letter) {
  setSelected(letter, !letter.selected);
}

function attachLetterEvents(letter) {
  letter.el.addEventListener("click", (e) => {
    e.stopPropagation();
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl) {
      toggleSelected(letter);
    } else {
      const already = letter.selected;
      letters.forEach((l) => setSelected(l, false));
      setSelected(letter, !already);
    }
  });

  let dragging = false;
  let draggedGroup = null;
  let startPositions = null;

  function onPointerMove(ev) {
    if (!dragging) return;
    ev.preventDefault();

    const mx = ev.pageX;
    const my = ev.pageY;

    draggedGroup.forEach((item) => {
      item.x = mx + item._dragOffset.x;
      item.y = my + item._dragOffset.y;

      item.el.style.left = item.x + "px";
      item.el.style.top = item.y + "px";
    });
  }

  function onPointerUp(ev) {
    if (!dragging) return;
    dragging = false;

    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", onPointerUp);

    draggedGroup.forEach((it) => {
      it.el.classList.remove("dragging");
      delete it._dragOffset;
    });

    draggedGroup.forEach((it) => {
      it.moved = true;
    });

    const draggedSet = new Set(draggedGroup);

    draggedGroup.forEach((dItem) => {
      const midX = dItem.x + dItem.w / 2;
      const midY = dItem.y + dItem.h / 2;
      const target = letterAtPoint(midX, midY, draggedSet);
      if (target) {
        const prev = startPositions.get(dItem);
        target.x = prev.x;
        target.y = prev.y;
        target.el.style.left = target.x + "px";
        target.el.style.top = target.y + "px";
      }
    });

    letters.forEach((l) => {
      const r = l.el.getBoundingClientRect();
      l.w = r.width;
      l.h = r.height;
    });
  }

  letter.el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    letter.el.setPointerCapture(e.pointerId);
    if (letter.selected) {
      draggedGroup = letters.filter((l) => l.selected);
    } else {
      letters.forEach((l) => setSelected(l, false));
      setSelected(letter, true);
      draggedGroup = [letter];
    }

    startPositions = new Map();
    const mx = e.pageX;
    const my = e.pageY;

    draggedGroup.forEach((it) => {
      startPositions.set(it, { x: it.x, y: it.y });
      it._dragOffset = { x: it.x - mx, y: it.y - my };
      it.el.classList.add("dragging");
    });

    dragging = true;
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
  });
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".char")) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  e.preventDefault();

  isRectSelecting = true;
  rectStart = { x: e.pageX, y: e.pageY };

  selRectEl = document.createElement("div");
  selRectEl.className = "sel-rect";
  selRectEl.style.left = rectStart.x + "px";
  selRectEl.style.top = rectStart.y + "px";
  selRectEl.style.width = "0px";
  selRectEl.style.height = "0px";
  document.body.appendChild(selRectEl);

  function onMove(ev) {
    const x1 = Math.min(rectStart.x, ev.pageX);
    const x2 = Math.max(rectStart.x, ev.pageX);
    const y1 = Math.min(rectStart.y, ev.pageY);
    const y2 = Math.max(rectStart.y, ev.pageY);
    selRectEl.style.left = x1 + "px";
    selRectEl.style.top = y1 + "px";
    selRectEl.style.width = x2 - x1 + "px";
    selRectEl.style.height = y2 - y1 + "px";
  }

  function onUp(ev) {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);

    const rx1 = Math.min(rectStart.x, ev.pageX);
    const rx2 = Math.max(rectStart.x, ev.pageX);
    const ry1 = Math.min(rectStart.y, ev.pageY);
    const ry2 = Math.max(rectStart.y, ev.pageY);

    letters.forEach((l) => {
      const r = l.el.getBoundingClientRect();
      const lx1 = r.left + window.scrollX;
      const lx2 = r.right + window.scrollX;
      const ly1 = r.top + window.scrollY;
      const ly2 = r.bottom + window.scrollY;
      if (!(lx2 < rx1 || lx1 > rx2 || ly2 < ry1 || ly1 > ry2)) {
        setSelected(l, true);
      }
    });

    if (selRectEl) {
      selRectEl.remove();
      selRectEl = null;
    }
    isRectSelecting = false;
  }

  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".char")) {
    if (!e.ctrlKey && !e.metaKey) letters.forEach((l) => setSelected(l, false));
  }
});
