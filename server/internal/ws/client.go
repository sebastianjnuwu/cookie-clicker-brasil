package ws

import (
	"context"
	"log"
	"time"

	"github.com/gorilla/websocket"

	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/config"
)

type Client struct {
	ID      string
	Hub     *Hub
	connect *websocket.Conn
	send    chan Message

	readTimeout  time.Duration
	writeTimeout time.Duration
	heartbeat    time.Duration

	onMessage func(msg Message)
}

/** NewClient cria a conexão com timeouts vindos do config. */
func NewClient(
	id string,
	hub *Hub,
	conn *websocket.Conn,
	cfg config.Config,
) *Client {
	return &Client{
		ID:           id,
		Hub:          hub,
		connect:      conn,
		send:         make(chan Message, 64),
		readTimeout:  cfg.ReadTimeout,
		writeTimeout: cfg.WriteTimeout,
		heartbeat:    cfg.HeartbeatPeriod,
	}
}

// OnMessage registra o despachante de mensagens (ex.: "room:join").
func (c *Client) OnMessage(handler func(msg Message)) {
	c.onMessage = handler
}

/** Send enfileira sem bloquear (descarta se a fila lotar). */
func (c *Client) Send(message Message) {
	select {
	case c.send <- message:
	default:
	}
}

/** Run liga as bombas de leitura/escrita até cair a conexão. */
func (c *Client) Run(ctx context.Context) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	go c.writePump(ctx)

	c.readPump(cancel)
}

func (c *Client) writePump(ctx context.Context) {
	ticker := time.NewTicker(c.heartbeat)
	defer func() {
		ticker.Stop()
		_ = c.connect.Close()
		c.Hub.unregister <- c
	}()

	for {
		select {
		case <-ctx.Done():
			return
		case message := <-c.send:
			_ = c.connect.SetWriteDeadline(time.Now().Add(c.writeTimeout))
			if err := c.connect.WriteJSON(message); err != nil {
				return
			}
		case <-ticker.C:
			_ = c.connect.SetWriteDeadline(time.Now().Add(c.writeTimeout))
			if err := c.connect.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func (c *Client) readPump(stop context.CancelFunc) {
	defer func() {
		stop()
		_ = c.connect.Close()
	}()

	c.connect.SetReadLimit(4096)
	c.connect.SetPongHandler(func(string) error {
		return c.connect.SetReadDeadline(time.Now().Add(c.readTimeout))
	})

	for {
		_ = c.connect.SetReadDeadline(time.Now().Add(c.readTimeout))

		var message Message
		if err := c.connect.ReadJSON(&message); err != nil {
			if websocket.IsUnexpectedCloseError(
				err,
				websocket.CloseGoingAway,
				websocket.CloseAbnormalClosure,
				websocket.CloseNormalClosure,
			) {
				log.Printf("ws: client %s read error: %v", c.ID, err)
			}
			return
		}

		switch message.Type {
		case "ping":
			c.Send(Message{Type: "pong"})
		default:
			if c.onMessage != nil {
				c.onMessage(message)
			} else {
				log.Printf("ws: client %s sent unknown message type %q", c.ID, message.Type)
			}
		}
	}
}