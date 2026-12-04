const selector = document.querySelector(".selector");
const stage = document.querySelector(".stage");
const canvas = stage.querySelector(".stage-light");
const tabs = [...selector.querySelectorAll("a")];
const panels = tabs.map((tab) => document.querySelector(tab.hash));
const arts = panels.map((panel) => panel.querySelector(".panel-art"));
const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
const colors = [
  [102, 146, 127],
  [177, 90, 85],
  [171, 133, 89],
];

let activeIndex = -1;
let pointerX = 0;
let pointerY = 0;
let parallaxFrame = null;
let residue = null;

function drawParallax() {
  parallaxFrame = null;
  if (!motion.matches || activeIndex < 0) return;

  const art = arts[activeIndex];
  const bounds = art.getBoundingClientRect();
  if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;

  const distance = (window.innerHeight - bounds.height) / 2 - bounds.top;
  const scrollOffset = Math.max(-24, Math.min(24, distance * 0.13));
  art.style.setProperty("--photo-x", `${pointerX * 39}px`);
  art.style.setProperty("--photo-y", `${pointerY * 31 + scrollOffset}px`);
  art.style.setProperty("--depth-x", `${pointerX * -28}px`);
  art.style.setProperty("--depth-y", `${pointerY * -17 - scrollOffset * 0.45}px`);
  art.style.setProperty("--tilt", `${pointerX * 5}deg`);
}

function scheduleParallax() {
  if (parallaxFrame === null && motion.matches) parallaxFrame = requestAnimationFrame(drawParallax);
}

function resetPointer() {
  pointerX = 0;
  pointerY = 0;
  scheduleParallax();
}

arts.forEach((art) => {
  art.addEventListener("pointermove", (event) => {
    if (!motion.matches || event.pointerType === "touch") return;

    const bounds = art.getBoundingClientRect();
    pointerX = (event.clientX - bounds.left) / bounds.width - 0.5;
    pointerY = (event.clientY - bounds.top) / bounds.height - 0.5;
    scheduleParallax();
  });
  art.addEventListener("pointerleave", resetPointer);
});

window.addEventListener("scroll", scheduleParallax, { passive: true });
window.addEventListener("resize", scheduleParallax);

const context = canvas.getContext("2d", { alpha: true });
const pixels = context?.createImageData(canvas.width, canvas.height);
let animatedColor = colors[0].slice();
let lightFrame = null;
let lastPaint = -Infinity;
let stageVisible = true;

function paintLight(time, color) {
  if (!pixels) return;

  const { width, height, data } = pixels;
  const drift = Math.sin(time * 0.22) * 0.048 - pointerX * 0.025;
  for (let row = 0; row < height; row++) {
    const y = row / (height - 1);
    for (let col = 0; col < width; col++) {
      const x = col / (width - 1);
      const dx = (x - 0.64 - drift) / 0.45;
      const dy = (y - 0.58) / 0.49;
      const field = Math.max(0, 1 - dx * dx - dy * dy);
      const address = (row * width + col) * 4;
      data[address] = color[0];
      data[address + 1] = color[1];
      data[address + 2] = color[2];
      if (field <= 0) {
        data[address + 3] = 0;
        continue;
      }

      // Interfering waves give the light edge a slow, uneven refraction.
      const warp = Math.sin(x * 14 - y * 8 + time * 0.38) * 0.56;
      const wave = Math.sin(x * 13 + y * 27 + warp + time * 0.51);
      const shimmer = Math.sin(x * 22 - y * 18 + time * 0.32 + warp);
      const reflection = Math.max(0, wave * 0.72 + shimmer * 0.28);
      const grain = ((col * 179 + row * 263 + col * row * 7) % 19) * 0.58;
      data[address + 3] = field * field * (29 + reflection ** 2 * 86 + grain);
    }
  }
  context.putImageData(pixels, 0, 0);
  canvas.setAttribute("data-ready", "");
}

function animateLight(timestamp) {
  lightFrame = null;
  if (!motion.matches || !stageVisible || document.hidden) return;

  if (timestamp - lastPaint >= 45) {
    const target = colors[Math.max(0, activeIndex)];
    animatedColor = animatedColor.map((channel, index) => channel + (target[index] - channel) * 0.19);
    paintLight(timestamp / 1000, animatedColor);
    lastPaint = timestamp;
  }

  queueLight();
}

function queueLight() {
  if (context && motion.matches && stageVisible && !document.hidden && lightFrame === null) {
    lightFrame = requestAnimationFrame(animateLight);
  }
}

if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    stageVisible = entry.isIntersecting;
    queueLight();
  }).observe(stage);
}
document.addEventListener("visibilitychange", queueLight);

function leaveAfterimage(index) {
  if (!motion.matches || index < 0) return;

  residue?.remove();
  const art = arts[index];
  const frame = art.getBoundingClientRect();
  const base = stage.getBoundingClientRect();
  const ghost = art.cloneNode(true);
  ghost.classList.add("residue");
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.cssText += `;left:${frame.left - base.left}px;top:${frame.top - base.top}px;width:${frame.width}px;height:${frame.height}px;`;
  stage.append(ghost);
  residue = ghost;
  const animation = ghost.animate(
    [{ opacity: 0.29, filter: "grayscale(1) blur(1px)" }, { opacity: 0, filter: "grayscale(1) blur(7px)", transform: "translateX(-18px)" }],
    { duration: 430, easing: "cubic-bezier(.12,.64,.28,1)" },
  );
  animation.onfinish = () => ghost.remove();
}

selector.setAttribute("role", "tablist");
tabs.forEach((tab, index) => {
  const panel = panels[index];
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", panel.id);
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  panel.tabIndex = 0;
});

function selectTab(index, { focus = false, updateAddress = false } = {}) {
  const previousIndex = activeIndex;
  if (index !== previousIndex) {
    leaveAfterimage(previousIndex);
    activeIndex = index;
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });

    resetPointer();
    if (previousIndex >= 0 && motion.matches) {
      arts[index].animate(
        [{ opacity: 0.25, transform: "translateX(12px)" }, { opacity: 1, transform: "translateX(0)" }],
        { duration: 420, easing: "cubic-bezier(.22,.7,.28,1)" },
      );
    }
    if (!motion.matches || previousIndex < 0) {
      animatedColor = colors[index].slice();
      paintLight(0, animatedColor);
    }
    queueLight();
  }

  const selectedTab = tabs[index];
  if (updateAddress) history.replaceState(null, "", selectedTab.hash);
  if (focus) selectedTab.focus();
}

function selectFromAddress() {
  const index = tabs.findIndex((tab) => tab.hash === location.hash);
  selectTab(index >= 0 ? index : 0);
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectTab(index, { updateAddress: true });
  });

  tab.addEventListener("keydown", (event) => {
    const targets = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    selectTab(targets[event.key], { focus: true, updateAddress: true });
  });
});

motion.addEventListener("change", () => {
  resetPointer();
  if (motion.matches) queueLight();
  else {
    residue?.remove();
    paintLight(0, colors[Math.max(0, activeIndex)]);
  }
});

selectFromAddress();
window.addEventListener("hashchange", selectFromAddress);
