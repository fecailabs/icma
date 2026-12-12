package board

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"icma/internal/scope"

	_ "modernc.org/sqlite"
)

const schema = `
CREATE TABLE IF NOT EXISTS config (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS scope (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project TEXT NOT NULL DEFAULT 'default',
  pattern TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'domain',
  mode TEXT NOT NULL DEFAULT 'allow',
  note TEXT,
  createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  project TEXT NOT NULL DEFAULT 'default',
  parentId TEXT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  payload TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  priority INTEGER NOT NULL DEFAULT 3,
  assignedModel TEXT,
  claimedBy TEXT,
  leaseUntil INTEGER,
  result TEXT,
  createdBy TEXT,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS findings (
  id TEXT PRIMARY KEY,
  project TEXT NOT NULL DEFAULT 'default',
  fingerprint TEXT UNIQUE NOT NULL,
  taskId TEXT,
  target TEXT NOT NULL,
  surface TEXT,
  endpoint TEXT,
  param TEXT,
  vulnClass TEXT NOT NULL,
  title TEXT,
  evidence TEXT,
  impact TEXT,
  confidence REAL NOT NULL DEFAULT 0,
  severity TEXT NOT NULL DEFAULT 'info',
  inScope INTEGER,
  status TEXT NOT NULL DEFAULT 'new',
  agent TEXT,
  verifiedBy TEXT,
  verifyEvidence TEXT,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project TEXT NOT NULL DEFAULT 'default',
  thread TEXT NOT NULL,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  replyTo INTEGER,
  createdAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idxTasksProject ON tasks(project);
CREATE INDEX IF NOT EXISTS idxTasksUpdated ON tasks(updatedAt);
CREATE INDEX IF NOT EXISTS idxTasksStatus ON tasks(status);
CREATE INDEX IF NOT EXISTS idxFindingsProject ON findings(project);
CREATE INDEX IF NOT EXISTS idxFindingsUpdated ON findings(updatedAt);
CREATE INDEX IF NOT EXISTS idxMessagesThread ON messages(thread);
CREATE INDEX IF NOT EXISTS idxMessagesCreated ON messages(createdAt);
`

type Board struct {
	db    *sql.DB
	lease int64
}

func DefaultPath() string {
	if v := os.Getenv("ICMA_DB"); v != "" {
		return v
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".icma", "board.sqlite")
}

func DefaultProject() string {
	if v := os.Getenv("ICMA_PROJECT"); v != "" {
		return v
	}
	return "default"
}

func Open(path string) (*Board, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}
	dsn := fmt.Sprintf("file:%s?_pragma=journal_mode(WAL)&_pragma=busy_timeout(30000)&_pragma=foreign_keys(1)", path)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	if _, err := db.Exec(schema); err != nil {
		return nil, err
	}
	lease := int64(600)
	if v := os.Getenv("ICMA_LEASE"); v != "" {
		fmt.Sscanf(v, "%d", &lease)
	}
	return &Board{db: db, lease: lease}, nil
}

func (b *Board) Close() error { return b.db.Close() }

func now() int64 { return time.Now().Unix() }

func newID() string {
	raw := make([]byte, 8)
	if _, err := rand.Read(raw); err != nil {
		n := time.Now().UnixNano()
		for i := 0; i < 8; i++ {
			raw[i] = byte(n >> (8 * i))
		}
	}
	return hex.EncodeToString(raw)[:12]
}

func fingerprint(parts ...string) string {
	sum := sha256.Sum256([]byte(strings.ToLower(strings.Join(parts, "|"))))
	return hex.EncodeToString(sum[:])[:32]
}

func proj(p string) string {
	if strings.TrimSpace(p) == "" {
		return DefaultProject()
	}
	return p
}

func (b *Board) queryMaps(query string, args ...any) ([]map[string]any, error) {
	rows, err := b.db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	cols, err := rows.Columns()
	if err != nil {
		return nil, err
	}
	out := []map[string]any{}
	for rows.Next() {
		cells := make([]any, len(cols))
		ptrs := make([]any, len(cols))
		for i := range cells {
			ptrs[i] = &cells[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			return nil, err
		}
		m := map[string]any{}
		for i, c := range cols {
			if bs, ok := cells[i].([]byte); ok {
				m[c] = string(bs)
			} else {
				m[c] = cells[i]
			}
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

func (b *Board) one(query string, args ...any) map[string]any {
	rows, err := b.queryMaps(query, args...)
	if err != nil || len(rows) == 0 {
		return nil
	}
	return rows[0]
}

func asString(v any) string {
	if v == nil {
		return ""
	}
	if s, ok := v.(string); ok {
		return s
	}
	return fmt.Sprintf("%v", v)
}

func nullable(s string) any {
	if s == "" {
		return nil
	}
	return s
}

func (b *Board) SetConfig(key, value string) error {
	_, err := b.db.Exec("INSERT INTO config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", key, value)
	return err
}

func (b *Board) GetConfig(key string) string {
	m := b.one("SELECT value FROM config WHERE key=?", key)
	if m == nil {
		return ""
	}
	return asString(m["value"])
}

func (b *Board) AllConfig() ([]map[string]any, error) {
	return b.queryMaps("SELECT key,value FROM config ORDER BY key")
}

func (b *Board) AddScope(project, pattern, typ, mode, note string) error {
	if typ == "" {
		typ = "domain"
	}
	if mode == "" {
		mode = "allow"
	}
	_, err := b.db.Exec("INSERT INTO scope(project,pattern,type,mode,note,createdAt) VALUES(?,?,?,?,?,?)",
		proj(project), pattern, typ, mode, note, now())
	return err
}

func (b *Board) ListScope(project string) ([]map[string]any, error) {
	return b.queryMaps("SELECT * FROM scope WHERE project=? ORDER BY id", proj(project))
}

func (b *Board) CheckScope(project, target string) scope.Result {
	rows, _ := b.queryMaps("SELECT pattern,type,mode FROM scope WHERE project=?", proj(project))
	rules := make([]scope.Rule, 0, len(rows))
	for _, r := range rows {
		rules = append(rules, scope.Rule{Pattern: asString(r["pattern"]), Type: asString(r["type"]), Mode: asString(r["mode"])})
	}
	return scope.Evaluate(target, rules)
}

func (b *Board) AddTask(project, kind, title, detail string, payload any, priority int, assignedModel, parentID, createdBy string) (map[string]any, error) {
	if priority == 0 {
		priority = 3
	}
	id := newID()
	t := now()
	var pl any
	if payload != nil {
		buf, _ := json.Marshal(payload)
		pl = string(buf)
	}
	_, err := b.db.Exec(`INSERT INTO tasks(id,project,parentId,kind,title,detail,payload,status,priority,assignedModel,createdBy,createdAt,updatedAt)
		VALUES(?,?,?,?,?,?,?,'open',?,?,?,?,?)`,
		id, proj(project), nullable(parentID), kind, title, nullable(detail), pl, priority, nullable(assignedModel), nullable(createdBy), t, t)
	if err != nil {
		return nil, err
	}
	return b.GetTask(id), nil
}

func (b *Board) GetTask(id string) map[string]any {
	return b.one("SELECT * FROM tasks WHERE id=?", id)
}

func (b *Board) reclaimExpired() {
	b.db.Exec("UPDATE tasks SET status='open', claimedBy=NULL, leaseUntil=NULL, updatedAt=? WHERE status='claimed' AND leaseUntil IS NOT NULL AND leaseUntil < ?", now(), now())
}

func (b *Board) ClaimTask(agent, kind, model, project string) (map[string]any, error) {
	b.reclaimExpired()
	q := "SELECT id FROM tasks WHERE status='open'"
	args := []any{}
	if project != "" {
		q += " AND project=?"
		args = append(args, project)
	}
	if kind != "" {
		q += " AND kind=?"
		args = append(args, kind)
	}
	if model != "" {
		q += " AND (assignedModel IS NULL OR assignedModel=?)"
		args = append(args, model)
	}
	q += " ORDER BY priority ASC, createdAt ASC"
	ids, err := b.queryMaps(q, args...)
	if err != nil {
		return nil, err
	}
	for _, row := range ids {
		id := asString(row["id"])
		res, err := b.db.Exec("UPDATE tasks SET status='claimed', claimedBy=?, leaseUntil=?, updatedAt=? WHERE id=? AND status='open'",
			agent, now()+b.lease, now(), id)
		if err != nil {
			return nil, err
		}
		if n, _ := res.RowsAffected(); n == 1 {
			return b.GetTask(id), nil
		}
	}
	return nil, nil
}

func (b *Board) ReleaseTask(id, status, result string) (map[string]any, error) {
	switch status {
	case "done", "failed", "blocked":
		if _, err := b.db.Exec("UPDATE tasks SET status=?, result=?, updatedAt=? WHERE id=?", status, nullable(result), now(), id); err != nil {
			return nil, err
		}
	case "open":
		if _, err := b.db.Exec("UPDATE tasks SET status='open', claimedBy=NULL, leaseUntil=NULL, result=?, updatedAt=? WHERE id=?", nullable(result), now(), id); err != nil {
			return nil, err
		}
	default:
		return map[string]any{"error": "gecersiz status"}, nil
	}
	return b.GetTask(id), nil
}

func (b *Board) ListTasks(project, status, kind, parentID string, limit int) ([]map[string]any, error) {
	if limit <= 0 {
		limit = 100
	}
	q := "SELECT * FROM tasks WHERE 1=1"
	args := []any{}
	if project != "" {
		q += " AND project=?"
		args = append(args, project)
	}
	if status != "" {
		q += " AND status=?"
		args = append(args, status)
	}
	if kind != "" {
		q += " AND kind=?"
		args = append(args, kind)
	}
	if parentID != "" {
		q += " AND parentId=?"
		args = append(args, parentID)
	}
	q += " ORDER BY priority ASC, createdAt ASC LIMIT ?"
	args = append(args, limit)
	return b.queryMaps(q, args...)
}

type Finding struct {
	Project    string
	Agent      string
	Target     string
	VulnClass  string
	Endpoint   string
	Param      string
	Surface    string
	Title      string
	Evidence   string
	Impact     string
	Confidence float64
	Severity   string
	TaskID     string
}

func (b *Board) PostFinding(f Finding) (map[string]any, error) {
	p := proj(f.Project)
	fp := fingerprint(p, f.Target, f.Endpoint, f.Param, f.VulnClass)
	if existing := b.one("SELECT id FROM findings WHERE fingerprint=?", fp); existing != nil {
		return map[string]any{"status": "dup", "id": existing["id"], "fingerprint": fp}, nil
	}
	sc := b.CheckScope(p, f.Target)
	var inScope any
	if sc.InScope != nil {
		if *sc.InScope {
			inScope = 1
		} else {
			inScope = 0
		}
	}
	id := newID()
	t := now()
	sev := f.Severity
	if sev == "" {
		sev = "info"
	}
	_, err := b.db.Exec(`INSERT INTO findings(id,project,fingerprint,taskId,target,surface,endpoint,param,vulnClass,title,evidence,impact,confidence,severity,inScope,status,agent,createdAt,updatedAt)
		VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'new',?,?,?)`,
		id, p, fp, nullable(f.TaskID), f.Target, nullable(f.Surface), nullable(f.Endpoint), nullable(f.Param), f.VulnClass,
		nullable(f.Title), nullable(f.Evidence), nullable(f.Impact), f.Confidence, sev, inScope, nullable(f.Agent), t, t)
	if err != nil {
		return nil, err
	}
	return map[string]any{"status": "new", "id": id, "fingerprint": fp, "inScope": sc.InScope}, nil
}

func (b *Board) GetFinding(id string) map[string]any {
	return b.one("SELECT * FROM findings WHERE id=?", id)
}

func (b *Board) ListFindings(project, status, target, surface string, minConfidence float64, limit int) ([]map[string]any, error) {
	if limit <= 0 {
		limit = 200
	}
	q := "SELECT * FROM findings WHERE confidence>=?"
	args := []any{minConfidence}
	if project != "" {
		q += " AND project=?"
		args = append(args, project)
	}
	if status != "" {
		q += " AND status=?"
		args = append(args, status)
	}
	if target != "" {
		q += " AND target=?"
		args = append(args, target)
	}
	if surface != "" {
		q += " AND surface=?"
		args = append(args, surface)
	}
	q += " ORDER BY updatedAt DESC LIMIT ?"
	args = append(args, limit)
	return b.queryMaps(q, args...)
}

func (b *Board) VerifyFinding(id, verifier, result, evidence string) (map[string]any, error) {
	f := b.GetFinding(id)
	if f == nil {
		return map[string]any{"error": "finding yok"}, nil
	}
	if result != "confirmed" && result != "rejected" {
		return map[string]any{"error": "result: confirmed | rejected"}, nil
	}
	if verifier != "" && asString(f["agent"]) == verifier {
		return map[string]any{"error": "bulan ajan kendi bulgusunu dogrulayamaz, bagimsiz ajan gerekli"}, nil
	}
	if _, err := b.db.Exec("UPDATE findings SET status=?, verifiedBy=?, verifyEvidence=?, updatedAt=? WHERE id=?",
		result, verifier, nullable(evidence), now(), id); err != nil {
		return nil, err
	}
	return b.GetFinding(id), nil
}

func (b *Board) PostMessage(project, thread, author, body string, replyTo int64) (map[string]any, error) {
	var rt any
	if replyTo > 0 {
		rt = replyTo
	}
	res, err := b.db.Exec("INSERT INTO messages(project,thread,author,body,replyTo,createdAt) VALUES(?,?,?,?,?,?)",
		proj(project), thread, author, body, rt, now())
	if err != nil {
		return nil, err
	}
	id, _ := res.LastInsertId()
	return map[string]any{"ok": true, "id": id, "thread": thread}, nil
}

func (b *Board) ReadThread(thread string, since int64, limit int) ([]map[string]any, error) {
	if limit <= 0 {
		limit = 200
	}
	return b.queryMaps("SELECT * FROM messages WHERE thread=? AND createdAt>=? ORDER BY id ASC LIMIT ?", thread, since, limit)
}

func (b *Board) GetUpdates(project string, since int64) (map[string]any, error) {
	pf := ""
	args := []any{since}
	if project != "" {
		pf = " AND project=?"
		args = append(args, project)
	}
	tasks, err := b.queryMaps("SELECT * FROM tasks WHERE updatedAt>?"+pf+" ORDER BY updatedAt ASC", args...)
	if err != nil {
		return nil, err
	}
	findings, err := b.queryMaps("SELECT * FROM findings WHERE updatedAt>?"+pf+" ORDER BY updatedAt ASC", args...)
	if err != nil {
		return nil, err
	}
	messages, err := b.queryMaps("SELECT * FROM messages WHERE createdAt>?"+pf+" ORDER BY id ASC", args...)
	if err != nil {
		return nil, err
	}
	return map[string]any{"now": now(), "project": project, "tasks": tasks, "findings": findings, "messages": messages}, nil
}

func (b *Board) ListProjects() ([]map[string]any, error) {
	return b.queryMaps(`SELECT project, COUNT(*) AS tasks FROM tasks GROUP BY project ORDER BY project`)
}
