package main

import (
	"fmt"
	"io"
	"os"
	"strconv"
	"time"

	"icma/internal/fecai"
)

func usage() {
	fmt.Print(`fecai — gh uzerinden az-token GitHub erisimi (ETag + TTL cache)

kullanim:
  fecai repo <owner/repo>
  fecai file <owner/repo> <yol> [ref]
  fecai issues <owner/repo> [state]
  fecai prs <owner/repo> [state]
  fecai search "<sorgu>"
  fecai api <GET|POST|PATCH|PUT|DELETE> <endpoint> [body]
  fecai cache [clear]

ortam: ICMA_CACHE (cache klasoru), FECAI_TTL (saniye, varsayilan 300).
`)
}

func ttl() time.Duration {
	if v := os.Getenv("FECAI_TTL"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return time.Duration(n) * time.Second
		}
	}
	return 300 * time.Second
}

func die(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "hata:", err)
		os.Exit(1)
	}
}

func main() {
	if len(os.Args) < 2 {
		usage()
		return
	}
	cl := fecai.New(ttl())
	args := os.Args[2:]
	switch os.Args[1] {
	case "repo":
		need(args, 1)
		out, err := cl.Repo(args[0])
		die(err)
		fmt.Println(out)
	case "file":
		need(args, 2)
		ref := ""
		if len(args) > 2 {
			ref = args[2]
		}
		out, err := cl.File(args[0], args[1], ref)
		die(err)
		fmt.Print(out)
	case "issues":
		need(args, 1)
		out, err := cl.Issues(args[0], arg(args, 1))
		die(err)
		fmt.Print(out)
	case "prs":
		need(args, 1)
		out, err := cl.Pulls(args[0], arg(args, 1))
		die(err)
		fmt.Print(out)
	case "search":
		need(args, 1)
		out, err := cl.Search(args[0])
		die(err)
		fmt.Print(out)
	case "api":
		need(args, 2)
		body := arg(args, 2)
		if body == "-" {
			raw, _ := io.ReadAll(os.Stdin)
			body = string(raw)
		}
		res, err := cl.Write(args[0], args[1], body)
		die(err)
		fmt.Print(res.Body)
	case "cache":
		if arg(args, 0) == "clear" {
			n, err := cl.ClearCache()
			die(err)
			fmt.Printf("%d girdi silindi\n", n)
			return
		}
		fmt.Println(cl.CacheStats())
	default:
		usage()
	}
}

func need(args []string, n int) {
	if len(args) < n {
		usage()
		os.Exit(1)
	}
}

func arg(args []string, i int) string {
	if i < len(args) {
		return args[i]
	}
	return ""
}
