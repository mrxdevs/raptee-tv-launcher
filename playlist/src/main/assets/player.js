"use strict";

const layout = document.querySelector("#layout");
const topbar = document.querySelector(".top");
const empty = document.querySelector("#empty");
const embed = document.querySelector("#embed");
const controls = document.querySelector("#controls");
const play = document.querySelector("#play");
const expand = document.querySelector("#expand");
const volumeControls = document.querySelector("#volume-controls");
const volumeLevel = document.querySelector("#volume-level");
const mute = document.querySelector("#mute");
const notice = document.querySelector("#notice");
const external = document.querySelector("#external");
const nowPlaying = document.querySelector("#now-playing");
const queue = document.querySelector("#queue");
const queueEmpty = document.querySelector("#queue-empty");
const list = document.querySelector("#video-list");
const firstOpen = document.querySelector("#first-open");
const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
const playlistIdPattern = /^[A-Za-z0-9_-]{12,100}$/;
const metadata = new Map();
const native = location.protocol === "https:" && location.hostname === "com.raptee.tv.playlist";

let playlist = "";
let player = null;
let ready = false;
let foreground = true;
let resumePlayback = false;
let expandOnPlay = false;
let volume = 100;
let muted = false;
let queueIds = [];
let selectedIndex = -1;
let loadingTimer;
let apiScript;

function playlistId(input) {
  const value = input.trim();
  if (playlistIdPattern.test(value)) return value;
  try {
    const url = new URL(value.includes("://") ? value : "https://" + value);
    const host = url.hostname.toLowerCase();
    const id = url.searchParams.get("list");
    if (["https:", "http:"].includes(url.protocol) &&
        ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(host) &&
        id && playlistIdPattern.test(id)) return id;
  } catch (error) {
    // A partial or malformed link is handled by the setup form.
  }
  return "";
}

function showNotice(message, showYouTube = false) {
  notice.textContent = message;
  notice.hidden = !message;
  external.hidden = !showYouTube || !playlist;
}
window.playlistNotice = showNotice;

function setControls() {
  for (const button of controls.querySelectorAll("button:not(#expand)")) button.disabled = !ready;
  for (const button of volumeControls.querySelectorAll("button")) button.disabled = !ready;
  const state = ready ? player.getPlayerState() : -1;
  const label = [1, 3].includes(state) ? "Pause" : "Play";
  play.textContent = label;
  play.setAttribute("aria-label", label + " video");
}

function applyVolume() {
  volumeLevel.textContent = volume + "%";
  mute.textContent = muted ? "Unmute" : "Mute";
  if (!ready) return;
  player.setVolume(volume);
  if (muted) player.mute();
  else player.unMute();
}

function fetchTitle(id) {
  if (!native || !videoIdPattern.test(id)) return Promise.resolve(null);
  if (!metadata.has(id)) {
    const title = fetch("/metadata/" + id)
      .then(response => response.ok ? response.json() : {})
      .then(data => typeof data.title === "string" && data.title.trim() ? data.title.trim() : null)
      .catch(() => null);
    metadata.set(id, title);
  }
  return metadata.get(id);
}

const visibleVideos = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const button = entry.target;
    const title = button.querySelector(".video-title");
    fetchTitle(button.dataset.videoId).then(name => {
      if (name) title.textContent = name;
    });
    visibleVideos.unobserve(button);
  }
}, { root: list, rootMargin: "60px" });

function renderQueue(ids) {
  const focused = document.activeElement.closest("[data-video-index]");
  visibleVideos.disconnect();
  const rows = document.createDocumentFragment();
  for (const [index, id] of ids.entries()) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.className = "video";
    button.dataset.videoIndex = index;
    button.dataset.videoId = id;
    const position = document.createElement("span");
    position.className = "position";
    position.setAttribute("aria-hidden", "true");
    position.textContent = index + 1;
    const thumb = document.createElement("img");
    thumb.alt = "";
    thumb.loading = "lazy";
    if (videoIdPattern.test(id)) thumb.src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
    const title = document.createElement("span");
    title.className = "video-title";
    title.textContent = "Video " + (index + 1);
    button.append(position, thumb, title);
    row.append(button);
    rows.append(row);
  }
  list.replaceChildren(rows);
  queueEmpty.hidden = ids.length > 0;
  for (const button of list.querySelectorAll("button")) visibleVideos.observe(button);
  if (focused) {
    const previous = list.querySelector('[data-video-index="' + focused.dataset.videoIndex + '"]');
    (previous || play).focus();
  }
}

function markSelection(index) {
  const previous = list.querySelector("[aria-current]");
  if (previous) previous.removeAttribute("aria-current");
  selectedIndex = index;
  const current = list.querySelector('[data-video-index="' + index + '"]');
  nowPlaying.hidden = !current;
  if (!current) return;
  current.setAttribute("aria-current", "true");
  if (!list.contains(document.activeElement)) current.scrollIntoView({ block: "nearest" });
  const label = current.querySelector(".video-title");
  const id = queueIds[index];
  nowPlaying.textContent = label.textContent;
  fetchTitle(id).then(title => {
    if (!title) return;
    label.textContent = title;
    if (queueIds[selectedIndex] === id) nowPlaying.textContent = title;
  });
}

function syncQueue() {
  if (!ready) return;
  const ids = player.getPlaylist();
  if (!Array.isArray(ids) || !ids.length) return;
  const index = player.getPlaylistIndex();
  if (queueIds.length !== ids.length || ids.some((id, position) => id !== queueIds[position])) {
    queueIds = ids.slice();
    renderQueue(queueIds);
    markSelection(index);
  } else if (index !== selectedIndex) {
    markSelection(index);
  }
}

function createPlayer() {
  if (!playlist || !window.YT || !window.YT.Player) return;
  if (player) player.destroy();
  const url = new URL("https://www.youtube.com/embed/videoseries");
  url.search = new URLSearchParams({
    listType: "playlist", list: playlist, enablejsapi: "1", autoplay: foreground ? "1" : "0",
    loop: "1", playsinline: "1", origin: location.origin
  });
  const frame = document.createElement("iframe");
  frame.title = "YouTube playlist player";
  frame.src = url.href;
  frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen = true;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.tabIndex = -1;
  embed.replaceChildren(frame);
  player = new YT.Player(frame, { events: {
    onReady(event) {
      if (event.target !== player) return;
      ready = true;
      event.target.setLoop(true);
      applyVolume();
      if (foreground) event.target.playVideo();
      setControls();
      syncQueue();
      if (!layout.classList.contains("expanded") && !queue.contains(document.activeElement)) play.focus();
    },
    onStateChange(event) {
      if (event.target !== player) return;
      if (event.data === 1) {
        if (!foreground) event.target.pauseVideo();
        else {
          showNotice("");
          if (expandOnPlay) {
            expandOnPlay = false;
            setExpanded(true);
          }
        }
      }
      syncQueue();
      setControls();
    },
    onError(event) {
      if (event.target !== player) return;
      clearTimeout(loadingTimer);
      syncQueue();
      const message = [100, 101, 150].includes(event.data)
        ? "This video is unavailable in the embedded player. Select another video or open the playlist in YouTube."
        : "YouTube could not play this playlist here. Try opening it in YouTube.";
      setExpanded(false);
      showNotice(message, true);
    },
    onAutoplayBlocked(event) {
      if (event.target === player) {
        setExpanded(false);
        showNotice("Press Play to start the playlist.");
      }
    }
  }});
}

window.onYouTubeIframeAPIReady = createPlayer;

function loadPlaylist(input) {
  const id = playlistId(input);
  if (!id) {
    if (!native) showNotice("Enter a valid YouTube playlist link.");
    return false;
  }
  if (id === playlist && player && ready) {
    play.focus();
    return true;
  }
  playlist = id;
  ready = false;
  selectedIndex = -1;
  queueIds = [];
  resumePlayback = false;
  expandOnPlay = true;
  setExpanded(false);
  renderQueue([]);
  nowPlaying.hidden = true;
  queueEmpty.textContent = "Loading playlist…";
  empty.hidden = true;
  embed.hidden = false;
  controls.hidden = false;
  volumeControls.hidden = false;
  showNotice("Loading the YouTube player…");
  setControls();
  try { localStorage.setItem("playlist-loop", id); } catch (error) { /* The current session still works. */ }
  clearTimeout(loadingTimer);
  loadingTimer = setTimeout(() => {
    if (!ready || !queueIds.length) {
      queueEmpty.textContent = "The playlist is unavailable here.";
      showNotice("Check the connection and the playlist’s visibility, or open it in YouTube.", true);
    }
  }, 14000);
  if (window.YT && window.YT.Player) {
    createPlayer();
  } else if (!apiScript) {
    apiScript = document.createElement("script");
    apiScript.src = "https://www.youtube.com/iframe_api";
    apiScript.onerror = () => {
      apiScript.remove();
      apiScript = null;
      showNotice("Could not reach YouTube. Check the connection and try again.", true);
    };
    document.head.append(apiScript);
  }
  return true;
}
window.playlistLoad = loadPlaylist;

function changePlaylist() {
  if (native) {
    location.assign("/edit?list=" + encodeURIComponent(playlist));
  } else {
    const value = window.prompt("YouTube playlist link", playlist ? "https://www.youtube.com/playlist?list=" + playlist : "");
    if (value !== null) loadPlaylist(value);
  }
}

function setExpanded(expanded) {
  layout.classList.toggle("expanded", expanded);
  topbar.inert = expanded;
}

function showQueue() {
  setExpanded(false);
  (list.querySelector("[aria-current]") || list.querySelector("button") || play).focus();
}
window.playlistBack = () => {
  if (!layout.classList.contains("expanded")) return false;
  showQueue();
  return true;
};

function handleAction(action) {
  switch (action) {
    case "edit": changePlaylist(); return;
    case "youtube":
      location.assign("https://www.youtube.com/playlist?list=" + encodeURIComponent(playlist));
      return;
    case "expand": setExpanded(true); return;
  }
  if (!ready) return;
  switch (action) {
    case "play":
      if ([1, 3].includes(player.getPlayerState())) player.pauseVideo();
      else player.playVideo();
      break;
    case "previous": player.previousVideo(); break;
    case "next": player.nextVideo(); break;
    case "resume": player.playVideo(); break;
    case "pause": player.pauseVideo(); break;
    case "volume-down":
    case "volume-up":
    case "mute":
      if (action === "mute") muted = !muted;
      else volume = Math.min(100, Math.max(0, volume + (action === "volume-up" ? 10 : -10)));
      applyVolume();
      try { localStorage.setItem("playlist-audio", JSON.stringify({ volume, muted })); } catch (error) { /* Settings still work for this session. */ }
      break;
  }
}

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.action) handleAction(button.dataset.action);
  else if (ready && button.matches("[data-video-index]")) {
    player.playVideoAt(Number(button.dataset.videoIndex));
    setExpanded(true);
  }
});

function moveFocus(current, key) {
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  const direction = key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
  const box = current.getBoundingClientRect();
  let best = null;
  let bestScore = Infinity;
  for (const button of document.querySelectorAll("button:not(:disabled)")) {
    if (!button.getClientRects().length || button === current) continue;
    const rect = button.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - box.left - box.width / 2;
    const dy = rect.top + rect.height / 2 - box.top - box.height / 2;
    const forward = (horizontal ? dx : dy) * direction;
    const sideways = Math.abs(horizontal ? dy : dx);
    const score = forward + sideways * 3;
    if (forward > 2 && score < bestScore) {
      best = button;
      bestScore = score;
    }
  }
  if (best) best.focus();
}

const mediaActions = {
  MediaPlayPause: "play", MediaPlay: "resume", MediaPause: "pause",
  MediaTrackNext: "next", MediaTrackPrevious: "previous",
  AudioVolumeDown: "volume-down", AudioVolumeUp: "volume-up", AudioVolumeMute: "mute"
};
function remoteKey(key, repeat) {
  const current = document.activeElement;
  if (mediaActions[key]) {
    if (!repeat || key === "AudioVolumeUp" || key === "AudioVolumeDown") handleAction(mediaActions[key]);
    return true;
  }
  if (key === "Escape") return window.playlistBack();
  if (layout.classList.contains("expanded") && ["Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
    if (!repeat) showQueue();
    return true;
  }
  if (key === "Enter" || key === " ") {
    if (!repeat && current.matches("button:not(:disabled)")) current.click();
    return current.matches("button:not(:disabled)");
  }
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) return false;
  if (!current.matches("button")) {
    (playlist ? document.querySelector("#change") : firstOpen).focus();
  } else if (current.matches("[data-video-index]") && ["ArrowUp", "ArrowDown"].includes(key)) {
    const index = Number(current.dataset.videoIndex) + (key === "ArrowUp" ? -1 : 1);
    const target = list.querySelector('[data-video-index="' + index + '"]');
    if (target) target.focus();
    else if (index < 0) document.querySelector("#change").focus();
  } else if (current === expand && key === "ArrowRight" && queueIds.length) {
    (list.querySelector("[aria-current]") || list.querySelector("button")).focus();
  } else {
    moveFocus(current, key);
  }
  return true;
}
window.playlistKey = remoteKey;
document.addEventListener("keydown", event => {
  if (remoteKey(event.key, event.repeat)) event.preventDefault();
});

window.playlistSetForeground = active => {
  foreground = active;
  if (!ready) return;
  if (!active) {
    resumePlayback = [1, 3].includes(player.getPlayerState());
    player.pauseVideo();
  } else if (resumePlayback) {
    resumePlayback = false;
    player.playVideo();
  }
};

setInterval(() => {
  if (foreground) syncQueue();
}, 1000);

let saved = "";
try {
  saved = localStorage.getItem("playlist-loop") || "";
  const audio = JSON.parse(localStorage.getItem("playlist-audio"));
  if (audio && Number.isInteger(audio.volume) && audio.volume >= 0 && audio.volume <= 100) {
    volume = audio.volume;
    muted = audio.muted === true;
  }
} catch (error) { /* Defaults are available when storage cannot be read. */ }
applyVolume();
if (!saved || !loadPlaylist(saved)) firstOpen.focus();
