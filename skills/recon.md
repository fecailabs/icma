# Recon playbook

Amaç: saldırı yüzeyini eksiksiz çıkarmak ve her yeni yüzeyi tahtaya not düşmek.

## Adımlar
1. Scope'u oku (`listScope`). Her hedefi işlemeden önce `checkScope`.
2. Pasif: subdomain, ASN/IP aralığı, sertifika şeffaflığı, teknoloji parmak izi, açık portlar.
3. Aktif: dizin/endpoint keşfi, parametre keşfi, JS dosyalarından endpoint çıkarımı, API şema/doküman.
4. Her yeni yüzey → `addTask(kind=hunt, ...)` veya `postNote` benzeri `postMessage(thread=topic:recon)`.
5. Kimlik yüzeyleri: login, SSO, token uçları, parola sıfırlama, davet akışları.

## Çıktı
- Taze hedef listesi (host, port, servis, teknoloji).
- Parametreli endpoint envanteri.
- Şüpheli noktalar → hipotez olarak `postMessage`, exploiter'a devir.

Kanıt disiplini: her keşfi nasıl bulduğunu (komut/istek) birlikte yaz, tekrar üretilebilsin.
