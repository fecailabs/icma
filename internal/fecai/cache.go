package fecai

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"time"
)

type entry struct {
	Endpoint  string `json:"endpoint"`
	ETag      string `json:"etag"`
	Status    int    `json:"status"`
	FetchedAt int64  `json:"fetchedAt"`
	Body      string `json:"body"`
}

type cache struct {
	dir string
	ttl time.Duration
}

func cacheDir() string {
	if v := os.Getenv("ICMA_CACHE"); v != "" {
		return v
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return filepath.Join(os.TempDir(), "icma", "ghcache")
	}
	return filepath.Join(home, ".icma", "ghcache")
}

func newCache(ttl time.Duration) *cache {
	dir := cacheDir()
	os.MkdirAll(dir, 0o755)
	return &cache{dir: dir, ttl: ttl}
}

func (c *cache) key(endpoint string) string {
	sum := sha256.Sum256([]byte(endpoint))
	return filepath.Join(c.dir, hex.EncodeToString(sum[:])+".json")
}

func (c *cache) get(endpoint string) (*entry, bool) {
	raw, err := os.ReadFile(c.key(endpoint))
	if err != nil {
		return nil, false
	}
	var e entry
	if json.Unmarshal(raw, &e) != nil {
		return nil, false
	}
	return &e, true
}

func (c *cache) fresh(e *entry) bool {
	if e == nil || c.ttl <= 0 {
		return false
	}
	return time.Since(time.Unix(e.FetchedAt, 0)) < c.ttl
}

func (c *cache) put(e *entry) {
	e.FetchedAt = time.Now().Unix()
	raw, err := json.Marshal(e)
	if err != nil {
		return
	}
	tmp := c.key(e.Endpoint) + ".tmp"
	if os.WriteFile(tmp, raw, 0o644) == nil {
		os.Rename(tmp, c.key(e.Endpoint))
	}
}

func (c *cache) touch(e *entry) {
	c.put(e)
}

func (c *cache) clear() (int, error) {
	items, err := os.ReadDir(c.dir)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, it := range items {
		if filepath.Ext(it.Name()) == ".json" {
			if os.Remove(filepath.Join(c.dir, it.Name())) == nil {
				n++
			}
		}
	}
	return n, nil
}

func (c *cache) stats() (int, int64) {
	items, err := os.ReadDir(c.dir)
	if err != nil {
		return 0, 0
	}
	n := 0
	var size int64
	for _, it := range items {
		if filepath.Ext(it.Name()) != ".json" {
			continue
		}
		n++
		if info, err := it.Info(); err == nil {
			size += info.Size()
		}
	}
	return n, size
}
