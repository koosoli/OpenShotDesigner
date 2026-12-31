// OpenShotDesigner local server: static files + SPA fallback, no dependencies.
// Auto-stop: closing the tab sends /__close (see app/heartbeat.js) and the
// server exits after a 4s grace period (a reload heartbeat cancels it).
// Fallback: 10s after last heartbeat, or 180s after start if none arrives.
// No separate stop script is needed.
package main

import (
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const (
	port             = "127.0.0.1:3000"
	heartbeatTimeout = 10 * time.Second
	closeGrace       = 4 * time.Second
	startupGrace     = 180 * time.Second
)

var (
	startedAt     = time.Now()
	mu            sync.Mutex
	lastHeartbeat time.Time
	haveHeartbeat bool
	closeAt       time.Time
	root          string
)

func watchdog() {
	for {
		time.Sleep(time.Second)
		mu.Lock()
		last, have, closeAt := lastHeartbeat, haveHeartbeat, closeAt
		mu.Unlock()
		if !closeAt.IsZero() && time.Now().After(closeAt) {
			os.Exit(0)
		}
		if !have {
			if time.Since(startedAt) > startupGrace {
				os.Exit(0)
			}
		} else if time.Since(last) > heartbeatTimeout {
			os.Exit(0)
		}
	}
}

func heartbeat(w http.ResponseWriter, r *http.Request) {
	io.Copy(io.Discard, r.Body)
	mu.Lock()
	lastHeartbeat = time.Now()
	haveHeartbeat = true
	closeAt = time.Time{} // a live tab (e.g. after reload) cancels auto-stop
	mu.Unlock()
	w.Header().Set("Content-Type", "text/plain")
	w.Header().Set("Cache-Control", "no-store")
	io.WriteString(w, "ok")
}

// closeTab is called via sendBeacon when the tab closes: schedule exit
// after a short grace period so a reload does not kill the server.
func closeTab(w http.ResponseWriter, r *http.Request) {
	io.Copy(io.Discard, r.Body)
	mu.Lock()
	closeAt = time.Now().Add(closeGrace)
	mu.Unlock()
	w.Header().Set("Content-Type", "text/plain")
	w.Header().Set("Cache-Control", "no-store")
	io.WriteString(w, "closing")
}

// reloadScript answers a request for a hashed chunk from a previous
// build (stale cached shell): running it reloads onto the current shell
// instead of leaving a blank page. Guarded against reload loops.
const reloadScript = `(function(){try{if(sessionStorage.getItem('osd-chunk-reload'))return;` +
	`sessionStorage.setItem('osd-chunk-reload','1');}catch(e){}` +
	`var u=new URL(location.href);u.searchParams.set('v',Date.now().toString(36));` +
	`location.replace(u.toString());})();`

func handler(w http.ResponseWriter, r *http.Request) {
	p := path.Clean("/" + r.URL.Path)
	if p == "/__heartbeat" {
		heartbeat(w, r)
		return
	}
	if p == "/__close" {
		closeTab(w, r)
		return
	}
	if p == "/__version" {
		version := "dev"
		if data, err := os.ReadFile(filepath.Join(filepath.Dir(root), "version.txt")); err == nil {
			version = strings.TrimSpace(string(data))
		}
		w.Header().Set("Content-Type", "text/plain")
		w.Header().Set("Cache-Control", "no-store")
		io.WriteString(w, version)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.NotFound(w, r)
		return
	}
	fsPath := filepath.Join(root, filepath.FromSlash(p))
	if info, err := os.Stat(fsPath); err != nil || info.IsDir() {
		if err == nil && info.IsDir() && p == "/" {
			fsPath = filepath.Join(root, "index.html")
		} else if !strings.Contains(path.Base(p), ".") {
			// SPA fallback for navigation paths; missing files 404 honestly.
			fsPath = filepath.Join(root, "index.html")
		} else if strings.HasSuffix(p, ".js") || strings.HasSuffix(p, ".mjs") {
			// Missing hashed chunk = stale shell from a previous package.
			w.Header().Set("Content-Type", "text/javascript")
			w.Header().Set("Cache-Control", "no-store")
			io.WriteString(w, reloadScript)
			return
		} else {
			http.NotFound(w, r)
			return
		}
	}
	// Package files carry normalized (1980) timestamps, so heuristic HTTP
	// caching would keep an old shell for years. The shell and service
	// worker must always revalidate; hashed assets may cache forever.
	base := path.Base(fsPath)
	switch {
	case base == "index.html" || base == "sw.js" || base == "heartbeat.js":
		w.Header().Set("Cache-Control", "no-store")
	case strings.HasPrefix(p, "/assets/"):
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	default:
		w.Header().Set("Cache-Control", "no-cache")
	}
	http.ServeFile(w, r, fsPath)
}

func main() {
	exe, err := os.Executable()
	if err != nil {
		os.Exit(1)
	}
	root = filepath.Join(filepath.Dir(exe), "app")
	if len(os.Args) > 1 { // optional root override for testing
		root = os.Args[1]
	}
	go watchdog()
	srv := &http.Server{Addr: port, Handler: http.HandlerFunc(handler)}
	if err := srv.ListenAndServe(); err != nil {
		os.Exit(1)
	}
}
