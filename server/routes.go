package main

import (
	"log"
	"net/http"

	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/ws"
)

func Routes(server *ws.Server) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("/", server.HomeHandler)
	mux.HandleFunc("/health", server.HealthHandler)
	mux.HandleFunc("/ws", server.WsHandler)

	return logMiddleware(mux)
}

func logMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r)
		log.Printf("http: %s %s", r.Method, r.URL.Path)
	})
}