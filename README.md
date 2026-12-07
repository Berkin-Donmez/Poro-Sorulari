# Poro Soruları

Poro uygulamasının internetten indirdiği ek soru bölümleri (part 5 ve part 6).

Part 1–4 uygulamanın içinde gelir. Bu depoya eklenen sorular için uygulama
güncellemesi gerekmez: uygulama her açılışta, internet varsa `manifest.json`
dosyasına bakar, yeni ya da değişmiş konu dosyalarını indirir, denetler ve
telefonda saklar. Bir sonraki açılışta konu ekranında "Sorularla pekiştir
part 5 / part 6" adımları belirir. İnternet yoksa telefondaki son kopya
kullanılır.

Depo herkese açıktır ama yalnızca yöneticiler değişiklik yapabilir.

## Yapı

```
manifest.json                  # elle düzenlenmez; `npm run sorular` yazar
sorular/<ders-id>/<konu>.json  # her konu için bir dosya
```

Dosya yolu konu kimliğinden gelir: `tyt-matematik:kumeler` konusu
`sorular/tyt-matematik/kumeler.json` dosyasındadır.

## Konu dosyası

```json
{
  "schema": 1,
  "topicId": "tyt-matematik:kumeler",
  "parts": {
    "5": [
      {
        "id": "tyt-matematik:kumeler:p5-1",
        "kind": "coktan-secmeli",
        "difficulty": 2,
        "stem": "A = {1, 2, 3} kümesinin kaç alt kümesi vardır?",
        "options": [
          { "text": "8" },
          { "text": "6", "whyWrong": "Boş küme ve kümenin kendisi de alt kümedir." },
          { "text": "3", "whyWrong": "Yalnızca tek elemanlı alt kümeler sayılmış." },
          { "text": "9", "whyWrong": "Alt küme sayısı 2ⁿ'dir, n² değil." }
        ],
        "answerIndex": 0,
        "solution": "n elemanlı kümenin 2ⁿ alt kümesi vardır: 2³ = 8.",
        "hint": "Her eleman alt kümede ya vardır ya yoktur."
      }
    ]
  }
}
```

Part 6 eklenince `"5"` listesinin yanına `"6": [ … ]` gelir. Boş bölüm
yazılmaz (`"6": []` dosyayı geçersiz yapar); yalnızca sorusu olan bölümler
eklenir.

### Kurallar

Uygulama bu kuralları indirirken denetler. Tek bir sorun bile varsa o dosya
reddedilir ve telefondaki önceki sürümü kullanılmaya devam eder.

- Kimlik `<konu-id>:p5-<numara>` ya da `<konu-id>:p6-<numara>` biçimindedir
  ve dosyada bir kez geçer.
- `difficulty`: 1 kolay, 2 orta, 3 zor. `solution` zorunlu, `hint` isteğe bağlı.
- **Çoktan seçmeli** (`coktan-secmeli`): 4 ya da 5 şık, aynı metinli iki şık
  yok. **Her yanlış şıkta `whyWrong` zorunlu**; doğru şıkta `whyWrong` olmaz.
- **Boşluk doldurma** (`bosluk-doldurma`): metindeki her `___` için bir
  `blanks` öğesi: `{ "accepted": ["cevap", "eş anlamlı"], "display": "cevap" }`.
  `display` kabul listesinde olmalı.
- **Eşleştirme** (`eslestirme`): `prompt` ve en az 2 `pairs` öğesi
  (`{ "left": "…", "right": "…" }`); sol ve sağ öğeler kendi içinde farklı.
- Metin "altı çizili" diyemez; uygulama altını çizemiyor.
- Konunun uygulamada anlatımı olmalı ve soru part 1–4'teki bir soruyla aynı
  olmamalı.

## Yayınlama

Sorular uygulama deposunun yanında denetlenir (iki depo aynı klasörde,
`yks-kocu` ve `Poro-Sorulari`):

```bash
cd yks-kocu
npm run sorular              # denetler ve manifest.json'u yazar
cd ../Poro-Sorulari
git add -A
git commit -m "Kümeler part 5"
git push
```

Betik bir sorun bulursa manifesti yazmaz; düzeltip yeniden çalıştır.
Push'tan sonra GitHub'ın önbelleği yüzünden dosyaların telefonlara ulaşması
birkaç dakika sürebilir.

Bir konuyu geri çekmek için dosyasını silip `npm run sorular` ve push yeter;
uygulama bir sonraki açılışta o bölümleri de siler.

## Kullanıcıya haber verme

- **Telefon bildirimi:** `manifest.json` değişen her push'ta
  `.github/workflows/bildirim.yml` çalışır. Soru sayısı artan konular varsa
  bütün kullanıcılara tek bir bildirim gider (Firebase Cloud Messaging,
  `yeni-sorular` konusu), örneğin "Kümeler konusuna 12 yeni soru eklendi".
  Yalnızca düzeltme yaptıysan (soru sayısı artmadıysa) bildirim gitmez.
  Elle özel bir metin göndermek için: Actions > Yeni soru bildirimi > Run workflow.
- **Uygulama içi:** uygulama yeni soruları indirince "Yeni sorular geldi"
  kutusu çıkar; "Tamam" deyince kapanır.

Bildirim için deponun `FIREBASE_SERVICE_ACCOUNT` sırrında Firebase hizmet
hesabı anahtarı (JSON) durur. Sır yoksa iş akışı hata vermeden bildirimi atlar.
