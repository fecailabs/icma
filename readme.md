# icma

![icma IDE](docs/screenshot-ide.png)

Çok-ajanlı koordinasyon MCP server'ı — her proje için ortak tahta. Birden fazla AI (DeepSeek,
Claude, Grok, Codex, Gemini, Kimi, GLM, Cursor) aynı board'a bağlanır; görev alır, tartışır,
bulguları bağımsız doğrulamayla (icmâ / ittifak) kanıtlanabilir seviyeye çıkarır.

Tek binary, Go. Ortak durum: tek SQLite dosyası (WAL, çok-process güvenli). Hafif ve hızlı —
RAM kullanımı birkaç MB. Hem bug hunting hem geliştirme için, tek bir projeye bağlı değil.

## Kurulum
```
go build -o bin/icmaserver ./cmd/icmaserver
go build -o bin/icma ./cmd/icma
```
Tüm istemcilere kaydet (Claude, Codex, Cursor, Gemini, Kimi, GLM, Grok):
```
bash installmcp.sh
```

## Her proje için
Ortak board'da her proje izole. İki yol:
- `--project <ad>` (CLI) veya araç argümanı `project`.
- `ICMA_PROJECT` ortam değişkeni (varsayılan `default`).
- Dilersen her projeye ayrı DB: `ICMA_DB=/yol/proje.sqlite`.
`icma projects` tüm projeleri listeler.

## Parçalar
- `bin/icmaserver` — stdio MCP server. İstemciler çalıştırır.
- `bin/icma` — operatör CLI (task / say / ask / watch / orchestrator / scope / tasks / findings / projects).
- `skills/` — metodoloji playbook'ları (web, ad, mobile, cloud, dev, exploit, recon, verify). Yeni .md ekleyerek genişletilir.
- `roles/` — planner / recon / exploiter / verifier.

## MCP araçları (19)
checkScope, addScope, listScope, addTask, claimTask, releaseTask, listTasks,
postFinding, listFindings, verifyFinding, postMessage, readThread, getUpdates,
listProjects, setOrchestrator, getConfig, skillList, skillSuggest, skillLoad.

Çekirdek kurallar:
- `claimTask` atomik: iki ajan aynı görevi alamaz.
- `postFinding` parmak iziyle tekilleştirir (proje bazında).
- `verifyFinding`: bulan ajan kendi bulgusunu doğrulayamaz; sadece bu araç `confirmed` üretir (icmâ).
- `checkScope` advisory.
- `skillSuggest`: ajan göreve en uygun skill'i kendi seçer; `skillLoad` ile çeker.

## Her AI'yı ana kararcı atama
```
./bin/icma orchestrator deepseek      # claude / grok / codex / gemini / kimi / glm / cursor
```
Veya MCP `setOrchestrator`. Orchestrator = planner rolünü yürüten istemci; modeli sen seçersin.

## Operatör: görev ver ve tartış
```
./bin/icma task "acme.com IDOR avı" --project acme --kind hunt --model deepseek
./bin/icma ask  "exploit tarafını DeepSeek yürütsün, her bulguya PoC şart" --project acme
./bin/icma watch --project acme
./bin/icma findings --project acme --status confirmed
./bin/icma scope "*.acme.com" --project acme
```

## Ortam değişkenleri
- `ICMA_DB` — board dosyası (varsayılan `~/.icma/board.sqlite`).
- `ICMA_SKILLS` — skills klasörü (varsayılan binary yanındaki `skills/`).
- `ICMA_PROJECT` — varsayılan proje adı.
- `ICMA_LEASE` — görev kiralama süresi saniye (varsayılan 600).

## IDE (Tauri 2)
Kabuk: Tauri 2 + React + Vite + dockview + Tailwind v4 / shadcn, teal tema.
```
icma serve                      # board, localhost:8787
cargo tauri dev                 # repo kökünden; ui dev sunucusunu kendisi açar
npm --prefix ui run dev         # sadece web önizleme (localhost:5311, /api -> 8787 proxy)
```
Panel sözleşmesi:
- Her panel `ui/src/panels/<id>/index.js(x)` içinden default React bileşeni export eder; kabuk onu otomatik bulur (lazy). Dosya yoksa yer tutucu ve board görev durumu görünür.
- Bileşen props: `project`, `endpoint` (board `/api/state`), `shell` (`project`, `setProject`, `board`, `open(id)`), `panelApi`, `containerApi`.
- Kimlikler: agents, kanban, findings, editor, browser, terminal, chat, skills, mcp, settings (`ui/src/app/registry.js`).
- Tema: `@/theme` (`palette`, `monacoTheme`, `xtermTheme`), shadcn primitifleri `@/components/ui`.
- Rust komutları `src-tauri/src/<modül>.rs`; `lib.rs` içindeki `generate_handler!` listesine eklenir.
