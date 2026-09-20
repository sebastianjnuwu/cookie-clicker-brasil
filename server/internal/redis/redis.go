package redis

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"log"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/config"
)

const (
	onlineKey   = "cookie:online"
	clientsKey  = "cookie:clients"
	ttl         = 90 * time.Second
	cleanupTick = 20 * time.Second
)

type Client struct {
	rdb *redis.Client
}

/** New conecta no Redis (fala se o ping falhar). */
func New(cfg config.Config) (*Client, error) {
	rdb := redis.NewClient(&redis.Options{
		Addr:     cfg.RedisAddr,
		Password: cfg.RedisPassword,
		DB:       cfg.RedisDB,
	})

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := rdb.Ping(ctx).Err(); err != nil {
		return nil, err
	}

	return &Client{rdb: rdb}, nil
}

/** Close fecha a conexão. */
func (c *Client) Close() error {
	return c.rdb.Close()
}

// Inner expõe o cliente go-redis (ex.: store de salas).
func (c *Client) Inner() *redis.Client {
	return c.rdb
}

/** OnlineCount conta as conexões vivas. */
func (c *Client) OnlineCount(ctx context.Context) (int64, error) {
	return c.rdb.SCard(ctx, onlineKey).Result()
}

func (c *Client) RegisterConnection(ctx context.Context, id string) error {
	return c.rdb.SAdd(ctx, clientsKey, id).Err()
}

func (c *Client) UnregisterConnection(ctx context.Context, id string) error {
	return c.rdb.SRem(ctx, clientsKey, id).Err()
}

func (c *Client) TouchConnection(ctx context.Context, id string) error {
	return c.rdb.SAdd(ctx, onlineKey, id).Err()
}

func (c *Client) DropConnection(ctx context.Context, id string) error {
	return c.rdb.SRem(ctx, onlineKey, id).Err()
}

func (c *Client) CleanupLoop(ctx context.Context) {
	ticker := time.NewTicker(cleanupTick)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			c.syncOnlineSet(ctx)
		}
	}
}

func (c *Client) syncOnlineSet(ctx context.Context) {
	clients, err := c.rdb.SMembers(ctx, clientsKey).Result()
	if err != nil {
		log.Printf("redis: failed to read clients set: %v", err)
		return
	}

	for _, id := range clients {
		if err := c.rdb.SAdd(ctx, onlineKey, id).Err(); err != nil {
			log.Printf("redis: failed to touch %s online: %v", id, err)
		}
	}

	if len(clients) == 0 {
		if err := c.rdb.Del(ctx, onlineKey).Err(); err != nil {
			log.Printf("redis: failed to clear online set: %v", err)
		}
	}
}

func NewID() string {
	b := make([]byte, 12)
	if _, err := rand.Read(b); err != nil {
		return time.Now().Format("150405.000")
	}
	return base64.RawURLEncoding.EncodeToString(b)
}