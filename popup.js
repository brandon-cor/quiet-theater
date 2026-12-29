const toggle = document.querySelector("#focus-enabled");
const control = document.querySelector(".control");
const status = document.querySelector("#focus-status");
const error = document.querySelector("#save-error");

let enabled = true;
let settingChanged = false;

function renderEnabled(value) {
  enabled = value !== false;
  toggle.checked = enabled;
  control.dataset.state = enabled ? "on" : "off";
  status.textContent = enabled ? "Active on YouTube" : "Paused";
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.enabled) return;
  settingChanged = true;
  renderEnabled(changes.enabled.newValue);
});

chrome.storage.local.get({ enabled: true }).then(({ enabled: savedEnabled }) => {
  if (!settingChanged) renderEnabled(savedEnabled);
  toggle.disabled = false;
}).catch(() => {
  status.textContent = "Settings unavailable";
});

toggle.addEventListener("change", async () => {
  const targetState = toggle.checked;
  error.hidden = true;
  toggle.disabled = true;

  try {
    await chrome.storage.local.set({ enabled: targetState });
    renderEnabled(targetState);
  } catch {
    renderEnabled(enabled);
    error.textContent = "Couldn’t save your setting. Try again.";
    error.hidden = false;
  } finally {
    toggle.disabled = false;
  }
});
