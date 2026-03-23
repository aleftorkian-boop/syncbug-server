let socket = null;
let video = null;
let roomId = "";
let applying = false;
let listenersAttached = false;
let listenersVideo = null;
let keyboardListenerAttached = false;
let statusBar = null;
let statusFadeTimeout = null;

function createStatusBar() {
  if (statusBar) return;

  statusBar = document.createElement("div");

  statusBar.style.position = "fixed";
  statusBar.style.bottom = "20px";
  statusBar.style.right = "20px";
  statusBar.style.background = "rgba(17,17,17,0.82)";
  statusBar.style.color = "#fff";
  statusBar.style.padding = "14px 16px";
  statusBar.style.borderRadius = "14px";
  statusBar.style.fontSize = "12px";
  statusBar.style.zIndex = "999999";
  statusBar.style.fontFamily = "Arial";
  statusBar.style.lineHeight = "1.5";
  statusBar.style.backdropFilter = "blur(10px)";
  statusBar.style.boxShadow = "0 10px 30px rgba(0,0,0,0.24)";
  statusBar.style.border = "1px solid rgba(255,255,255,0.08)";
  statusBar.style.maxWidth = "260px";
  statusBar.style.transition = "opacity 0.35s ease";
  statusBar.style.opacity = "0.96";

  statusBar.innerHTML = "<div style=\"font-size:13px; font-weight:700; margin-bottom:6px;\">SyncBug</div><div style=\"color:rgba(255,255,255,0.75);\">Connecting...</div>";

  document.body.appendChild(statusBar);
}

function updateStatus(info) {
  if (!statusBar) return;

  statusBar.style.opacity = "0.96";

  if (statusFadeTimeout) {
    window.clearTimeout(statusFadeTimeout);
  }

  statusFadeTimeout = window.setTimeout(() => {
    if (statusBar) {
      statusBar.style.opacity = "0.55";
    }
  }, 4000);

  statusBar.innerHTML = `
    <div style="font-size:13px; font-weight:700; margin-bottom:8px;">SyncBug</div>
    <div><b>Room:</b> ${info.room}</div>
    <div><b>Users:</b> ${info.count}</div>
    <div style="margin-top:4px; max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
      <b>Link:</b> ${info.link}
    </div>
  `;
}

function simulateSpace() {
  window.focus();

  const down = new KeyboardEvent("keydown", {
    key: " ",
    code: "Space",
    keyCode: 32,
    which: 32,
    bubbles: true
  });

  const up = new KeyboardEvent("keyup", {
    key: " ",
    code: "Space",
    keyCode: 32,
    which: 32,
    bubbles: true
  });

  window.dispatchEvent(down);
  window.dispatchEvent(up);

  console.log("Simulated space key");
}

function getVideo() {
  if (!video || !document.contains(video)) {
    video = document.querySelector("video");
  }

  return video;
}

function emitSync(type) {
  video = getVideo();

  if (!socket || !video || !roomId || applying) {
    return;
  }

  socket.emit("sync", {
    roomId,
    type,
    time: video.currentTime,
  });
}

function attachVideoListeners() {
  video = getVideo();

  if (!video || listenersAttached) {
    if (video && listenersVideo === video) {
      return;
    }

    if (!video) {
      return;
    }
  }

  if (listenersVideo === video) {
    return;
  }

  video.addEventListener("play", () => {
    emitSync("play");
  });

  video.addEventListener("pause", () => {
    emitSync("pause");
  });

  video.addEventListener("seeked", () => {
    emitSync("seek");
  });

  listenersAttached = true;
  listenersVideo = video;
}

function applySync(data) {
  video = getVideo();

  if (!data) {
    return;
  }

  if (data.type === "toggle") {
    if (video) {
      applying = true;

      if (video.paused) {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {});
        }
      } else {
        video.pause();
      }

      window.setTimeout(() => {
        applying = false;
      }, 100);
    } else {
      simulateSpace();
    }
    return;
  }

  if (!video || typeof data.time !== "number") {
    return;
  }

  applying = true;

  if (Math.abs(video.currentTime - data.time) > 0.5) {
    video.currentTime = data.time;
  }

  if (data.type === "play") {
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  } else if (data.type === "pause") {
    video.pause();
  }

  window.setTimeout(() => {
    applying = false;
  }, 100);
}

function connect(nextRoomId) {
  video = getVideo();
  roomId = nextRoomId;
  createStatusBar();

  updateStatus({
    room: roomId,
    count: 1,
    link: window.location.href
  });

  if (typeof io !== "function") {
    alert("Socket.IO failed to initialize.");
    return;
  }

  if (!socket) {
    socket = io("http://localhost:4000");

    socket.on("connect", () => {
      console.log("CONNECTED TO SERVER");
      if (roomId) {
        socket.emit("join", roomId);
      }
    });

    socket.on("sync", (data) => {
      applySync(data);
    });

    socket.on("roomInfo", (data) => {
      updateStatus({
        room: data.roomId,
        count: data.count,
        link: window.location.href
      });
    });
  }

  if (socket.connected) {
    console.log("CONNECTED TO SERVER");
    socket.emit("join", roomId);
  }

  attachVideoListeners();

  if (!keyboardListenerAttached) {
    document.addEventListener("keydown", (e) => {
      if (e.code !== "Space") {
        return;
      }

      const activeElement = document.activeElement;
      const tag = activeElement && activeElement.tagName ? activeElement.tagName : "";

      if (tag === "INPUT" || tag === "TEXTAREA") {
        return;
      }

      if (!socket || !roomId) {
        return;
      }

      if (video) {
        return;
      }

      socket.emit("sync", {
        roomId,
        type: "toggle",
      });
    });

    keyboardListenerAttached = true;
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "connect") {
    connect(msg.room);
  }

  if (msg && msg.type === "disconnect") {
    roomId = "";
    video = null;
    listenersVideo = null;
    listenersAttached = false;

    if (statusBar) {
      statusBar.remove();
      statusBar = null;
    }

    if (statusFadeTimeout) {
      window.clearTimeout(statusFadeTimeout);
      statusFadeTimeout = null;
    }

    if (socket) {
      socket.disconnect();
      socket = null;
    }
  }
});
