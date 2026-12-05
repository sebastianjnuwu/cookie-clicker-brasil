package main

import (
	"context"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/config"
	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/redis"
	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/ws"
)

func main() {
	cfg := config.Load()

	flag.StringVar(&cfg.RedisAddr, "redis", cfg.RedisAddr, "redis address")
	flag.Parse()

	rdb, err := redis.New(cfg)
	if err != nil {
		log.Fatalf("failed to connect to redis at %s: %v", cfg.RedisAddr, err)
	}
	defer rdb.Close()

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	go rdb.CleanupLoop(ctx)

	server := ws.NewServer(cfg, rdb, nil)
	go server.Hub.Run()
	go server.Rooms.CleanupLoop(ctx, 20*time.Second)

	httpServer := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      Routes(server),
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
	}

	go func() {
		log.Printf("server listening on :%s", cfg.Port)
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	log.Println("shutting down...")
	cancel()

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutdownCancel()
	_ = httpServer.Shutdown(shutdownCtx)

	log.Println("server stopped")
}