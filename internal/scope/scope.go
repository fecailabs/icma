package scope

import (
	"net"
	"path"
	"strings"
)

type Rule struct {
	Pattern string
	Type    string
	Mode    string
}

type Result struct {
	Target  string `json:"target"`
	InScope *bool  `json:"inScope"`
	Matched string `json:"matched"`
	Reason  string `json:"reason"`
}

func host(target string) string {
	t := strings.TrimSpace(target)
	if i := strings.Index(t, "://"); i >= 0 {
		t = t[i+3:]
	}
	if i := strings.IndexByte(t, '/'); i >= 0 {
		t = t[:i]
	}
	if i := strings.IndexByte(t, ':'); i >= 0 {
		t = t[:i]
	}
	return strings.ToLower(t)
}

func matchOne(target string, r Rule) bool {
	switch r.Type {
	case "cidr":
		_, network, err := net.ParseCIDR(r.Pattern)
		if err != nil {
			return false
		}
		ip := net.ParseIP(host(target))
		return ip != nil && network.Contains(ip)
	case "urlglob", "url_glob":
		ok, _ := path.Match(r.Pattern, strings.TrimSpace(target))
		return ok
	default:
		h := host(target)
		p := strings.ToLower(strings.TrimSpace(r.Pattern))
		if strings.HasPrefix(p, "*.") {
			base := p[2:]
			return h == base || strings.HasSuffix(h, "."+base)
		}
		return h == p || strings.HasSuffix(h, "."+p)
	}
}

func Evaluate(target string, rules []Rule) Result {
	for _, r := range rules {
		if r.Mode == "deny" && matchOne(target, r) {
			v := false
			return Result{Target: target, InScope: &v, Matched: r.Pattern, Reason: "deny: " + r.Pattern}
		}
	}
	if len(rules) == 0 {
		return Result{Target: target, InScope: nil, Reason: "kapsam kurali tanimli degil"}
	}
	for _, r := range rules {
		if r.Mode == "allow" && matchOne(target, r) {
			v := true
			return Result{Target: target, InScope: &v, Matched: r.Pattern, Reason: "allow: " + r.Pattern}
		}
	}
	v := false
	return Result{Target: target, InScope: &v, Reason: "allow eslesmedi"}
}
