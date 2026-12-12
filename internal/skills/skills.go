package skills

import (
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type Store struct{ dir string }

func Resolve() string {
	if v := os.Getenv("ICMA_SKILLS"); v != "" {
		return v
	}
	if exe, err := os.Executable(); err == nil {
		cand := filepath.Join(filepath.Dir(exe), "skills")
		if st, err := os.Stat(cand); err == nil && st.IsDir() {
			return cand
		}
		cand = filepath.Join(filepath.Dir(exe), "..", "skills")
		if st, err := os.Stat(cand); err == nil && st.IsDir() {
			return cand
		}
	}
	return "skills"
}

func OpenStore(dir string) *Store { return &Store{dir: dir} }

func firstHeading(body, fallback string) string {
	for _, ln := range strings.Split(body, "\n") {
		ln = strings.TrimSpace(ln)
		if strings.HasPrefix(ln, "# ") {
			return strings.TrimSpace(ln[2:])
		}
	}
	return fallback
}

func (s *Store) names() []string {
	out := []string{}
	entries, err := os.ReadDir(s.dir)
	if err != nil {
		return out
	}
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ".md") {
			out = append(out, strings.TrimSuffix(e.Name(), ".md"))
		}
	}
	sort.Strings(out)
	return out
}

func (s *Store) List() []map[string]any {
	out := []map[string]any{}
	for _, name := range s.names() {
		title := name
		if data, err := os.ReadFile(filepath.Join(s.dir, name+".md")); err == nil {
			title = firstHeading(string(data), name)
		}
		out = append(out, map[string]any{"name": name, "title": title})
	}
	return out
}

func (s *Store) Load(name string) (string, bool) {
	clean := filepath.Base(strings.TrimSuffix(name, ".md"))
	data, err := os.ReadFile(filepath.Join(s.dir, clean+".md"))
	if err != nil {
		return "", false
	}
	return string(data), true
}

func tokenize(s string) []string {
	f := strings.FieldsFunc(strings.ToLower(s), func(r rune) bool {
		return !(r >= 'a' && r <= 'z') && !(r >= '0' && r <= '9')
	})
	return f
}

func (s *Store) Suggest(query string, limit int) []map[string]any {
	if limit <= 0 {
		limit = 5
	}
	qt := tokenize(query)
	type scored struct {
		name, title string
		score       int
	}
	ranked := []scored{}
	for _, name := range s.names() {
		data, err := os.ReadFile(filepath.Join(s.dir, name+".md"))
		if err != nil {
			continue
		}
		body := strings.ToLower(string(data))
		title := firstHeading(string(data), name)
		score := 0
		for _, t := range qt {
			if len(t) < 3 {
				continue
			}
			if strings.Contains(name, t) {
				score += 5
			}
			score += strings.Count(body, t)
		}
		if score > 0 {
			ranked = append(ranked, scored{name, title, score})
		}
	}
	sort.Slice(ranked, func(i, j int) bool { return ranked[i].score > ranked[j].score })
	out := []map[string]any{}
	for i, r := range ranked {
		if i >= limit {
			break
		}
		out = append(out, map[string]any{"name": r.name, "title": r.title, "score": r.score})
	}
	return out
}
