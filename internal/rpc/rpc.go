package rpc

import (
	"bufio"
	"encoding/json"
	"io"
	"os"
	"sync"
)

const protocolVersion = "2025-06-18"

type Tool struct {
	Name        string
	Description string
	Schema      map[string]any
	Handler     func(args map[string]any) (any, error)
}

type Server struct {
	name    string
	version string
	tools   []Tool
	index   map[string]Tool
	out     *bufio.Writer
	mu      sync.Mutex
}

type request struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type response struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

func New(name, version string) *Server {
	return &Server{name: name, version: version, index: map[string]Tool{}, out: bufio.NewWriter(os.Stdout)}
}

func (s *Server) Register(t Tool) {
	s.tools = append(s.tools, t)
	s.index[t.Name] = t
}

func (s *Server) write(r response) {
	s.mu.Lock()
	defer s.mu.Unlock()
	buf, _ := json.Marshal(r)
	s.out.Write(buf)
	s.out.WriteByte('\n')
	s.out.Flush()
}

func (s *Server) Run() error {
	reader := bufio.NewReaderSize(os.Stdin, 1<<20)
	for {
		line, err := reader.ReadBytes('\n')
		if len(line) > 0 {
			s.handle(line)
		}
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
	}
}

func (s *Server) handle(line []byte) {
	var req request
	if err := json.Unmarshal(line, &req); err != nil {
		return
	}
	if len(req.ID) == 0 {
		return
	}
	switch req.Method {
	case "initialize":
		s.write(response{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{
			"protocolVersion": protocolVersion,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo":      map[string]any{"name": s.name, "version": s.version},
		}})
	case "ping":
		s.write(response{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{}})
	case "tools/list":
		list := make([]map[string]any, 0, len(s.tools))
		for _, t := range s.tools {
			list = append(list, map[string]any{
				"name": t.Name, "description": t.Description, "inputSchema": t.Schema,
			})
		}
		s.write(response{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{"tools": list}})
	case "tools/call":
		s.call(req)
	default:
		s.write(response{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: -32601, Message: "method bulunamadi: " + req.Method}})
	}
}

func (s *Server) call(req request) {
	var p struct {
		Name      string         `json:"name"`
		Arguments map[string]any `json:"arguments"`
	}
	json.Unmarshal(req.Params, &p)
	tool, ok := s.index[p.Name]
	if !ok {
		s.write(response{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: -32602, Message: "arac yok: " + p.Name}})
		return
	}
	if p.Arguments == nil {
		p.Arguments = map[string]any{}
	}
	result, err := tool.Handler(p.Arguments)
	if err != nil {
		s.write(response{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{
			"isError": true,
			"content": []map[string]any{{"type": "text", "text": err.Error()}},
		}})
		return
	}
	buf, _ := json.MarshalIndent(result, "", "  ")
	s.write(response{JSONRPC: "2.0", ID: req.ID, Result: map[string]any{
		"content": []map[string]any{{"type": "text", "text": string(buf)}},
	}})
}

func Str(args map[string]any, key string) string {
	if v, ok := args[key]; ok && v != nil {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func Num(args map[string]any, key string) float64 {
	if v, ok := args[key]; ok && v != nil {
		switch n := v.(type) {
		case float64:
			return n
		case int:
			return float64(n)
		}
	}
	return 0
}

func Int(args map[string]any, key string) int { return int(Num(args, key)) }
