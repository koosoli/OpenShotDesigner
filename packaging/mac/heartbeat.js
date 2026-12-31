// Injected into the packaged index.html by the Mac launcher (see README.md).
// Heartbeats keep the local server alive; closing the tab sends /__close so
// the server stops itself. A reload heartbeat cancels the pending stop.
(function () {
  function beat() {
    try {
      window.fetch('/__heartbeat', { method: 'POST', keepalive: true }).catch(function () {
        // Server already gone; nothing to keep alive.
      });
    } catch {
      // Same: a failed heartbeat must never break the app.
    }
  }
  beat();
  window.setInterval(beat, 3000);
  window.addEventListener('pageshow', beat);
  window.addEventListener('pagehide', function () {
    try {
      if (window.navigator.sendBeacon) {
        window.navigator.sendBeacon('/__close');
      } else {
        window.fetch('/__close', { method: 'POST', keepalive: true }).catch(function () {
          // Tab is closing anyway.
        });
      }
    } catch {
      // Tab is closing anyway.
    }
  });
})();
