# Development playbook (void'i geliştirme)

Amaç: birden çok AI'nın void kod tabanına çakışmadan, kanıtlı katkı yapması.

## Akış
1. `claimTask(kind=dev)` ile iş üstlen; aynı dosyaya iki ajan dokunmaz (payload'da dosyalar yazılı).
2. Ayrı git worktree/branch; küçük, odaklı commit.
3. Değişiklik için gerekçe ve test → `postMessage(thread=task:ID)`.
4. Bitince `releaseTask(status=done, result=...)` ve PR/branch bilgisini yaz.

## Kalite çıtası (verifier = PR review)
- Build geçer, testler yeşil; kanıtı (komut + çıktı) `result`'a ekle.
- Başka bir ajan bağımsız test etmeden merge yok.
- Commit sonu: hangi ajan yazdı + Co-Authored-By.

Tartışma tasarımda önce: yaklaşım kararını `topic:dev` kanalında aç, orchestrator karar versin.
