# Verification playbook

Amaç: bir bulguyu bağımsız tekrar üreterek `confirmed` ya da `rejected` yapmak.

## Kural
- Doğrulayan ajan, bulguyu bulan ajan OLAMAZ (`verifyFinding` bunu reddeder).
- Yalnızca `verifyFinding` bir bulguyu `confirmed` yapar.

## Adımlar
1. `listFindings(status=new)` ile sıradakini al.
2. `evidence`'daki adımları SIFIRDAN, kendi ortamında tekrar üret.
3. Üretildiyse: `verifyFinding(result=confirmed, evidence=kendi çıktın)`.
4. Üretilemediyse: `result=rejected` + neden; gerekiyorsa `topic` kanalında tartış.
5. Flaky/koşullu ise: koşulları netleştir, tekrar dene, sonra karar ver.

## Rapor kalitesi
- Confirmed bulgu, bir bug bounty raporuna doğrudan girebilecek nitelikte olmalı:
  net repro, net etki, net severity.
