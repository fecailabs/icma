package fecai

import (
	"bufio"
	"bytes"
	"errors"
	"fmt"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

type Client struct {
	c   *cache
	bin string
}

type Result struct {
	Status   int
	Body     string
	FromEtag bool
	Cached   bool
}

func New(ttl time.Duration) *Client {
	return &Client{c: newCache(ttl), bin: "gh"}
}

func (cl *Client) raw(args []string, in string) (string, int, error) {
	cmd := exec.Command(cl.bin, args...)
	if in != "" {
		cmd.Stdin = strings.NewReader(in)
	}
	var out, errb bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &errb
	err := cmd.Run()
	status, _ := parseInclude(out.String())
	if status == 0 {
		if err != nil {
			msg := strings.TrimSpace(errb.String())
			if msg == "" {
				msg = err.Error()
			}
			return "", 0, errors.New(msg)
		}
		return out.String(), 200, nil
	}
	return out.String(), status, nil
}

func parseInclude(s string) (int, string) {
	r := bufio.NewReader(strings.NewReader(s))
	first, err := r.ReadString('\n')
	if err != nil && first == "" {
		return 0, ""
	}
	first = strings.TrimSpace(first)
	if !strings.HasPrefix(first, "HTTP/") {
		return 0, ""
	}
	fields := strings.Fields(first)
	if len(fields) < 2 {
		return 0, ""
	}
	code, _ := strconv.Atoi(fields[1])
	var headers []string
	for {
		line, e := r.ReadString('\n')
		t := strings.TrimRight(line, "\r\n")
		if t == "" {
			break
		}
		headers = append(headers, t)
		if e != nil {
			break
		}
	}
	rest := new(strings.Builder)
	buf := make([]byte, 4096)
	for {
		n, e := r.Read(buf)
		if n > 0 {
			rest.Write(buf[:n])
		}
		if e != nil {
			break
		}
	}
	return code, rest.String()
}

func etagOf(s string) string {
	r := bufio.NewReader(strings.NewReader(s))
	for {
		line, e := r.ReadString('\n')
		t := strings.TrimRight(line, "\r\n")
		if strings.HasPrefix(strings.ToLower(t), "etag:") {
			return strings.TrimSpace(t[len("etag:"):])
		}
		if t == "" || e != nil {
			break
		}
	}
	return ""
}

func (cl *Client) Get(endpoint string) (*Result, error) {
	if cached, ok := cl.c.get(endpoint); ok && cl.c.fresh(cached) {
		return &Result{Status: cached.Status, Body: cached.Body, Cached: true}, nil
	}
	args := []string{"api", "--include"}
	if cached, ok := cl.c.get(endpoint); ok && cached.ETag != "" {
		args = append(args, "-H", "If-None-Match: "+cached.ETag)
	}
	args = append(args, endpoint)
	full, status, err := cl.raw(args, "")
	if err != nil {
		if cached, ok := cl.c.get(endpoint); ok {
			return &Result{Status: cached.Status, Body: cached.Body, Cached: true}, nil
		}
		return nil, err
	}
	if status == 304 {
		if cached, ok := cl.c.get(endpoint); ok {
			cl.c.touch(cached)
			return &Result{Status: cached.Status, Body: cached.Body, FromEtag: true, Cached: true}, nil
		}
	}
	_, body := parseInclude(full)
	et := etagOf(full)
	if status >= 200 && status < 300 {
		cl.c.put(&entry{Endpoint: endpoint, ETag: et, Status: status, Body: body})
	}
	return &Result{Status: status, Body: body}, nil
}

func (cl *Client) Write(method, endpoint, body string) (*Result, error) {
	args := []string{"api", "-X", strings.ToUpper(method)}
	if body != "" {
		args = append(args, "--input", "-")
	}
	args = append(args, endpoint)
	out, _, err := cl.raw(args, body)
	if err != nil {
		return nil, err
	}
	return &Result{Status: 200, Body: out}, nil
}

func (cl *Client) ClearCache() (int, error) { return cl.c.clear() }

func (cl *Client) CacheStats() string {
	n, size := cl.c.stats()
	return fmt.Sprintf("%d girdi, %d KB (%s)", n, size/1024, cl.c.dir)
}
