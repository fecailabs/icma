package fecai

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"strings"
)

func (cl *Client) Repo(slug string) (string, error) {
	res, err := cl.Get("repos/" + slug)
	if err != nil {
		return "", err
	}
	var r struct {
		FullName    string `json:"full_name"`
		Description string `json:"description"`
		Stars       int    `json:"stargazers_count"`
		Forks       int    `json:"forks_count"`
		OpenIssues  int    `json:"open_issues_count"`
		Default     string `json:"default_branch"`
		Language    string `json:"language"`
		PushedAt    string `json:"pushed_at"`
	}
	if err := json.Unmarshal([]byte(res.Body), &r); err != nil {
		return "", err
	}
	return fmt.Sprintf("%s  ★%d  ⑂%d  issue:%d  dal:%s  dil:%s\n%s\nson push: %s%s",
		r.FullName, r.Stars, r.Forks, r.OpenIssues, r.Default, r.Language, r.Description, r.PushedAt, tag(res)), nil
}

func (cl *Client) Issues(slug, state string) (string, error) {
	if state == "" {
		state = "open"
	}
	res, err := cl.Get(fmt.Sprintf("repos/%s/issues?state=%s&per_page=30", slug, state))
	if err != nil {
		return "", err
	}
	var items []struct {
		Number int    `json:"number"`
		Title  string `json:"title"`
		State  string `json:"state"`
		PR     *struct{} `json:"pull_request"`
		User   struct {
			Login string `json:"login"`
		} `json:"user"`
	}
	if err := json.Unmarshal([]byte(res.Body), &items); err != nil {
		return "", err
	}
	var b strings.Builder
	n := 0
	for _, it := range items {
		if it.PR != nil {
			continue
		}
		fmt.Fprintf(&b, "#%d %s (%s) @%s\n", it.Number, it.Title, it.State, it.User.Login)
		n++
	}
	if n == 0 {
		b.WriteString("issue yok\n")
	}
	b.WriteString(tag(res))
	return b.String(), nil
}

func (cl *Client) Pulls(slug, state string) (string, error) {
	if state == "" {
		state = "open"
	}
	res, err := cl.Get(fmt.Sprintf("repos/%s/pulls?state=%s&per_page=30", slug, state))
	if err != nil {
		return "", err
	}
	var items []struct {
		Number int    `json:"number"`
		Title  string `json:"title"`
		State  string `json:"state"`
		Head   struct {
			Ref string `json:"ref"`
		} `json:"head"`
		User struct {
			Login string `json:"login"`
		} `json:"user"`
	}
	if err := json.Unmarshal([]byte(res.Body), &items); err != nil {
		return "", err
	}
	var b strings.Builder
	for _, it := range items {
		fmt.Fprintf(&b, "#%d %s (%s) %s @%s\n", it.Number, it.Title, it.State, it.Head.Ref, it.User.Login)
	}
	if b.Len() == 0 {
		b.WriteString("pr yok\n")
	}
	b.WriteString(tag(res))
	return b.String(), nil
}

func (cl *Client) File(slug, path, ref string) (string, error) {
	ep := fmt.Sprintf("repos/%s/contents/%s", slug, path)
	if ref != "" {
		ep += "?ref=" + ref
	}
	res, err := cl.Get(ep)
	if err != nil {
		return "", err
	}
	var f struct {
		Content  string `json:"content"`
		Encoding string `json:"encoding"`
	}
	if err := json.Unmarshal([]byte(res.Body), &f); err != nil {
		return "", err
	}
	if f.Encoding == "base64" {
		raw, err := base64.StdEncoding.DecodeString(strings.ReplaceAll(f.Content, "\n", ""))
		if err != nil {
			return "", err
		}
		return string(raw), nil
	}
	return f.Content, nil
}

func (cl *Client) Search(query string) (string, error) {
	res, err := cl.Get("search/repositories?per_page=15&q=" + urlq(query))
	if err != nil {
		return "", err
	}
	var r struct {
		Total int `json:"total_count"`
		Items []struct {
			FullName    string `json:"full_name"`
			Stars       int    `json:"stargazers_count"`
			Description string `json:"description"`
		} `json:"items"`
	}
	if err := json.Unmarshal([]byte(res.Body), &r); err != nil {
		return "", err
	}
	var b strings.Builder
	fmt.Fprintf(&b, "toplam %d:\n", r.Total)
	for _, it := range r.Items {
		fmt.Fprintf(&b, "★%d %s — %s\n", it.Stars, it.FullName, it.Description)
	}
	b.WriteString(tag(res))
	return b.String(), nil
}

func tag(res *Result) string {
	if res.FromEtag {
		return "[cache: 304 taze]"
	}
	if res.Cached {
		return "[cache: ttl]"
	}
	return "[cache: yeni]"
}

func urlq(s string) string {
	r := strings.NewReplacer(" ", "+", "\n", "", "\t", "")
	return r.Replace(s)
}
