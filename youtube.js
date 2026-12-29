(() => {
  const layoutAttribute = "data-quiet-theater";
  const disabledAttribute = "data-quiet-theater-disabled";
  const subscriptionsPath = "/feed/subscriptions";
  const watchSelector = "ytd-watch-flexy:not([hidden]), ytd-watch-grid:not([hidden])";
  const playerWaitMs = 10_000;

  let enabled;
  let redirectingToSubscriptions = false;
  let videoId = null;
  let playerWait = 0;

  // Watch for delayed player controls only while there is a video to set up.
  const playerObserver = new MutationObserver(updatePage);

  function stopWaitingForPlayer() {
    playerObserver.disconnect();
    clearTimeout(playerWait);
    playerWait = 0;
  }

  function enterTheaterMode() {
    const watch = Array.from(document.querySelectorAll(watchSelector)).find((page) => {
      const displayedVideo = page.getAttribute("video-id");
      return !displayedVideo || displayedVideo === videoId;
    });
    if (!watch) return;

    const player = watch.querySelector("#movie_player");
    if (!player) return;

    if (
      watch.matches("[theater], [fullscreen], ytd-watch-grid[full-bleed-player]") ||
      player.classList.contains("ytp-fullscreen") ||
      document.fullscreenElement
    ) {
      stopWaitingForPlayer();
      return;
    }

    const theaterButton = player.querySelector(
      "button.ytp-size-button:not([disabled]):not([aria-disabled='true']):not([hidden])",
    );
    if (!theaterButton) return;

    // Once the video opens, the native Theater button stays under the viewer's control.
    stopWaitingForPlayer();
    theaterButton.click();
  }

  function updatePage() {
    const root = document.documentElement;
    if (!root) return;

    const url = new URL(location.href);
    const isHome = url.pathname === "/";
    const nextVideo = enabled && url.pathname === "/watch" ? url.searchParams.get("v") : null;
    const layout = nextVideo ? "watch" : enabled !== false && isHome ? "home" : null;

    root.toggleAttribute(disabledAttribute, enabled === false);
    if (layout) {
      if (root.getAttribute(layoutAttribute) !== layout) {
        root.setAttribute(layoutAttribute, layout);
      }
    } else {
      root.removeAttribute(layoutAttribute);
    }

    if (nextVideo !== videoId) {
      stopWaitingForPlayer();
      videoId = nextVideo;

      if (videoId) {
        playerObserver.observe(root, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["video-id", "hidden", "theater", "fullscreen", "disabled", "aria-disabled"],
        });
        playerWait = setTimeout(stopWaitingForPlayer, playerWaitMs);
      }
    }

    if (playerWait) enterTheaterMode();

    if (!enabled || !isHome) {
      redirectingToSubscriptions = false;
    } else if (!redirectingToSubscriptions) {
      redirectingToSubscriptions = true;
      // Replace Home in history so Back does not bounce through the redirect.
      location.replace(subscriptionsPath);
    }
  }

  function setEnabled(value) {
    enabled = value !== false;
    updatePage();
  }

  // YouTube usually changes videos without loading a new document.
  window.navigation?.addEventListener("currententrychange", updatePage);
  window.addEventListener("popstate", updatePage);
  window.addEventListener("pageshow", updatePage);
  document.addEventListener("DOMContentLoaded", updatePage, { once: true });
  document.addEventListener("yt-navigate-finish", updatePage);
  document.addEventListener("yt-page-data-updated", updatePage);

  let settingChanged = false;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.enabled) return;
    settingChanged = true;
    setEnabled(changes.enabled.newValue);
  });

  updatePage();

  chrome.storage.local.get({ enabled: true }).then(({ enabled: savedEnabled }) => {
    if (!settingChanged) setEnabled(savedEnabled);
  }).catch(() => {});
})();
