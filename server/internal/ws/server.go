package ws

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/gorilla/websocket"

	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/config"
	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/redis"
	"github.com/sebastianjnuwu/cookie-clicker-brasil/server/internal/room"
)

var baseUpgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
}

/**
 * checkOrigin valida a origem do WS contra a allowlist.
 * Lista vazia = qualquer origem (só dev). WebView do APK manda
 * `http://localhost` (Android) ou `capacitor://localhost` (iOS).
 */
func (s *Server) checkOrigin(r *http.Request) bool {
	if len(s.Config.AllowedOrigins) == 0 {
		return true
	}
	origin := r.Header.Get("Origin")
	for _, allowed := range s.Config.AllowedOrigins {
		if origin == allowed {
			return true
		}
	}
	log.Printf("ws: origin %q rejeitada", origin)
	return false
}

/** withNow carimba ms do servidor (cliente corrige o relógio pro timer). */
func withNow(data map[string]any) map[string]any {
	data["now"] = time.Now().UnixMilli()
	return data
}

type Server struct {
	Hub     *Hub
	Config  config.Config
	Redis   *redis.Client
	Rooms   *room.Manager
	OnEvent func(ctx context.Context, client *Client, event string)
}

/** NewServer cria o servidor WS com o gerenciador de salas. */
func NewServer(cfg config.Config, rdb *redis.Client, onEvent func(context.Context, *Client, string)) *Server {
	s := &Server{
		Config:  cfg,
		Redis:   rdb,
		Rooms:   room.NewManager(rdb.Inner()),
		OnEvent: onEvent,
	}
	s.Hub = NewHub(
		func(client *Client) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			_ = rdb.RegisterConnection(ctx, client.ID)
			_ = rdb.TouchConnection(ctx, client.ID)
			online, _ := rdb.OnlineCount(ctx)
			client.Send(Message{
				Type: "welcome",
				Data: map[string]any{
					"id":     client.ID,
					"online": online,
				},
			})
			if s.OnEvent != nil {
				s.OnEvent(ctx, client, "connect")
			}
		},
		func(client *Client) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			_ = rdb.DropConnection(ctx, client.ID)
			_ = rdb.UnregisterConnection(ctx, client.ID)
			if affected, members, dissolved := s.Rooms.LeaveRoom(client.ID); affected != nil && !dissolved {
				s.Hub.SendToIDs(members, Message{
					Type: "room:update",
					Data: withNow(map[string]any{"room": affected}),
				})
			}
			if s.OnEvent != nil {
				s.OnEvent(ctx, client, "disconnect")
			}
		},
	)
	return s
}

/** HomeHandler responde o status básico em JSON. */
func (s *Server) HomeHandler(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/" {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"name":    "cookie-clicker-brasil server",
		"status":  "ok",
		"clients": s.Hub.Count(),
	})
}

/** HealthHandler responde saúde do servidor + Redis. */
func (s *Server) HealthHandler(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()

	online, err := s.Redis.OnlineCount(ctx)
	redisOK := err == nil

	status := "ok"
	if !redisOK {
		status = "degraded"
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"status": status,
		"redis":  redisOK,
		"online": online,
	})
}

/** WsHandler promove a conexão para WebSocket (?id= reaproveita o id). */
func (s *Server) WsHandler(w http.ResponseWriter, r *http.Request) {
	upgrader := baseUpgrader
	upgrader.CheckOrigin = s.checkOrigin
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	id := r.URL.Query().Get("id")
	if id == "" {
		id = redis.NewID()
	}

	client := NewClient(id, s.Hub, conn, s.Config)
	client.OnMessage(func(msg Message) {
		switch msg.Type {
		case "room:join":
			s.handleRoomJoin(client, msg.Data)
		case "room:start":
			s.handleRoomStart(client, msg.Data)
		case "room:reset":
			s.handleRoomReset(client, msg.Data)
		case "room:leave":
			s.handleRoomLeave(client)
		case "room:click":
			s.handleRoomClick(client, msg.Data)
		default:
			log.Printf("ws: client %s sent unknown message type %q", client.ID, msg.Type)
		}
	})
	s.Hub.register <- client

	client.Run(r.Context())
}

// handleRoomJoin valida e entra/cria sala, respondendo room:joined ou room:error.
func (s *Server) handleRoomJoin(client *Client, data any) {
	req := parseJoinRequest(data)
	joined, errCode := s.Rooms.Join(client.ID, req)
	if errCode != "" {
		log.Printf("ws: client %s room:join rejected (%s)", client.ID, errCode)
		client.Send(Message{
			Type: "room:error",
			Data: map[string]any{"code": errCode},
		})
		return
	}
	log.Printf("ws: client %s joined room %s as %q", client.ID, joined.Code, req.Nick)
	client.Send(Message{
		Type: "room:joined",
		Data: withNow(map[string]any{"room": joined}),
	})
	s.Hub.SendToIDs(s.Rooms.Members(joined.Code), Message{
		Type: "room:update",
		Data: withNow(map[string]any{"room": joined}),
	})
}

// handleRoomStart só o dono inicia, com 2+ online.
func (s *Server) handleRoomStart(client *Client, data any) {
	m, _ := data.(map[string]any)
	code := ""
	if m != nil {
		code, _ = m["code"].(string)
	}
	if code == "" {
		if r := s.Rooms.RoomOf(client.ID); r != nil {
			code = r.Code
		}
	}
	started, errCode := s.Rooms.Start(client.ID, code)
	if errCode != "" {
		log.Printf("ws: client %s room:start rejected (%s)", client.ID, errCode)
		client.Send(Message{
			Type: "room:error",
			Data: map[string]any{"code": errCode},
		})
		return
	}
	log.Printf("ws: client %s started room %s", client.ID, started.Code)
	s.Hub.SendToIDs(s.Rooms.Members(started.Code), Message{
		Type: "room:started",
		Data: withNow(map[string]any{"room": started}),
	})
	// Fim automático: tempo da sala esgotou.
	go s.scheduleFinish(started.Code, started.Time)
}

// scheduleFinish termina a partida quando o tempo acaba.
func (s *Server) scheduleFinish(code string, afterSeconds int) {
	if afterSeconds < 1 {
		return
	}
	select {
	case <-time.After(time.Duration(afterSeconds) * time.Second):
	}
	// Recupera o ponteiro atual para validar antes de finalizar.
	finished, members := s.Rooms.FinishByCode(code)
	if finished == nil {
		return
	}
	log.Printf("ws: room %s finished", code)
	s.Hub.SendToIDs(members, Message{
		Type: "room:finished",
		Data: withNow(map[string]any{"room": finished}),
	})
}

// handleRoomReset volta a sala terminada para a espera (continuar).
func (s *Server) handleRoomReset(client *Client, data any) {
	m, _ := data.(map[string]any)
	code := ""
	if m != nil {
		code, _ = m["code"].(string)
	}
	if code == "" {
		if r := s.Rooms.RoomOf(client.ID); r != nil {
			code = r.Code
		}
	}
	reset, errCode := s.Rooms.ResetToWaiting(client.ID, code)
	if errCode != "" {
		log.Printf("ws: client %s room:reset rejected (%s)", client.ID, errCode)
		client.Send(Message{
			Type: "room:error",
			Data: map[string]any{"code": errCode},
		})
		return
	}
	log.Printf("ws: client %s reset room %s to waiting", client.ID, reset.Code)
	s.Hub.SendToIDs(s.Rooms.Members(reset.Code), Message{
		Type: "room:update",
		Data: withNow(map[string]any{"room": reset}),
	})
}
// handleRoomClick soma cliques e devolve o total ao jogador.
func (s *Server) handleRoomClick(client *Client, data any) {
	m, _ := data.(map[string]any)
	count := 0
	if m != nil {
		count = intField(m, "count")
	}
	total, errCode := s.Rooms.Click(client.ID, count)
	if errCode != "" {
		log.Printf("ws: client %s room:click rejected (%s)", client.ID, errCode)
		client.Send(Message{
			Type: "room:error",
			Data: map[string]any{"code": errCode},
		})
		return
	}
	client.Send(Message{
		Type: "room:score",
		Data: map[string]any{"you": total},
	})
}

// handleRoomLeave saída explícita: avisa os restantes.
func (s *Server) handleRoomLeave(client *Client) {
	affected, members, dissolved := s.Rooms.LeaveRoom(client.ID)
	if affected == nil {
		client.Send(Message{Type: "room:left", Data: map[string]any{}})
		return
	}
	log.Printf("ws: client %s left room %s (dissolved=%v)", client.ID, affected.Code, dissolved)
	client.Send(Message{
		Type: "room:left",
		Data: map[string]any{"code": affected.Code},
	})
	if !dissolved {
		s.Hub.SendToIDs(members, Message{
			Type: "room:update",
			Data: withNow(map[string]any{"room": affected}),
		})
	}
}

func strField(data map[string]any, key string) string {
	if v, ok := data[key].(string); ok {
		return v
	}
	return ""
}

func intField(data map[string]any, key string) int {
	switch v := data[key].(type) {
	case float64:
		return int(v)
	case int:
		return v
	case int64:
		return int(v)
	default:
		return 0
	}
}

func parseJoinRequest(data any) room.JoinRequest {
	m, _ := data.(map[string]any)
	if m == nil {
		return room.JoinRequest{}
	}
	return room.JoinRequest{
		Mode:   strField(m, "mode"),
		Code:   strField(m, "code"),
		Time:   intField(m, "time"),
		Limit:  intField(m, "limit"),
		Public: m["public"] == true,
		Nick:   strField(m, "nick"),
		Avatar: strField(m, "avatar"),
	}
}