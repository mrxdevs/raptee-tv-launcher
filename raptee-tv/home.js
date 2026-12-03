"use strict";

const home = document.querySelector(".home");
const topbar = document.querySelector(".topbar");
const hero = document.querySelector(".hero");
const favorites = document.querySelector(".favorites");
const swatches = Array.from(document.querySelectorAll("[data-finish]"));
const panel = document.querySelector("#panel-scrim");
const panelClose = document.querySelector("#panel-close");
const panelTitle = document.querySelector("#panel-title");
const panelContent = document.querySelector("#panel-content");
const bike = document.querySelector("#bike");
const outgoingBike = document.querySelector("#bike-outgoing");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const ambient = document.querySelector("#ambient");
const explore = document.querySelector("#explore");
const homeTab = document.querySelector("#home-tab");
const status = document.querySelector("#status");
const native = window.RapteeTV;

const finishes = [
  { name: "Arctic White", image: "bike-white.png", paint: "white", model: "T30" },
  { name: "Eclipse Black", image: "bike-black.png", paint: "black", model: "T30" },
  { name: "Mercury Grey", image: "bike-grey.png", paint: "grey", model: "T30" },
  { name: "Arctic White", image: "sport-white.webp", paint: "white", model: "T30 Sport" },
  { name: "Eclipse Black", image: "sport-black.webp", paint: "black", model: "T30 Sport" },
  { name: "Horizon Red", image: "bike-red.png", paint: "red", model: "T30 Sport" }
];
const quickSpecs = { range: "200 km", speed: "135 km/h", dcCharging: "36 min" };
const specSections = [
  ["Performance", [
    ["Acceleration", "0–60 km/h in <3.5 s"],
    ["Top speed", quickSpecs.speed],
    ["Estimated IDC range", quickSpecs.range]
  ]],
  ["Warranty", [
    ["Battery", "8 years or 80,000 km"],
    ["Vehicle", "3 years or 30,000 km"],
    ["Doorstep service", "1 year"],
    ["Roadside assistance", "1 year"]
  ]],
  ["Charging (20–80%)", [
    ["Public DC charging", quickSpecs.dcCharging],
    ["Home AC charging", "1 hour"]
  ]],
  ["Cluster", [
    ["Dashboard", "17.7 cm (7″) TFT touchscreen"],
    ["Navigation", "Raptee Maps"]
  ]]
];
const carouselDelay = 4000;
const featuredApps = {
  netflix: { name: "Netflix", preview: "https://www.netflix.com/" },
  prime: { name: "Prime Video", preview: "https://www.primevideo.com/" },
  youtube: { name: "YouTube", preview: "https://www.youtube.com/" }
};

let selected = 0;
let carouselTimer;
let panelTrigger;
let statusTimer;
try {
  const saved = localStorage.getItem("raptee-variant");
  const savedIndex = finishes.findIndex(finish => finish.image === saved);
  // The four-bike carousel stored an index, with Horizon Red at 3.
  const legacyIndex = Number(localStorage.getItem("raptee-finish"));
  selected = savedIndex >= 0 ? savedIndex : ([0, 1, 2, 5][legacyIndex] ?? 0);
} catch (error) {
  // A browser that disables storage can still use the carousel.
}

function slideBike(previousSource, direction) {
  for (const image of [bike, outgoingBike]) {
    image.getAnimations().forEach(animation => {
      animation.onfinish = null;
      animation.cancel();
    });
  }
  outgoingBike.hidden = true;
  if (reducedMotion.matches) return;

  const timing = { duration: 700, easing: "cubic-bezier(.37,0,.45,1)" };
  outgoingBike.src = previousSource;
  outgoingBike.hidden = false;
  const exit = outgoingBike.animate([
    { transform: "translateX(0)", opacity: 1 },
    { transform: "translateX(" + -162 * direction + "px)", opacity: 1, offset: .45 },
    { transform: "translateX(" + -360 * direction + "px)", opacity: 0 }
  ], { ...timing, fill: "forwards" });
  exit.onfinish = () => {
    outgoingBike.hidden = true;
    exit.cancel();
  };
  bike.animate([
    { transform: "translateX(" + 230 * direction + "px)", opacity: 0 },
    { transform: "translateX(0)", opacity: 1 }
  ], { ...timing, delay: 200, fill: "backwards" });
}

function showFinish(index) {
  const previous = selected;
  const previousSource = bike.getAttribute("src");
  selected = index;
  const finish = finishes[index];
  bike.src = "assets/" + finish.image;
  bike.alt = "Raptee.HV " + finish.model + " in " + finish.name;
  ambient.src = "assets/ambient-" + finish.paint + ".svg";
  document.querySelector("#model").textContent = ("Raptee.HV " + finish.model).toUpperCase();
  document.querySelector("#explore-label").textContent = "Explore " + finish.model;
  explore.classList.toggle("sport", finish.model === "T30 Sport");
  document.querySelector("#counter").textContent =
    String(index + 1).padStart(2, "0") + " / " + String(finishes.length).padStart(2, "0");
  swatches.forEach((swatch, position) => swatch.setAttribute("aria-pressed", String(position === index)));
  if (previous !== index) {
    const distance = (index - previous + finishes.length) % finishes.length;
    slideBike(previousSource, distance <= finishes.length / 2 ? 1 : -1);
  }
}

function scheduleCarousel() {
  clearTimeout(carouselTimer);
  if (document.hidden || !panel.hidden) return;

  carouselTimer = setTimeout(() => {
    const swatchHadFocus = swatches[selected] === document.activeElement;
    showFinish((selected + 1) % finishes.length);
    if (swatchHadFocus) swatches[selected].focus({ preventScroll: true });
    scheduleCarousel();
  }, carouselDelay);
}

function selectFinish(index) {
  if (index !== selected) showFinish(index);
  try {
    localStorage.setItem("raptee-variant", finishes[index].image);
  } catch (error) {
    // The selection remains available for the current session.
  }
  scheduleCarousel();
}

function scaleHome() {
  const viewport = document.documentElement;
  const scale = Math.min(viewport.clientWidth / 1920, viewport.clientHeight / 1080);
  home.style.setProperty("--scale", scale);
}

const clockFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
function updateClock() {
  const now = new Date();
  const clock = document.querySelector("#clock");
  const parts = clockFormat.formatToParts(now);
  document.querySelector("#clock-time").textContent = parts.filter(part => part.type !== "dayPeriod").map(part => part.value).join("").trim();
  const period = parts.find(part => part.type === "dayPeriod");
  document.querySelector("#clock-period").textContent = period ? period.value.toUpperCase() : "";
  clock.dateTime = now.toTimeString().slice(0, 5);
  const online = native ? native.hasNetwork() : navigator.onLine;
  const network = document.querySelector("#network");
  network.classList.toggle("disconnected", !online);
  network.alt = online ? "Network connected" : "Network disconnected";
}

function showStatus(message) {
  clearTimeout(statusTimer);
  status.textContent = message;
  status.hidden = false;
  statusTimer = setTimeout(() => { status.hidden = true; }, 3700);
}
window.rapteeStatus = showStatus;

function launchFeatured(id) {
  const app = featuredApps[id];
  if (native) native.launchFeatured(id);
  else window.location.assign(app.preview);
}

function addMessage(message) {
  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  panelContent.append(paragraph);
}

function addChoices(entries, onSelect) {
  const choices = document.createElement("div");
  choices.className = "panel-choices";
  entries.forEach(entry => {
    const button = document.createElement("button");
    button.textContent = entry.name;
    button.addEventListener("click", () => onSelect(entry.id));
    choices.append(button);
  });
  panelContent.append(choices);
  return choices.firstElementChild;
}

function addSpecSheet() {
  const grid = document.createElement("div");
  grid.className = "spec-grid";
  for (const [title, specs] of specSections) {
    const card = document.createElement("section");
    card.className = "spec-card";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const list = document.createElement("dl");
    for (const [label, value] of specs) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value;
      row.append(term, detail);
      list.append(row);
    }
    card.append(heading, list);
    grid.append(card);
  }
  panelContent.append(grid);
}

const panels = {
  explore() {
    const finish = finishes[selected];
    panelTitle.textContent = finish.model + " specifications";
    addMessage(finish.name);
    addSpecSheet();
    return panelClose;
  },
  apps() {
    panelTitle.textContent = "App library";
    const apps = native ? JSON.parse(native.getApps()) :
      Object.keys(featuredApps).map(id => ({ id, name: featuredApps[id].name }));
    if (!apps.length) {
      addMessage("No launchable apps found.");
      return panelClose;
    }
    return addChoices(apps, id => native ? native.launchApp(id) : launchFeatured(id));
  },
  inputs() {
    panelTitle.textContent = "Inputs";
    if (!native) {
      addMessage("Connect on the TV to access its inputs.");
      return panelClose;
    }
    const inputs = JSON.parse(native.getInputs());
    if (!inputs.length) {
      addMessage("No external inputs are available.");
      return panelClose;
    }
    return addChoices(inputs, id => native.openInput(id));
  },
  settings() {
    panelTitle.textContent = "Settings";
    if (!native) {
      addMessage("TV settings are available on the device.");
      return panelClose;
    }
    return addChoices([
      { id: "system", name: "TV settings" },
      { id: "network", name: "Network" },
      { id: "home", name: "Default launcher" }
    ], id => native.openSettings(id));
  }
};

function openPanel(name, trigger) {
  panelTrigger = trigger;
  panel.classList.toggle("spec-sheet-open", name === "explore");
  panelContent.textContent = "";
  const firstButton = panels[name]();
  panel.hidden = false;
  [topbar, hero, favorites].forEach(section => { section.inert = true; });
  firstButton.focus();
  scheduleCarousel();
}

function closePanel() {
  panel.hidden = true;
  [topbar, hero, favorites].forEach(section => { section.inert = false; });
  panelTrigger.focus();
  scheduleCarousel();
}

window.rapteeGoHome = () => {
  if (!panel.hidden) closePanel();
  swatches[selected].focus({ preventScroll: true });
};

function nearestButton(current, buttons, key) {
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  const direction = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  const center = button => {
    const rect = button.getBoundingClientRect();
    return [rect.left + rect.width / 2, rect.top + rect.height / 2];
  };
  const [x, y] = center(current);
  let nearest;
  let best = Infinity;
  buttons.forEach(button => {
    const [buttonX, buttonY] = center(button);
    const dx = buttonX - x;
    const dy = buttonY - y;
    const primary = (horizontal ? dx : dy) * direction;
    const cross = Math.abs(horizontal ? dy : dx);
    const score = primary + cross * 3;
    if (primary > 1 && score < best) {
      nearest = button;
      best = score;
    }
  });
  if (nearest) nearest.focus();
}

function remoteKey(key, repeat) {
  const current = document.activeElement;
  if (key === "Escape" || key === "Backspace" || key === "BrowserBack") {
    if (!panel.hidden) closePanel();
    else swatches[selected].focus();
    return true;
  }
  if (["Enter", " ", "Accept"].includes(key)) {
    if (!repeat) {
      if (current.matches("[data-finish]")) openPanel("explore", current);
      else if (current.matches("button")) current.click();
      else explore.click();
    }
    return true;
  }
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) return false;
  if (!panel.hidden) {
    nearestButton(current, panel.querySelectorAll("button"), key);
    return true;
  }
  if (!current.matches("button")) {
    swatches[selected].focus();
    return true;
  }
  if (current.matches("[data-finish], #explore") && (key === "ArrowLeft" || key === "ArrowRight")) {
    const step = key === "ArrowLeft" ? -1 : 1;
    swatches[(selected + step + swatches.length) % swatches.length].focus();
    return true;
  }
  if (current.matches("[data-finish]") && key === "ArrowUp") explore.focus();
  else if (current === explore && key === "ArrowUp") homeTab.focus();
  else if (current === explore && key === "ArrowDown") swatches[selected].focus();
  else if (topbar.contains(current) && key === "ArrowDown") explore.focus();
  else if (favorites.contains(current) && key === "ArrowUp" && !current.matches(".all-apps")) {
    if (current.matches(".library")) favorites.querySelector(".all-apps").focus();
    else swatches[selected].focus();
  } else nearestButton(current, home.querySelectorAll("header.topbar button, .hero button, .favorites button"), key);
  return true;
}
window.rapteeRemoteKey = remoteKey;

home.addEventListener("focusin", event => {
  const button = event.target;
  if (button.matches("[data-finish]") && Number(button.dataset.finish) !== selected) {
    selectFinish(Number(button.dataset.finish));
  }
  document.querySelector("#ok-hint").textContent = hero.contains(button) ? "Explore bike" : "Select";
});
home.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button === homeTab) swatches[selected].focus();
  else if (button && button.dataset.panel) openPanel(button.dataset.panel, button);
  else if (button && button.dataset.app) launchFeatured(button.dataset.app);
  else if (button && button.matches("[data-finish]")) selectFinish(Number(button.dataset.finish));
  else if (button === panelClose || event.target === panel) closePanel();
});
document.addEventListener("keydown", event => {
  if (event.key === "Tab" && !panel.hidden) {
    const buttons = Array.from(panel.querySelectorAll("button"));
    const step = event.shiftKey ? -1 : 1;
    buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus();
    event.preventDefault();
  } else if (remoteKey(event.key, event.repeat)) event.preventDefault();
});
window.addEventListener("resize", scaleHome);
window.addEventListener("online", updateClock);
window.addEventListener("offline", updateClock);
document.addEventListener("visibilitychange", scheduleCarousel);

scaleHome();
updateClock();
setInterval(updateClock, 10000);
document.querySelectorAll("[data-spec]").forEach(stat => {
  stat.textContent = quickSpecs[stat.dataset.spec];
});
showFinish(selected);
swatches[selected].focus({ preventScroll: true });
for (const finish of finishes) new Image().src = "assets/" + finish.image;
for (const paint of new Set(finishes.map(finish => finish.paint))) {
  new Image().src = "assets/ambient-" + paint + ".svg";
}
scheduleCarousel();
