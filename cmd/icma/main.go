package main

import (
	"encoding/json"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"icma/internal/board"
)

func die(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "hata:", err)
		os.Exit(1)
	}
}

func usage() {
	fmt.Print(`icma — cok-ajanli koordinasyon (her proje icin)

kullanim:
  icma task "<baslik>" [--project P] [--kind hunt] [--detail "..."] [--model deepseek] [--priority 2]
  icma say <thread> "<mesaj>" [--project P]
  icma ask "<mesaj>" [--project P]
  icma watch [--project P] [--thread X] [--since 0]
  icma orchestrator <model>
  icma scope <pattern> [--project P] [--deny] [--type domain|cidr|urlglob]
  icma tasks [--project P] [--status open]
  icma findings [--project P] [--status confirmed]
  icma projects
  icma config

proje: --project ile ya da ICMA_PROJECT ortam degiskeni (bos=default).
`)
}

func flagVal(args []string, name, def string) string {
	for i := 0; i < len(args); i++ {
		if args[i] == name && i+1 < len(args) {
			return args[i+1]
		}
	}
	return def
}

func hasFlag(args []string, name string) bool {
	for _, a := range args {
		if a == name {
			return true
		}
	}
	return false
}

func positional(args []string) []string {
	out := []string{}
	for i := 0; i < len(args); i++ {
		if strings.HasPrefix(args[i], "--") {
			i++
			continue
		}
		out = append(out, args[i])
	}
	return out
}

func printJSON(v any) {
	buf, _ := json.MarshalIndent(v, "", "  ")
	fmt.Println(string(buf))
}

func main() {
	if len(os.Args) < 2 {
		usage()
		return
	}
	cmd := os.Args[1]
	args := os.Args[2:]
	project := flagVal(args, "--project", board.DefaultProject())

	b, err := board.Open(board.DefaultPath())
	die(err)
	defer b.Close()

	switch cmd {
	case "task":
		pos := positional(args)
		if len(pos) == 0 {
			die(fmt.Errorf("baslik gerekli"))
		}
		pr, _ := strconv.Atoi(flagVal(args, "--priority", "3"))
		t, err := b.AddTask(project, flagVal(args, "--kind", "hunt"), pos[0], flagVal(args, "--detail", ""), nil, pr, flagVal(args, "--model", ""), "", "operator")
		die(err)
		fmt.Printf("gorev olusturuldu: %v  proje=%s\n", t["id"], project)
	case "say":
		pos := positional(args)
		if len(pos) < 2 {
			die(fmt.Errorf("kullanim: icma say <thread> \"<mesaj>\""))
		}
		_, err := b.PostMessage(project, pos[0], "operator", strings.Join(pos[1:], " "), 0)
		die(err)
		fmt.Println("gonderildi:", pos[0])
	case "ask":
		pos := positional(args)
		if len(pos) == 0 {
			die(fmt.Errorf("kullanim: icma ask \"<mesaj>\""))
		}
		_, err := b.PostMessage(project, "topic:operator", "operator", strings.Join(pos, " "), 0)
		die(err)
		fmt.Println("topic:operator kanalina yazildi; yaniti 'icma watch --thread topic:operator' ile izle")
	case "watch":
		thread := flagVal(args, "--thread", "")
		since, _ := strconv.ParseInt(flagVal(args, "--since", "0"), 10, 64)
		pfilter := project
		if hasFlag(args, "--all") {
			pfilter = ""
		}
		fmt.Println("izleniyor (ctrl-c ile cik)...")
		for {
			if thread != "" {
				msgs, err := b.ReadThread(thread, since, 500)
				die(err)
				for _, m := range msgs {
					fmt.Printf("[%v] %v: %v\n", m["createdAt"], m["author"], m["body"])
				}
			} else {
				upd, err := b.GetUpdates(pfilter, since)
				die(err)
				for _, m := range upd["messages"].([]map[string]any) {
					fmt.Printf("msg  [%v] %v@%v: %v\n", m["createdAt"], m["author"], m["thread"], m["body"])
				}
				for _, f := range upd["findings"].([]map[string]any) {
					fmt.Printf("find [%v] %v %v %v (%v) status=%v\n", f["updatedAt"], f["severity"], f["vulnClass"], f["target"], f["agent"], f["status"])
				}
				for _, t := range upd["tasks"].([]map[string]any) {
					fmt.Printf("task [%v] %v %v status=%v by=%v\n", t["updatedAt"], t["kind"], t["title"], t["status"], t["claimedBy"])
				}
			}
			since = time.Now().Unix()
			time.Sleep(2 * time.Second)
		}
	case "orchestrator":
		pos := positional(args)
		if len(pos) == 0 {
			fmt.Println("mevcut:", b.GetConfig("orchestrator"))
			return
		}
		die(b.SetConfig("orchestrator", pos[0]))
		fmt.Println("orchestrator =", pos[0])
	case "scope":
		pos := positional(args)
		if len(pos) == 0 {
			rows, err := b.ListScope(project)
			die(err)
			printJSON(rows)
			return
		}
		mode := "allow"
		if hasFlag(args, "--deny") {
			mode = "deny"
		}
		die(b.AddScope(project, pos[0], flagVal(args, "--type", "domain"), mode, ""))
		fmt.Printf("scope %s: %s  proje=%s\n", mode, pos[0], project)
	case "tasks":
		rows, err := b.ListTasks(project, flagVal(args, "--status", ""), flagVal(args, "--kind", ""), "", 200)
		die(err)
		printJSON(rows)
	case "findings":
		rows, err := b.ListFindings(project, flagVal(args, "--status", ""), "", "", 0, 200)
		die(err)
		printJSON(rows)
	case "projects":
		rows, err := b.ListProjects()
		die(err)
		printJSON(rows)
	case "config":
		rows, err := b.AllConfig()
		die(err)
		printJSON(rows)
	default:
		usage()
	}
}
