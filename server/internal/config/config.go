package config

import (
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Port            string
	RedisAddr       string
	RedisPassword   string
	RedisDB         int
	ReadTimeout     time.Duration
	WriteTimeout    time.Duration
	HeartbeatPeriod time.Duration
	MaxConnections  int
	// AllowedOrigins restringe a origem do WS (vazio = qualquer, só dev).
	AllowedOrigins []string
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func envIntOrDefault(key string, fallback int) int {
	if value := os.Getenv(key); value != "" {
		if parsed, err := strconv.Atoi(value); err == nil {
			return parsed
		}
	}
	return fallback
}

/** Load lê o config do ambiente com fallbacks. */
func Load() Config {
	return Config{
		Port:            envOrDefault("PORT", "3000"),
		RedisAddr:       envOrDefault("REDIS_ADDR", "localhost:6379"),
		RedisPassword:   os.Getenv("REDIS_PASSWORD"),
		RedisDB:         envIntOrDefault("REDIS_DB", 0),
		ReadTimeout:     time.Duration(envIntOrDefault("WS_READ_TIMEOUT_SECONDS", 60)) * time.Second,
		WriteTimeout:    time.Duration(envIntOrDefault("WS_WRITE_TIMEOUT_SECONDS", 60)) * time.Second,
		HeartbeatPeriod: time.Duration(envIntOrDefault("WS_HEARTBEAT_SECONDS", 30)) * time.Second,
		MaxConnections:  envIntOrDefault("MAX_CONNECTIONS", 10000),
		AllowedOrigins:  envList("ALLOWED_ORIGINS"),
	}
}

/** envList lê lista separada por vírgula (vazio = ausente). */
func envList(key string) []string {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return nil
	}
	var out []string
	for _, part := range strings.Split(raw, ",") {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}