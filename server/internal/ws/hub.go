package ws

import (
	"log"
	"sync"
)

type Message struct {
	Type string `json:"type"`
	Data any    `json:"data,omitempty"`
}

type Hub struct {
	mu          sync.RWMutex
	clients     map[*Client]struct{}
	register    chan *Client
	unregister  chan *Client
	broadcast   chan Message
	onConnect   func(client *Client)
	onDisconnect func(client *Client)
}

/** NewHub cria o hub de conexões. */
func NewHub(onConnect, onDisconnect func(*Client)) *Hub {
	return &Hub{
		clients:      make(map[*Client]struct{}),
		register:     make(chan *Client),
		unregister:   make(chan *Client),
		broadcast:    make(chan Message, 64),
		onConnect:    onConnect,
		onDisconnect: onDisconnect,
	}
}

/** Run despacha register/unregister/broadcast (rode em goroutine). */
func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = struct{}{}
			h.mu.Unlock()
			if h.onConnect != nil {
				h.onConnect(client)
			}
			log.Printf("ws: client %s connected (total %d)", client.ID, h.Count())

		case client := <-h.unregister:
			if _, ok := h.clients[client]; ok {
				h.mu.Lock()
				delete(h.clients, client)
				h.mu.Unlock()
				if h.onDisconnect != nil {
					h.onDisconnect(client)
				}
				log.Printf("ws: client %s disconnected (total %d)", client.ID, h.Count())
			}

		case message := <-h.broadcast:
			h.mu.RLock()
			for client := range h.clients {
				select {
				case client.send <- message:
				default:
					client.connect.Close()
				}
			}
			h.mu.RUnlock()
		}
	}
}

/** Count devolve as conexões ativas. */
func (h *Hub) Count() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients)
}

/** Broadcast envia a mensagem para todas as conexões. */
func (h *Hub) Broadcast(message Message) {
	select {
	case h.broadcast <- message:
	default:
		log.Printf("ws: broadcast channel full, dropping message %q", message.Type)
	}
}

// SendToIDs envia para conexões específicas (ex.: membros da sala).
func (h *Hub) SendToIDs(ids []string, message Message) {
	if len(ids) == 0 {
		return
	}
	want := make(map[string]struct{}, len(ids))
	for _, id := range ids {
		want[id] = struct{}{}
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for client := range h.clients {
		if _, ok := want[client.ID]; !ok {
			continue
		}
		select {
		case client.send <- message:
		default:
		}
	}
}