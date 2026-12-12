# Web application playbook

Yüzey: web | api

## Sınıflar ve kanıt
- IDOR / BOLA: iki hesapla aynı nesneye eriş; `confidence` için yetkisiz erişimin HTTP yanıtını kanıt yaz.
- AuthZ/AuthN bypass: rol/izin sınırını aşan istek + yanıt farkı.
- SQLi: hata/boolean/time-based ayrımı; PoC'de tek, tekrar üretilebilir istek ver.
- SSRF: dışa/iç ağa isteği kanıtla (OOB collaborator kaydı veya iç yanıt).
- XSS: tetiklenen bağlam + çalışan PoC (stored ise kalıcılık kanıtı).
- SSTI / deserialization / file upload / path traversal: etkiyi (okuma/çalıştırma) gösteren somut çıktı.
- JWT: alg:none, zayıf imza, kid injection; değiştirilmiş token ile yetki kazanımı.

## Her bulgu için `postFinding`
- `evidence`: adım adım tekrar üretilebilir istek(ler), ham request/response.
- `impact`: saldırganın elde ettiği somut şey.
- `confidence`: doğrulanabilirlik; emin değilsen düşük tut ve `topic` kanalında tartışmaya aç.

Doğrulanmamış bulgu `confirmed` değildir; verifier bağımsız tekrar üretmeli.
