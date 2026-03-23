document.addEventListener("DOMContentLoaded", () => {
  console.log("popup ready");

  const button = document.getElementById("connect");
  const leaveButton = document.getElementById("leave");
  const roomInput = document.getElementById("room");
  const connectView = document.getElementById("connectView");
  const connectedView = document.getElementById("connectedView");
  const connectedRoom = document.getElementById("connectedRoom");
  let activeTabId = null;

  if (!button) {
    console.error("connect button not found");
    return;
  }

  console.log("button found");

  function showConnectView() {
    connectView.classList.remove("hidden");
    connectedView.classList.add("hidden");
  }

  function showConnectedView(roomId) {
    connectedRoom.textContent = roomId;
    connectView.classList.add("hidden");
    connectedView.classList.remove("hidden");
  }

  async function initializeView() {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!tab || typeof tab.id !== "number") {
      showConnectView();
      return;
    }

    activeTabId = String(tab.id);

    chrome.storage.local.get(["connections"], (result) => {
      const connections = result.connections || {};
      const savedRoomId = connections[activeTabId];

      if (savedRoomId) {
        showConnectedView(savedRoomId);
        return;
      }

      showConnectView();
    });
  }

  initializeView();

  button.onclick = async () => {
    console.log("BUTTON CLICKED");

    const room = roomInput ? roomInput.value.trim() : "";
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Connecting...";

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (tab && typeof tab.id === "number") {
      activeTabId = String(tab.id);
      chrome.tabs.sendMessage(tab.id, {
        type: "connect",
        room,
      });
    }

    chrome.storage.local.get(["connections"], (result) => {
      const connections = result.connections || {};

      if (activeTabId) {
        connections[activeTabId] = room;
      }

      chrome.storage.local.set({
        connections,
      }, () => {
        showConnectedView(room);
      });
    });

    window.setTimeout(() => {
      button.disabled = false;
      button.textContent = originalText;
    }, 2000);
  };

  leaveButton.onclick = async () => {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (tab && typeof tab.id === "number") {
      activeTabId = String(tab.id);
      chrome.tabs.sendMessage(tab.id, {
        type: "disconnect",
      });
    }

    chrome.storage.local.get(["connections"], (result) => {
      const connections = result.connections || {};

      if (activeTabId && connections[activeTabId]) {
        delete connections[activeTabId];
      }

      chrome.storage.local.set({
        connections,
      }, () => {
        if (roomInput) {
          roomInput.value = "";
        }
        showConnectView();
      });
    });
  };
});
