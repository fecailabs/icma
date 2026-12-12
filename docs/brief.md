# icma — tasarım özeti

Go ile yazıldı, tek binary, hafif/hızlı. Ortak tahta = tek SQLite (WAL, çok-process). İçerik-nötr
koordinasyon substratı: görev, bulgu, tartışma. Tek projeye bağlı değil — her proje izole (project
alanı / ayrı DB). İsim "icmâ": bir meselede ittifak/konsensüs — bağımsız doğrulama → `confirmed`
mekaniğinin birebir karşılığı.

## Kadro (8 model)
Hepsi aynı board'a kendi `icmaserver` süreciyle bağlanır. Ana kararcı configurable:
`icma orchestrator <model>` ya da `setOrchestrator` — DeepSeek/Claude/Grok/Codex/Gemini/Kimi/GLM/Cursor.

| AI | Erişim | Rol önerisi |
|----|--------|-------------|
| DeepSeek | API | Orchestrator / Exploiter |
| Claude | CLI | Verifier / Planner |
| Grok | CLI | Exploiter |
| Codex | CLI | Exploiter / dev |
| Gemini | CLI | Recon |
| Kimi | CLI + GUI | dev |
| GLM | GUI + API | Recon / dev |
| Cursor | CLI + GUI | dev / refactor |

## Bileşenler
- `cmd/icmaserver` — MCP stdio server (19 araç).
- `cmd/icma` — operatör CLI.
- `internal/board` — SQLite çekirdek: proje izolasyonu, atomik claim, dedup, bağımsız verify.
- `internal/scope` — advisory kapsam eşleştirici (domain/cidr/urlglob, deny>allow).
- `internal/rpc` — JSON-RPC 2.0 stdio MCP katmanı.
- `internal/skills` + `skills/` — playbook'lar; `skillSuggest` ile ajan kendi seçer.
- `roles/` — planner/recon/exploiter/verifier.

## Kanıt disiplini
- `postFinding`: `evidence` tekrar üretilebilir PoC, `impact` somut etki, `confidence` 0-1.
- `verifyFinding`: farklı bir ajan sıfırdan tekrar üretmeden `confirmed` yok (icmâ).
- Dev: `kind=dev`, ayrı worktree/branch, verifier = PR review.

## "Tek adrese görev" akışı
1. `icma task "<hedef>" --project X` üst görevi oluşturur (ya da `icma ask`).
2. Orchestrator üst görevi `addTask` ile alt görevlere böler, modele atar.
3. Ajanlar `claimTask` ile paylaşır, `getUpdates` ile haberdar olur, `topic` kanallarında tartışır,
   `skillSuggest`/`skillLoad` ile metodoloji çeker.
4. Bulgular `postFinding` → bağımsız `verifyFinding` → `confirmed`.

## Not
Scope advisory (disiplin, engel değil). Koordinasyon katmanı içerik üretmez; araçların işini
ajanlar kendi ortamlarında yapar, icma yalnız kanıtı ve koordinasyonu tutar.
