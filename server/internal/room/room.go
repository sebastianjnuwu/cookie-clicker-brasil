package room

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"
)

// Estados da sala.
const (
	StateWaiting  = "waiting"
	StateInGame   = "in_game"
	StateFinished = "finished"
)

// Limites (espelham o cliente).
const (
	MinTime    = 10
	MaxTime    = 600
	MinPlayers = 2
	MaxPlayers = 50
	CodeLength = 6
	MinNick    = 3
	MaxNick    = 13
)

// Códigos de erro retornados em "room:error".
const (
	ErrNickRequired       = "NICK_REQUIRED"
	ErrNickInvalid        = "NICK_INVALID"
	ErrNickInRoom         = "NICK_IN_ROOM"
	ErrJoinInGame         = "JOIN_IN_GAME"
	ErrRoomNotFound       = "ROOM_NOT_FOUND"
	ErrRoomFull           = "ROOM_FULL"
	ErrRoomFinished       = "ROOM_STATE_ERROR_FINISHED"
	ErrInvalidRoomCode    = "INVALID_ROOM_CODE"
	ErrInvalidRoomTime    = "INVALID_ROOM_TIME"
	ErrInvalidPlayerLimit = "INVALID_PLAYER_LIMIT"
	ErrNoPublicRooms      = "NO_PUBLIC_ROOMS_AVAILABLE"
	ErrInvalidMode        = "INVALID_MODE"
	ErrNotRoomHost        = "NOT_ROOM_HOST"
	ErrNotEnoughPlayers   = "NOT_ENOUGH_PLAYERS"
	ErrInvalidCookies     = "INVALID_COOKIES"
)

// Anticheat simples: janela de 1s por jogador.
const (
	MaxClicksPerMessage = 50
	MaxClicksPerSecond  = 40
)

const codeAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

// Graça para reconectar antes de perder o lugar.
const ReconnectGrace = 60 * time.Second

// Sala abandonada (sem toque) é desfeita pelo sweep.
const AbandonedAfter = 30 * time.Minute

const (
	roomsSet = "cookie:rooms"
	opTimeout = 5 * time.Second
)

func roomKey(code string) string    { return "cookie:room:" + code }
func playersKey(code string) string { return "cookie:room:" + code + ":players" }
func clientKey(id string) string    { return "cookie:client:" + id }
func clickKey(id string, sec int64) string {
	return "cookie:click:" + id + ":" + strconv.FormatInt(sec, 10)
}

// Player é um jogador dentro da sala.
type Player struct {
	ClientID  string `json:"clientId"`
	Nick      string `json:"nick"`
	Avatar    string `json:"avatar,omitempty"`
	Score     int    `json:"score"`
	JoinedAt  int64  `json:"joinedAt"`
	Offline   bool   `json:"offline"`
	OfflineAt int64  `json:"-"`
}

// Room é uma sala multiplayer.
type Room struct {
	Code      string             `json:"code"`
	HostID    string             `json:"hostId"`
	Time      int                `json:"time"`
	Limit     int                `json:"limit"`
	Public    bool               `json:"public"`
	State     string             `json:"state"`
	Players   map[string]*Player `json:"players"`
	CreatedAt int64              `json:"createdAt"`
	// StartedAt é o início da partida (ms). Base do tempo restante.
	StartedAt int64 `json:"startedAt"`
}

// JoinRequest é o payload de "room:join".
type JoinRequest struct {
	Mode   string
	Code   string
	Time   int
	Limit  int
	Public bool
	Nick   string
	Avatar string
}

// Manager guarda TUDO no Redis (zero memória local).
type Manager struct {
	rdb *redis.Client
}

/** NewManager cria o gerenciador de salas sobre o Redis. */
func NewManager(rdb *redis.Client) *Manager {
	return &Manager{rdb: rdb}
}

func ctx() (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), opTimeout)
}

func newCode() string {
	b := make([]byte, CodeLength)
	if _, err := rand.Read(b); err != nil {
		return strings.Repeat("X", CodeLength)
	}
	for i := range b {
		b[i] = codeAlphabet[int(b[i])%len(codeAlphabet)]
	}
	return string(b)
}

func isValidNick(nick string) bool {
	if len(nick) < MinNick || len(nick) > MaxNick {
		return false
	}
	for _, c := range nick {
		if (c < 'A' || c > 'Z') && (c < 'a' || c > 'z') && (c < '0' || c > '9') {
			return false
		}
	}
	return true
}

func isValidCode(code string) bool {
	if len(code) != CodeLength {
		return false
	}
	for _, c := range code {
		if (c < 'A' || c > 'Z') && (c < '0' || c > '9') {
			return false
		}
	}
	return true
}

// validateNick retorna o código de erro ou "" se ok.
func validateNick(nick string) string {
	if strings.TrimSpace(nick) == "" {
		return ErrNickRequired
	}
	if !isValidNick(nick) {
		return ErrNickInvalid
	}
	return ""
}

func atoi(s string) int {
	n, _ := strconv.Atoi(s)
	return n
}

func atoi64(s string) int64 {
	n, _ := strconv.ParseInt(s, 10, 64)
	return n
}

func atob(s string) bool { return s == "1" || strings.EqualFold(s, "true") }

func loadRoom(rdb *redis.Client, c context.Context, code string) (*Room, map[string]*Player, bool) {
	fields, err := rdb.HGetAll(c, roomKey(code)).Result()
	if err != nil || len(fields) == 0 {
		return nil, nil, false
	}
	r := &Room{
		Code:      code,
		HostID:    fields["host"],
		Time:      atoi(fields["time"]),
		Limit:     atoi(fields["limit"]),
		Public:    atob(fields["public"]),
		State:     fields["state"],
		CreatedAt: atoi64(fields["createdAt"]),
		StartedAt: atoi64(fields["startedAt"]),
		Players:   make(map[string]*Player),
	}
	raw, err := rdb.HGetAll(c, playersKey(code)).Result()
	if err != nil {
		return nil, nil, false
	}
	for id, js := range raw {
		var p Player
		if err := json.Unmarshal([]byte(js), &p); err != nil {
			continue
		}
		cp := p
		r.Players[id] = &cp
	}
	return r, r.Players, true
}

func saveRoom(rdb *redis.Client, c context.Context, r *Room) error {
	now := strconv.FormatInt(time.Now().UnixMilli(), 10)
	_, err := rdb.HSet(c, roomKey(r.Code), map[string]any{
		"host":      r.HostID,
		"time":      r.Time,
		"limit":     r.Limit,
		"public":    r.Public,
		"state":     r.State,
		"createdAt": r.CreatedAt,
		"startedAt": r.StartedAt,
		"updatedAt": now,
	}).Result()
	return err
}

func savePlayer(rdb *redis.Client, c context.Context, code string, p *Player) error {
	js, err := json.Marshal(p)
	if err != nil {
		return err
	}
	return rdb.HSet(c, playersKey(code), p.ClientID, js).Err()
}

func transferHost(players map[string]*Player, current string) string {
	var oldest *Player
	for _, p := range players {
		if p.Offline {
			continue
		}
		if oldest == nil || p.JoinedAt < oldest.JoinedAt {
			oldest = p
		}
	}
	if oldest != nil {
		return oldest.ClientID
	}
	return current
}

// Join processa "room:join" e retorna a sala ou o código de erro.
func (m *Manager) Join(clientID string, req JoinRequest) (*Room, string) {
	if code := validateNick(req.Nick); code != "" {
		return nil, code
	}

	switch req.Mode {
	case "create":
		return m.create(clientID, req)
	case "join":
		return m.joinByCode(clientID, req)
	case "room_random":
		return m.joinRandom(clientID, req)
	default:
		return nil, ErrInvalidMode
	}
}

func (m *Manager) create(clientID string, req JoinRequest) (*Room, string) {
	if req.Time < MinTime || req.Time > MaxTime {
		return nil, ErrInvalidRoomTime
	}
	if req.Limit < MinPlayers || req.Limit > MaxPlayers {
		return nil, ErrInvalidPlayerLimit
	}

	c, cancel := ctx()
	defer cancel()

	// Sai da sala anterior, se houver.
	m.leaveLocked(c, clientID)

	code := newCode()
	for i := 0; i < 10; i++ {
		if exists, _ := m.rdb.Exists(c, roomKey(code)).Result(); exists == 0 {
			break
		}
		code = newCode()
	}

	now := time.Now().UnixMilli()
	r := &Room{
		Code:      code,
		HostID:    clientID,
		Time:      req.Time,
		Limit:     req.Limit,
		Public:    req.Public,
		State:     StateWaiting,
		Players:   make(map[string]*Player),
		CreatedAt: now,
	}
	r.Players[clientID] = &Player{
		ClientID: clientID,
		Nick:     req.Nick,
		Avatar:   req.Avatar,
		JoinedAt: now,
	}
	if err := saveRoom(m.rdb, c, r); err != nil {
		return nil, ErrRoomNotFound
	}
	if err := savePlayer(m.rdb, c, code, r.Players[clientID]); err != nil {
		return nil, ErrRoomNotFound
	}
	pipe := m.rdb.Pipeline()
	pipe.SAdd(c, roomsSet, code)
	pipe.Set(c, clientKey(clientID), code, 0)
	if _, err := pipe.Exec(c); err != nil {
		return nil, ErrRoomNotFound
	}
	return snapshot(r), ""
}

func (m *Manager) joinByCode(clientID string, req JoinRequest) (*Room, string) {
	code := strings.ToUpper(strings.TrimSpace(req.Code))
	if !isValidCode(code) {
		return nil, ErrInvalidRoomCode
	}

	c, cancel := ctx()
	defer cancel()

	r, players, ok := loadRoom(m.rdb, c, code)
	if !ok {
		return nil, ErrRoomNotFound
	}
	return m.addPlayer(c, r, players, clientID, req)
}

func (m *Manager) joinRandom(clientID string, req JoinRequest) (*Room, string) {
	c, cancel := ctx()
	defer cancel()

	codes, err := m.rdb.SMembers(c, roomsSet).Result()
	if err != nil {
		return nil, ErrNoPublicRooms
	}
	for _, code := range codes {
		r, players, ok := loadRoom(m.rdb, c, code)
		if !ok {
			continue
		}
		if !r.Public || r.State != StateWaiting || len(players) >= r.Limit {
			continue
		}
		if room, errCode := m.addPlayer(c, r, players, clientID, req); errCode == "" {
			return room, ""
		}
	}
	return nil, ErrNoPublicRooms
}

// addPlayer valida estado/nick/lotação e adiciona, persistindo no Redis.
func (m *Manager) addPlayer(c context.Context, r *Room, players map[string]*Player, clientID string, req JoinRequest) (*Room, string) {
	// Rejoin da mesma conexão: recupera o lugar (inclusive offline).
	if p, ok := players[clientID]; ok {
		p.Nick = req.Nick
		p.Avatar = req.Avatar
		p.Offline = false
		p.OfflineAt = 0
		if err := savePlayer(m.rdb, c, r.Code, p); err != nil {
			return nil, ErrRoomNotFound
		}
		if err := saveRoom(m.rdb, c, r); err != nil {
			return nil, ErrRoomNotFound
		}
		m.rdb.Set(c, clientKey(clientID), r.Code, 0)
		return snapshotWith(r, players), ""
	}

	switch r.State {
	case StateInGame:
		return nil, ErrJoinInGame
	case StateFinished:
		// Sala terminada: pode voltar pra ver o ranking e a revanche.
	}

	// Fantasmas: lugares offline com o mesmo nick são de sessões mortas, libera.
	for id, p := range players {
		if id != clientID && p.Offline && strings.EqualFold(p.Nick, req.Nick) {
			delete(players, id)
			m.rdb.HDel(c, playersKey(r.Code), id)
			m.rdb.Del(c, clientKey(id))
		}
	}

	for id, p := range players {
		if id != clientID && strings.EqualFold(p.Nick, req.Nick) {
			return nil, ErrNickInRoom
		}
	}

	if len(players) >= r.Limit {
		return nil, ErrRoomFull
	}

	// Sai da sala anterior, se houver.
	m.leaveLocked(c, clientID)

	now := time.Now().UnixMilli()
	players[clientID] = &Player{
		ClientID: clientID,
		Nick:     req.Nick,
		Avatar:   req.Avatar,
		JoinedAt: now,
	}
	if err := savePlayer(m.rdb, c, r.Code, players[clientID]); err != nil {
		return nil, ErrRoomNotFound
	}
	if err := saveRoom(m.rdb, c, r); err != nil {
		return nil, ErrRoomNotFound
	}
	m.rdb.Set(c, clientKey(clientID), r.Code, 0)
	return snapshotWith(r, players), ""
}

func snapshot(r *Room) *Room { return snapshotWith(r, r.Players) }

// snapshotWith devolve cópia segura da sala para resposta.
func snapshotWith(r *Room, players map[string]*Player) *Room {
	cp := make(map[string]*Player, len(players))
	for id, p := range players {
		dup := *p
		cp[id] = &dup
	}
	return &Room{
		Code:      r.Code,
		HostID:    r.HostID,
		Time:      r.Time,
		Limit:     r.Limit,
		Public:    r.Public,
		State:     r.State,
		Players:   cp,
		CreatedAt: r.CreatedAt,
		StartedAt: r.StartedAt,
	}
}

// Start inicia a partida. Só o dono, com 2+ online.
// De finished: zera os pontos (revanche) e começa de novo.
func (m *Manager) Start(clientID, code string) (*Room, string) {
	code = strings.ToUpper(strings.TrimSpace(code))

	c, cancel := ctx()
	defer cancel()

	r, players, ok := loadRoom(m.rdb, c, code)
	if !ok {
		return nil, ErrRoomNotFound
	}
	if r.State == StateInGame {
		return nil, ErrJoinInGame
	}
	if r.State != StateWaiting && r.State != StateFinished {
		return nil, ErrRoomFinished
	}
	if r.HostID != clientID {
		return nil, ErrNotRoomHost
	}
	online := 0
	for _, p := range players {
		if !p.Offline {
			online++
		}
	}
	if online < MinPlayers {
		return nil, ErrNotEnoughPlayers
	}
	if r.State == StateFinished {
		for _, p := range players {
			p.Score = 0
			if err := savePlayer(m.rdb, c, code, p); err != nil {
				return nil, ErrRoomNotFound
			}
		}
	}
	r.State = StateInGame
	r.StartedAt = time.Now().UnixMilli()
	if err := saveRoom(m.rdb, c, r); err != nil {
		return nil, ErrRoomNotFound
	}
	return snapshotWith(r, players), ""
}

// ResetToWaiting volta a sala terminada para a espera (continuar).
// Só o dono. Zera os pontos para a revanche.
func (m *Manager) ResetToWaiting(clientID, code string) (*Room, string) {
	code = strings.ToUpper(strings.TrimSpace(code))

	c, cancel := ctx()
	defer cancel()

	r, players, ok := loadRoom(m.rdb, c, code)
	if !ok {
		return nil, ErrRoomNotFound
	}
	if r.State == StateWaiting {
		return snapshotWith(r, players), ""
	}
	if r.State != StateFinished {
		return nil, ErrJoinInGame
	}
	if r.HostID != clientID {
		return nil, ErrNotRoomHost
	}
	for _, p := range players {
		p.Score = 0
		if err := savePlayer(m.rdb, c, code, p); err != nil {
			return nil, ErrRoomNotFound
		}
	}
	r.State = StateWaiting
	r.StartedAt = 0
	if err := saveRoom(m.rdb, c, r); err != nil {
		return nil, ErrRoomNotFound
	}
	return snapshotWith(r, players), ""
}

// FinishByCode termina a partida em jogo com esse código (fim do tempo).
func (m *Manager) FinishByCode(code string) (*Room, []string) {
	c, cancel := ctx()
	defer cancel()

	r, players, ok := loadRoom(m.rdb, c, code)
	if !ok || r.State != StateInGame {
		return nil, nil
	}
	r.State = StateFinished
	if err := saveRoom(m.rdb, c, r); err != nil {
		return nil, nil
	}
	return snapshotWith(r, players), memberIDs(players)
}

// Click soma cliques ao placar. Devolve o total ou o código de erro.
func (m *Manager) Click(clientID string, delta int) (int, string) {
	if delta < 1 || delta > MaxClicksPerMessage {
		return 0, ErrInvalidCookies
	}

	c, cancel := ctx()
	defer cancel()

	code, err := m.rdb.Get(c, clientKey(clientID)).Result()
	if err != nil || code == "" {
		return 0, ErrRoomNotFound
	}
	r, players, ok := loadRoom(m.rdb, c, code)
	if !ok {
		m.rdb.Del(c, clientKey(clientID))
		return 0, ErrRoomNotFound
	}
	if r.State != StateInGame {
		if r.State == StateFinished {
			return 0, ErrRoomFinished
		}
		return 0, ErrInvalidCookies
	}
	p, ok := players[clientID]
	if !ok || p.Offline {
		return 0, ErrNickInRoom
	}

	sec := time.Now().Unix()
	key := clickKey(clientID, sec)
	count, err := m.rdb.Incr(c, key).Result()
	if err != nil {
		return 0, ErrInvalidCookies
	}
	if count == 1 {
		m.rdb.Expire(c, key, 2*time.Second)
	}
	if count > int64(MaxClicksPerSecond) {
		return 0, ErrInvalidCookies
	}

	p.Score += delta
	if err := savePlayer(m.rdb, c, code, p); err != nil {
		return 0, ErrInvalidCookies
	}
	if err := saveRoom(m.rdb, c, r); err != nil {
		return 0, ErrInvalidCookies
	}
	return p.Score, ""
}

// Leave remove a saída da conexão (graça de 60s para voltar).
// Retorna o código da sala afetada.
func (m *Manager) Leave(clientID string) string {
	c, cancel := ctx()
	defer cancel()
	return m.leaveLocked(c, clientID)
}

// LeaveRoom é a saída explícita (botão Sair). Devolve sala afetada,
// membros restantes e se a sala foi desfeita.
func (m *Manager) LeaveRoom(clientID string) (affected *Room, members []string, dissolved bool) {
	c, cancel := ctx()
	defer cancel()

	code := m.leaveLocked(c, clientID)
	if code == "" {
		return nil, nil, false
	}
	r, players, ok := loadRoom(m.rdb, c, code)
	if !ok {
		return nil, nil, true
	}
	return snapshotWith(r, players), memberIDs(players), false
}

func (m *Manager) leaveLocked(c context.Context, clientID string) string {
	code, err := m.rdb.Get(c, clientKey(clientID)).Result()
	if err != nil || code == "" {
		return ""
	}

	r, players, ok := loadRoom(m.rdb, c, code)
	if !ok {
		m.rdb.Del(c, clientKey(clientID))
		return ""
	}

	// Saiu (F5, fechou aba, caiu net): marca offline com graça para
	// reconectar e recuperar o lugar, em espera ou em jogo. O sweep
	// desfaz o que vencer sem voltar.
	if p, ok := players[clientID]; ok {
		p.Offline = true
		p.OfflineAt = time.Now().UnixMilli()
		_ = savePlayer(m.rdb, c, code, p)
	}
	if r.HostID == clientID {
		if host := transferHost(players, r.HostID); host != r.HostID {
			r.HostID = host
			_ = saveRoom(m.rdb, c, r)
		}
	} else {
		_ = saveRoom(m.rdb, c, r)
	}
	return code
}

// Members devolve os IDs da sala para broadcast.
func (m *Manager) Members(code string) []string {
	c, cancel := ctx()
	defer cancel()

	_, players, ok := loadRoom(m.rdb, c, code)
	if !ok {
		return nil
	}
	return memberIDs(players)
}

func memberIDs(players map[string]*Player) []string {
	ids := make([]string, 0, len(players))
	for id := range players {
		ids = append(ids, id)
	}
	return ids
}

// SweepOffline remove lugares offline vencidos, desfaz salas vazias
// e limpa abandonadas. Retorna snapshots alterados para broadcast.
func (m *Manager) SweepOffline(maxAge time.Duration) []*Room {
	c, cancel := ctx()
	defer cancel()

	codes, err := m.rdb.SMembers(c, roomsSet).Result()
	if err != nil {
		return nil
	}
	now := time.Now().UnixMilli()
	var changed []*Room

	for _, code := range codes {
		r, players, ok := loadRoom(m.rdb, c, code)
		if !ok {
			m.rdb.SRem(c, roomsSet, code)
			continue
		}
		touched := false
		for id, p := range players {
			if p.Offline && now-p.OfflineAt > int64(maxAge/time.Millisecond) {
				delete(players, id)
				m.rdb.HDel(c, playersKey(code), id)
				m.rdb.Del(c, clientKey(id))
				touched = true
			}
		}
		if len(players) == 0 {
			// Vazia: desfaz de vez (hash, jogadores, índice).
			m.rdb.Del(c, roomKey(code))
			m.rdb.Del(c, playersKey(code))
			m.rdb.SRem(c, roomsSet, code)
			continue
		}
		// Abandonada: ninguém online há muito tempo.
		online := false
		for _, p := range players {
			if !p.Offline {
				online = true
				break
			}
		}
		updated := int64(atoi(m.rdb.HGet(c, roomKey(code), "updatedAt").Val()))
		if !online && now-updated > int64(AbandonedAfter/time.Millisecond) {
			for id := range players {
				m.rdb.Del(c, clientKey(id))
			}
			m.rdb.Del(c, roomKey(code))
			m.rdb.Del(c, playersKey(code))
			m.rdb.SRem(c, roomsSet, code)
			continue
		}
		if touched {
			if _, ok := players[r.HostID]; !ok {
				r.HostID = transferHost(players, r.HostID)
			}
			_ = saveRoom(m.rdb, c, r)
			changed = append(changed, snapshotWith(r, players))
		}
	}
	return changed
}

// CleanupLoop varre offline vencidos periodicamente.
func (m *Manager) CleanupLoop(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			m.SweepOffline(ReconnectGrace)
		}
	}
}

// RoomOf devolve a sala atual da conexão, se houver.
func (m *Manager) RoomOf(clientID string) *Room {
	c, cancel := ctx()
	defer cancel()

	code, err := m.rdb.Get(c, clientKey(clientID)).Result()
	if err != nil || code == "" {
		return nil
	}
	r, _, ok := loadRoom(m.rdb, c, code)
	if !ok {
		return nil
	}
	return r
}
