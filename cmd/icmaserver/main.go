package main

import (
	"fmt"
	"os"

	"icma/internal/board"
	"icma/internal/rpc"
	"icma/internal/skills"
)

func obj(props map[string]any, required ...string) map[string]any {
	m := map[string]any{"type": "object", "properties": props}
	if len(required) > 0 {
		m["required"] = required
	}
	return m
}

func str(desc string) map[string]any { return map[string]any{"type": "string", "description": desc} }
func num(desc string) map[string]any { return map[string]any{"type": "number", "description": desc} }

func main() {
	b, err := board.Open(board.DefaultPath())
	if err != nil {
		fmt.Fprintln(os.Stderr, "board acilamadi:", err)
		os.Exit(1)
	}
	defer b.Close()
	store := skills.OpenStore(skills.Resolve())
	s := rpc.New("icma", "1.0.0")

	s.Register(rpc.Tool{
		Name:        "checkScope",
		Description: "Bir hedefin tanimli kapsamda olup olmadigini bildirir (advisory).",
		Schema:      obj(map[string]any{"project": str("proje"), "target": str("hedef host/url/ip")}, "target"),
		Handler:     func(a map[string]any) (any, error) { return b.CheckScope(rpc.Str(a, "project"), rpc.Str(a, "target")), nil },
	})
	s.Register(rpc.Tool{
		Name:        "addScope",
		Description: "Kapsam kurali ekler. type: domain|cidr|urlglob, mode: allow|deny.",
		Schema:      obj(map[string]any{"project": str("proje"), "pattern": str("*.x.com / 10.0.0.0/8 / https://x/*"), "type": str("domain|cidr|urlglob"), "mode": str("allow|deny"), "note": str("not")}, "pattern"),
		Handler: func(a map[string]any) (any, error) {
			if err := b.AddScope(rpc.Str(a, "project"), rpc.Str(a, "pattern"), rpc.Str(a, "type"), rpc.Str(a, "mode"), rpc.Str(a, "note")); err != nil {
				return nil, err
			}
			return map[string]any{"ok": true}, nil
		},
	})
	s.Register(rpc.Tool{
		Name:        "listScope",
		Description: "Projenin kapsam kurallarini listeler.",
		Schema:      obj(map[string]any{"project": str("proje")}),
		Handler:     func(a map[string]any) (any, error) { return b.ListScope(rpc.Str(a, "project")) },
	})
	s.Register(rpc.Tool{
		Name:        "addTask",
		Description: "Ortak kuyruga gorev ekler. Tek adrese gorev ver; ajanlar paylasir. Her proje izole.",
		Schema: obj(map[string]any{
			"project": str("proje adi (bos=default)"), "kind": str("hunt|dev|recon|exploit|verify"), "title": str("baslik"),
			"detail": str("ayrinti"), "payload": map[string]any{"type": "object", "description": "serbest JSON"},
			"priority": num("1 yuksek .. 5 dusuk"), "assignedModel": str("belirli AI (bos=herhangi)"),
			"parentId": str("ust gorev id"), "createdBy": str("olusturan"),
		}, "kind", "title"),
		Handler: func(a map[string]any) (any, error) {
			return b.AddTask(rpc.Str(a, "project"), rpc.Str(a, "kind"), rpc.Str(a, "title"), rpc.Str(a, "detail"), a["payload"],
				rpc.Int(a, "priority"), rpc.Str(a, "assignedModel"), rpc.Str(a, "parentId"), rpc.Str(a, "createdBy"))
		},
	})
	s.Register(rpc.Tool{
		Name:        "claimTask",
		Description: "Acik bir gorevi atomik ustlenir. Iki ajan ayni gorevi alamaz.",
		Schema:      obj(map[string]any{"agent": str("ajan"), "kind": str("tur filtresi"), "model": str("model filtresi"), "project": str("proje filtresi")}, "agent"),
		Handler: func(a map[string]any) (any, error) {
			t, err := b.ClaimTask(rpc.Str(a, "agent"), rpc.Str(a, "kind"), rpc.Str(a, "model"), rpc.Str(a, "project"))
			if err != nil {
				return nil, err
			}
			if t == nil {
				return map[string]any{"task": nil, "note": "uygun acik gorev yok"}, nil
			}
			return t, nil
		},
	})
	s.Register(rpc.Tool{
		Name:        "releaseTask",
		Description: "Gorevi kapatir: done|failed|blocked|open.",
		Schema:      obj(map[string]any{"id": str("gorev id"), "status": str("done|failed|blocked|open"), "result": str("sonuc")}, "id", "status"),
		Handler:     func(a map[string]any) (any, error) { return b.ReleaseTask(rpc.Str(a, "id"), rpc.Str(a, "status"), rpc.Str(a, "result")) },
	})
	s.Register(rpc.Tool{
		Name:        "listTasks",
		Description: "Gorevleri listeler.",
		Schema:      obj(map[string]any{"project": str("proje"), "status": str("durum"), "kind": str("tur"), "parentId": str("ust gorev"), "limit": num("adet")}),
		Handler: func(a map[string]any) (any, error) {
			return b.ListTasks(rpc.Str(a, "project"), rpc.Str(a, "status"), rpc.Str(a, "kind"), rpc.Str(a, "parentId"), rpc.Int(a, "limit"))
		},
	})
	s.Register(rpc.Tool{
		Name:        "postFinding",
		Description: "Bir bulgu bildirir. Ayni parmak izi dup doner. Kanit (evidence) ve etki (impact) ekle.",
		Schema: obj(map[string]any{
			"project": str("proje"), "agent": str("bulan ajan"), "target": str("hedef"), "vulnClass": str("zafiyet sinifi"),
			"endpoint": str("endpoint"), "param": str("parametre"), "surface": str("web|ad|mobile|cloud|api|source|binary"),
			"title": str("baslik"), "evidence": str("tekrar uretilebilir PoC"), "impact": str("etki"),
			"confidence": num("0.0-1.0"), "severity": str("info|low|medium|high|critical"), "taskId": str("ilgili gorev"),
		}, "agent", "target", "vulnClass"),
		Handler: func(a map[string]any) (any, error) {
			return b.PostFinding(board.Finding{
				Project: rpc.Str(a, "project"), Agent: rpc.Str(a, "agent"), Target: rpc.Str(a, "target"), VulnClass: rpc.Str(a, "vulnClass"),
				Endpoint: rpc.Str(a, "endpoint"), Param: rpc.Str(a, "param"), Surface: rpc.Str(a, "surface"),
				Title: rpc.Str(a, "title"), Evidence: rpc.Str(a, "evidence"), Impact: rpc.Str(a, "impact"),
				Confidence: rpc.Num(a, "confidence"), Severity: rpc.Str(a, "severity"), TaskID: rpc.Str(a, "taskId"),
			})
		},
	})
	s.Register(rpc.Tool{
		Name:        "listFindings",
		Description: "Bulgulari listeler.",
		Schema:      obj(map[string]any{"project": str("proje"), "status": str("new|verifying|confirmed|rejected|dup"), "target": str("hedef"), "surface": str("yuzey"), "minConfidence": num("esik"), "limit": num("adet")}),
		Handler: func(a map[string]any) (any, error) {
			return b.ListFindings(rpc.Str(a, "project"), rpc.Str(a, "status"), rpc.Str(a, "target"), rpc.Str(a, "surface"), rpc.Num(a, "minConfidence"), rpc.Int(a, "limit"))
		},
	})
	s.Register(rpc.Tool{
		Name:        "verifyFinding",
		Description: "Bir bulguyu bagimsiz dogrular. Bulan ajan kendi bulgusunu dogrulayamaz. Sadece bu arac confirmed uretir.",
		Schema:      obj(map[string]any{"id": str("finding id"), "verifier": str("dogrulayan ajan"), "result": str("confirmed|rejected"), "evidence": str("dogrulama kaniti")}, "id", "verifier", "result"),
		Handler: func(a map[string]any) (any, error) {
			return b.VerifyFinding(rpc.Str(a, "id"), rpc.Str(a, "verifier"), rpc.Str(a, "result"), rpc.Str(a, "evidence"))
		},
	})
	s.Register(rpc.Tool{
		Name:        "postMessage",
		Description: "Bir tartisma kanalina mesaj birakir. thread ornek: task:<id>, finding:<id>, topic:<ad>.",
		Schema:      obj(map[string]any{"project": str("proje"), "thread": str("kanal"), "author": str("yazan"), "body": str("mesaj"), "replyTo": num("yanit id")}, "thread", "author", "body"),
		Handler: func(a map[string]any) (any, error) {
			return b.PostMessage(rpc.Str(a, "project"), rpc.Str(a, "thread"), rpc.Str(a, "author"), rpc.Str(a, "body"), int64(rpc.Num(a, "replyTo")))
		},
	})
	s.Register(rpc.Tool{
		Name:        "readThread",
		Description: "Bir tartisma kanalindaki mesajlari okur.",
		Schema:      obj(map[string]any{"thread": str("kanal"), "since": num("unix ts"), "limit": num("adet")}, "thread"),
		Handler:     func(a map[string]any) (any, error) { return b.ReadThread(rpc.Str(a, "thread"), int64(rpc.Num(a, "since")), rpc.Int(a, "limit")) },
	})
	s.Register(rpc.Tool{
		Name:        "getUpdates",
		Description: "since ts sonrasi degisen gorev/bulgu/mesaj. Ajanlarin birbirinden haberdar oldugu kanal.",
		Schema:      obj(map[string]any{"project": str("proje filtresi"), "since": num("unix ts (0=hepsi)")}),
		Handler:     func(a map[string]any) (any, error) { return b.GetUpdates(rpc.Str(a, "project"), int64(rpc.Num(a, "since"))) },
	})
	s.Register(rpc.Tool{
		Name:        "listProjects",
		Description: "Board'daki projeleri ve gorev sayilarini listeler.",
		Schema:      obj(map[string]any{}),
		Handler:     func(a map[string]any) (any, error) { return b.ListProjects() },
	})
	s.Register(rpc.Tool{
		Name:        "setOrchestrator",
		Description: "Ana kararci (orchestrator) AI'yi atar: deepseek|claude|grok|codex|gemini|kimi|glm|cursor.",
		Schema:      obj(map[string]any{"model": str("model adi")}, "model"),
		Handler: func(a map[string]any) (any, error) {
			if err := b.SetConfig("orchestrator", rpc.Str(a, "model")); err != nil {
				return nil, err
			}
			return map[string]any{"ok": true, "orchestrator": rpc.Str(a, "model")}, nil
		},
	})
	s.Register(rpc.Tool{
		Name:        "getConfig",
		Description: "icma yapilandirmasini (orchestrator vb.) doner.",
		Schema:      obj(map[string]any{}),
		Handler:     func(a map[string]any) (any, error) { return b.AllConfig() },
	})
	s.Register(rpc.Tool{
		Name:        "skillList",
		Description: "Mevcut metodoloji skill playbook'larini listeler.",
		Schema:      obj(map[string]any{}),
		Handler:     func(a map[string]any) (any, error) { return store.List(), nil },
	})
	s.Register(rpc.Tool{
		Name:        "skillSuggest",
		Description: "Goreve/baglama en uygun skill'leri siralar. Hangi skill'i kullanacagina ajan kendi karar verir.",
		Schema:      obj(map[string]any{"query": str("gorev/baglam metni"), "limit": num("adet")}, "query"),
		Handler:     func(a map[string]any) (any, error) { return store.Suggest(rpc.Str(a, "query"), rpc.Int(a, "limit")), nil },
	})
	s.Register(rpc.Tool{
		Name:        "skillLoad",
		Description: "Bir skill playbook'unun tam icerigini doner.",
		Schema:      obj(map[string]any{"name": str("skill adi")}, "name"),
		Handler: func(a map[string]any) (any, error) {
			body, ok := store.Load(rpc.Str(a, "name"))
			if !ok {
				return map[string]any{"error": "skill yok"}, nil
			}
			return map[string]any{"name": rpc.Str(a, "name"), "body": body}, nil
		},
	})

	if err := s.Run(); err != nil {
		fmt.Fprintln(os.Stderr, "server hatasi:", err)
		os.Exit(1)
	}
}
