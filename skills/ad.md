# Active Directory playbook

Yüzey: ad

## Sınıflar ve kanıt
- Kerberoasting / AS-REP roasting: elde edilen hash + kırılabilirlik kanıtı.
- Delegation (unconstrained/constrained/RBCD): kötüye kullanım zincirini adımla göster.
- ACL/ACE yanlış yapılandırmaları: GenericAll/WriteDacl gibi hakların nesne üzerinde ele geçirmeye dönüşümü.
- Yanal hareket: izin verilen kimlikle erişilen kaynak; etkiyi kanıtla.
- NTLM relay, zayıf GPO, parola politikaları.

## Disiplin
- Her adım hangi kimlikle, hangi komutla yapıldı yaz.
- Domain/segment scope dışına çıkma; `checkScope` ile doğrula.
- Etki: hangi hesaba/sisteme ayrıcalık kazanıldı, somut.

`postFinding` → `evidence` tekrar üretilebilir komut dizisi, `impact` ayrıcalık yükselişi.
