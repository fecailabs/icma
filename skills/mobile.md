# Mobile playbook

Yüzey: mobile (android | ios)

## Sınıflar ve kanıt
- Sır/anahtar gömülü: statik çıkarım + çalışan kullanım kanıtı.
- Zayıf taşıma/pinning bypass: araya girme (MITM) ile ele geçen trafik.
- Yerel depolama: hassas verinin şifresiz saklanması (dosya/çıktı).
- IPC/intent/deeplink yüzeyi: dışarıdan tetiklenen ayrıcalıklı eylem.
- Backend API: mobil istemcinin çağırdığı uçlar web playbook ile ele alınır.

## Disiplin
- Statik (paket analizi) + dinamik (çalışma anı) kanıtı birlikte.
- Cihaz/hesap scope'u; `checkScope`.

`postFinding` → `evidence` adımlar + ekran/çıktı, `impact` somut veri/erişim.
