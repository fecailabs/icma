# Cloud playbook

Yüzey: cloud

## Sınıflar ve kanıt
- Açık depolama (bucket/blob): listeleme/okuma/yazma kanıtı + veri hassasiyeti.
- IAM aşırı izin / privilege escalation: zinciri adımla, kazanılan yetkiyi göster.
- Metadata servisi (IMDS) via SSRF: alınan geçici kimlik bilgisi kanıtı.
- Açık yönetim uçları, zayıf anahtar yönetimi, misconfig güvenlik grupları.
- CI/CD ve secret sızıntısı: erişilen sır + kullanım etkisi.

## Disiplin
- Hesap/abonelik/proje scope'u; `checkScope`.
- Yıkıcı işlem yok; okuma/kanıt düzeyinde kal, etkiyi minimumla göster.

`postFinding` → `evidence` tekrar üretilebilir çağrılar, `impact` erişim sınırı.
