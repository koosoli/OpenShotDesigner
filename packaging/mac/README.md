# macOS double-click package (local trial build)

- `launcher.sh` becomes `OpenShotDesigner.app/Contents/MacOS/OpenShotDesigner`.
  It starts the bundled Go server on port 3000, or reopens the tab if the
  same version is already running. If an older package's server still holds
  port 3000, the launcher stops it first (merged stop logic) — there is no
  separate stop script.
- `server.go` is the zero-dependency local server (static files + SPA
  fallback). Build for both Mac architectures:
  `GOOS=darwin GOARCH=arm64 go build -o server-arm64 server.go`
  `GOOS=darwin GOARCH=amd64 go build -o server-amd64 server.go`
- `heartbeat.js` is injected into the packaged `index.html`. Closing the
  browser tab sends `/__close`; the server exits after a 4s grace period
  (a reload heartbeat cancels it). Fallback: 10s after the last heartbeat.
