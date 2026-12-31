# Feladatlista: Napi beszédgyakorló – V1

Terv: [plan.md](plan.md) · Specifikáció: [SPEC.md](../SPEC.md)

A T, F, E, H jelölések a specifikáció követelményei, az S1–S11 a sikerkritériumok.
Minden feladat akkor kész, ha a saját feltételein túl lefut: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

---

## 1. szakasz: Felvétel iPhone-on

### [x] 1. Projektváz (M)

Üres, de működő alkalmazás: a szerver kiszolgál egy magyar nyelvű kezdőoldalt.

- **Elfogadás**
  - [x] A `package.json` tartalmazza a specifikáció parancsait. Kivétel az `eval` (9. feladat) és a `test:e2e` (16. feladat), amelyek a saját feladatukkal kerülnek be.
  - [x] Az `npm start` a lefordított klienst szolgálja ki, a `/healthz` 200-at ad.
  - [x] A `.gitignore` kizárja ezeket: `.env`, `eval/videos/`, adatbázis, ideiglenes videók.
- **Ellenőrzés:** `npm run build && npm start`, majd az oldal megnyitása; egy minta egységteszt lefut
- **Függ ettől:** –
- **Fájlok:** `package.json`, `tsconfig.json`, `vite.config.ts`, `biome.json`, `src/server/index.ts`, `src/client/main.tsx`, `.gitignore`, `.env.example` (nagyrészt konfiguráció)

### [x] 2. Bejelentkezés (M) · S8

- **Elfogadás**
  - [x] Helyes jelszóval `HttpOnly`, `Secure`, `SameSite=Strict` süti jön létre; hibással érthető üzenet jelenik meg.
  - [x] Munkamenet nélkül a `/healthz` és a belépés kivételével minden `/api` végpont 401-et ad. A teszt az összes regisztrált útvonalat végigjárja.
  - [x] 5 hibás próbálkozás után 15 perc várakozás következik.
- **Ellenőrzés:** `npm test -- auth`; belépés és kilépés böngészőben
- **Függ ettől:** 1
- **Fájlok:** `src/server/auth/session.ts`, `src/server/routes/session.ts`, `src/client/screens/Login.tsx`, `scripts/hash-password.ts`, `tests/server/auth.test.ts`

### [x] 3. Kitelepítés a Fly.io-ra (S)

A Safari csak HTTPS-en engedi a kamerát, ezért már most kell egy valódi cím. **Előtte jóváhagyás kell.**

- **Elfogadás**
  - [x] Az oldal HTTPS-en, jelszóval védve elérhető.
  - [x] Az adatbázis helye tartós kötet, az automatikus leállítás ki van kapcsolva.
  - [x] Titok nincs sem a képfájlban, sem a repóban.
- **Ellenőrzés:** próbaépítés a Fly gépén ✓; `fly deploy` ✓; belépés iPhone-ról ✓
- **Függ ettől:** 2
- **Fájlok:** `Dockerfile`, `.dockerignore`, `fly.toml`

### [x] 4. Felvétel és visszanézés (M) · F1, F6

- **Elfogadás**
  - [x] Előlapi kamera tükrözött képpel, időmérővel, jelzéssel 1:00-nál és automatikus leállással 2:00-nál.
  - [x] A felvétel visszanézhető, majd újra felvehető vagy beküldhető.
  - [x] Megtagadott engedélynél és megszakadt felvételnél magyar üzenet és továbblépési lehetőség jelenik meg.
- **Ellenőrzés:** `npm test -- recorder`; felvétel asztali böngészőben
- **Függ ettől:** 1
- **Fájlok:** `src/client/lib/recorder.ts`, `src/client/screens/Record.tsx`, `src/client/screens/Review.tsx`, `tests/client/recorder.test.ts`

### [x] 5. Feltöltés (M) · F2, F3, F4

- **Elfogadás**
  - [x] Felvett és galériából választott MP4, MOV és WebM videó is feltölthető, látható állapotjelzővel.
  - [x] A 200 MB feletti, 30 másodpercnél rövidebb és 130 másodpercnél hosszabb videót a kliens és a szerver is elutasítja.
  - [x] Megszakadt hálózat után a küldés új felvétel nélkül megismételhető, és nem marad félkész fájl a szerveren.
- **Ellenőrzés:** `npm test -- upload`; feltöltés kikapcsolt, majd visszakapcsolt hálózattal
- **Függ ettől:** 2, 4
- **Fájlok:** `src/client/lib/upload.ts`, `src/server/routes/attempts.ts`, `src/server/db/schema.ts`, `src/server/db/attempts.ts`, `tests/server/upload.test.ts`

### A ellenőrzés: működik iPhone-on?

- [ ] Három 2 perces felvétel egymás után sikerül Safariban, hanggal együtt.
- [ ] A feltöltés Wi-Fi-n és mobilneten is végigmegy.
- [ ] Bejövő hívás vagy képernyőzár után az alkalmazás használható marad.
- [x] Galériából választott iPhone-videó is feltölthető.
- [ ] **Megállás:** a tulajdonos jóváhagyja a folytatást.

---

## 2. szakasz: Megbízható elemzés

### [x] 6. Szempontok, pontszámítás és mért adatok (M) · E6

- **Elfogadás**
  - [x] A 12 szempont, az öt pontsávos szintleírás és a 25/40/35-ös súlyozás a `rubric.ts` fájlban van.
  - [x] A „nem értékelhető” szempont kimarad az átlagból; ha egy teljes terület hiányzik, nincs összpontszám.
  - [x] A szó/perc és a töltelékszavak száma ismert magyar mintaszövegeken helyes.
- **Ellenőrzés:** `npm test -- scoring metrics --coverage`; a `scoring.ts` lefedettsége 100%
- **Függ ettől:** 1
- **Fájlok:** `src/shared/rubric.ts`, `src/shared/scoring.ts`, `src/shared/metrics.ts`, `tests/shared/scoring.test.ts`, `tests/shared/metrics.test.ts`

### [x] 7. Gemini-hívás (M) · E1–E4, E7, E8

Az elején ellenőrizni kell az Interactions API aktuális dokumentációját: videóbemenet, képkockaszám, JSON-séma, `store`.

- **Elfogadás**
  - [x] A prompt a `rubric.ts` szintleírásaiból épül fel, tartalmazza a biztató hangnemet, és kimondja, hogy az nem emelheti a pontszámot.
  - [x] A válasz átmegy a Zod-sémán; a hiányos vagy hibás válasz hibát ad, nem eredményt.
  - [x] Minden kérésben `store: false` van, és a Gemini-fájl törlése hiba esetén is megtörténik. Mindkettőt teszt ellenőrzi.
- **Ellenőrzés:** `npm test -- gemini`, hamis klienssel
- **Függ ettől:** 6
- **Fájlok:** `src/shared/schemas.ts`, `src/server/analysis/prompt.ts`, `src/server/analysis/gemini.ts`, `tests/server/gemini.test.ts`, `tests/server/prompt.test.ts`

### [x] 8. Elemzési folyamat és videótörlés (M) · F5, E7, S5

A 24 órás törlés (`cleanup.ts`) az 5. feladattal már elkészült, hogy próbavideó se maradjon a szerveren.

- **Elfogadás**
  - [x] A feltöltés után az elemzés a kliens nélkül is lefut. Hiba esetén egyszer magától, utána kézzel ismételhető.
  - [x] Siker után a videó azonnal, végleges hiba után legkésőbb 24 óra múlva törlődik. A szerver újraindítása sem hagy hátra fájlt vagy beragadt elemzést.
  - [x] A nap 11. elemzése érthető üzenettel elutasításra kerül.
- **Ellenőrzés:** `npm test -- pipeline cleanup`, léptetett órával
- **Függ ettől:** 5, 7
- **Fájlok:** `src/server/analysis/pipeline.ts`, `src/server/analysis/cleanup.ts`, `src/server/routes/attempts.ts`, `src/server/db/attempts.ts`, `tests/server/pipeline.test.ts`

### [x] 9. Pontszám-stabilitás mérése (S) · S3, S4, S10, S11

- **Elfogadás**
  - [x] Az `npm run eval -- --runs 5` videónként kiírja a pontok szórását, a legnagyobb eltérést, az időt és a token alapú költséget.
  - [x] Semleges hangnemmel és más képkockaszámmal is futtatható.
  - [x] Futás előtt kiírja a várható költséget, és megerősítést kér.
- **Ellenőrzés:** próbafutás hamis Gemini-szerverrel (kész), majd **jóváhagyás után** valódi videókkal (a B ellenőrzés része)
- **Függ ettől:** 7
- **Fájlok:** `eval/run.ts`, `eval/report.ts`, `tests/eval/report.test.ts`

### B ellenőrzés: megbízható a pontszám?

- [x] Videónként 3 futásból legfeljebb 5 pont az eltérés (S3). Mérve 2026-12-28: jó 2, gyenge 4, másik téma 4 pont.
- [x] A gyenge videó legalább 15 ponttal kevesebbet kap, mint a jó, és az előadásmód pontszáma is alacsonyabb (S4). Mérve: 36,3 és 68,7; előadásmód 36 és 66.
- Későbbre halasztva: a biztató hangnem legfeljebb 3 pontot változtat az átlagon (S11).
- [x] Egy elemzés legfeljebb 0,15 USD (S10), és 90 másodpercen belül elkészül (S2). Mérve: legfeljebb 0,064 USD és 62 másodperc, 65–79 másodperces videókkal.
- [ ] Az átirat egy videón kézzel ellenőrizve, a töltelékszavakkal együtt.
- [ ] **Megállás:** a tulajdonos elolvassa a visszajelzéseket, és hasznosnak tartja őket.

---

## 3. szakasz: Napi használat

### [x] 10. Témalista és napi témaválasztás (M) · T1, T2, T3

- **Elfogadás**
  - [x] Legalább 120 egyedi, magyar nyelvű téma van, amelyekről előzetes szaktudás nélkül lehet 1–2 percet beszélni.
  - [x] A téma budapesti idő szerint éjfélkor vált, óraátállításkor is; napközben állandó.
  - [x] Csere naponta egyszer lehetséges, ismétlés csak a lista elfogyása után.
- **Ellenőrzés:** `npm test -- topics`; a témalista átolvasása
- **Függ ettől:** 2
- **Fájlok:** `src/shared/topics.hu.json`, `src/server/topics.ts`, `src/server/routes/today.ts`, `src/server/db/schema.ts`, `tests/server/topics.test.ts`

### [x] 11. Kezdőlap és témaképernyő (M)

- **Elfogadás**
  - [x] A téma csak a gomb megnyomása után látszik, és a csere elérhető.
  - [x] A 30 másodperces visszaszámlálás átugorható, a végén a felvételi képernyő nyílik meg.
  - [x] A felvétel a megfelelő témához kapcsolódva kerül feltöltésre.
- **Ellenőrzés:** a teljes út böngészőben (automatikusan a 16. feladatban); kipróbálás 360 és 390 képpont szélességen
- **Függ ettől:** 4, 10
- **Fájlok:** `src/client/screens/Home.tsx`, `src/client/screens/Topic.tsx`, `src/client/App.tsx`, `tests/client/topic.test.tsx`

### [x] 12. Várakozó képernyő és eredmény (M) · E1–E4, E8, S6

- **Elfogadás**
  - [x] Az elemzés közben bezárt, majd újra megnyitott oldal a helyes állapotot mutatja.
  - [x] Az eredmény sorrendje: pontszám és változás, a három terület lenyitható sávja a 12 szemponttal, erősségek, fejlesztendők, fókuszterület, mért adatok, átirat, zárás.
  - [x] A „nem értékelhető” szempont és a sikertelen elemzés is érthetően jelenik meg.
- **Ellenőrzés:** `npm test -- result`; mintaadatokkal teljes, hiányos és sikertelen eredmény
- **Függ ettől:** 8
- **Fájlok:** `src/client/screens/Attempt.tsx`, `src/client/screens/Result.tsx`, `src/client/components/AreaBar.tsx`, `tests/client/result.test.tsx`

### [x] 13. Fókuszterület végigvitele (M) · E5, S7

- **Elfogadás**
  - [x] Az utolsó sikeres elemzés fókuszterülete látszik a kezdőlapon és a felvétel előtt.
  - [x] Az elemzés megkapja az előző fókuszterületet, és értékeli, mennyire sikerült. A korábbi pontokat szándékosan nem kapja meg, hogy ne azokhoz igazítsa az újakat; a javulást a program számolja ki (legalább 3 pont szempontonként).
  - [x] Az első próbálkozásnál nincs üres vagy kitalált összehasonlítás.
- **Ellenőrzés:** `npm test`, két egymást követő próbálkozással
- **Függ ettől:** 11, 12
- **Fájlok:** `src/server/analysis/prompt.ts`, `src/server/analysis/pipeline.ts`, `src/client/components/FocusCard.tsx`, `src/client/screens/Home.tsx`, `tests/server/pipeline.test.ts`

### [x] 14. Előzmények és grafikon (M) · H1, H3

- **Elfogadás**
  - [x] A grafikon az összpontszámot és a három területet mutatja; 0, 1 és 60 próbálkozással is olvasható.
  - [x] A modell vagy a szempontrendszer változását jelölés mutatja, és a vonal ott megszakad.
  - [x] Az adatok képernyőolvasóval is elérhetők.
- **Ellenőrzés:** `npm test -- history`; megtekintés mintaadatokkal
- **Függ ettől:** 12
- **Fájlok:** `src/client/screens/History.tsx`, `src/client/components/ScoreChart.tsx`, `src/server/routes/attempts.ts`, `tests/client/history.test.tsx`

### [x] 15. Korábbi elemzés megnyitása és törlése (S) · H2

- **Elfogadás**
  - [x] Minden korábbi elemzés teljes tartalma megnyitható.
  - [x] A törlés megerősítést kér, majd az elemzés a grafikonról és a listából is eltűnik.
- **Ellenőrzés:** `npm test -- pipeline`; a megerősítés böngészőben
- **Függ ettől:** 14
- **Fájlok:** `src/client/components/DeleteAttempt.tsx`, `src/server/routes/attempts.ts`, `tests/server/pipeline.test.ts`

### C ellenőrzés: teljes napi folyamat

- [ ] A témától az eredményig minden végigmegy iPhone-on, valódi elemzéssel. **Előtte jóváhagyás kell a kitelepítésre.**
- [ ] A második próbálkozás kitér az első fókuszterületére.
- [ ] **Megállás:** a tulajdonos jóváhagyja a felületet.

---

## 4. szakasz: Véglegesítés

### [x] 16. Végponttól végpontig tesztek (M)

- **Elfogadás**
  - [x] Chromiumban, hamis kamerával végigmegy a belépés, téma, felvétel, eredmény és előzmények útja.
  - [x] WebKitben ugyanez fájlfeltöltéssel fut végig.
  - [x] Hibás elemzés és megszakadt feltöltés is szerepel; egyik teszt sem hívja a valódi Gemini API-t.
- **Ellenőrzés:** `npm run test:e2e`, háromszor egymás után hiba nélkül
- **Függ ettől:** 13, 15
- **Fájlok:** `playwright.config.ts`, `e2e/{daily-flow,camera,failures}.spec.ts`, `e2e/{fixtures,steps,cookie-proxy}.ts`
- **Korlát:** a Playwright WebKitje Windowson nem tud videót lejátszani, ezért ott a videó hosszát a teszt adja meg. A felvételt és a visszanézést Safariban továbbra is valódi iPhone-on kell kipróbálni.

### [ ] 17. Akadálymentesség és mobilnézet (S) · S1, S9

- **Elfogadás**
  - [ ] Az automatikus WCAG 2.2 AA-ellenőrzés egyik képernyőn sem talál hibát.
  - [ ] 360 képpont szélességen nincs vízszintes görgetés, világos és sötét módban sem.
  - [x] A képernyők megjelenése kap egy polírozást (a tulajdonos kérése, 2026-12-28): témakártya, időjelző lámpák, szövegkiemelő.
  - [x] Alsó menü a fő oldalakon, új Szempontok oldallal (a tulajdonos kérése, 2026-12-31).
- **Ellenőrzés:** `npm run test:e2e -- a11y`; kézi próba VoiceOverrel
- **Függ ettől:** 16
- **Fájlok:** `e2e/a11y.spec.ts`, az érintett stílusfájlok

### [ ] 18. Éles átadás (S)

**Előtte jóváhagyás kell.**

- **Elfogadás**
  - [ ] Az S1–S11 sikerkritériumok mindegyike mért eredménnyel igazolt.
  - [ ] Az adatbázisról készül pillanatkép, és egy visszaállítási próba sikerült.
  - [ ] A `README.md` leírja a futtatást, a kitelepítést és a titkok cseréjét.
- **Ellenőrzés:** 10 valódi elemzés időmérése (S2); a sikerkritériumok tételes ellenőrzése
- **Függ ettől:** 17
- **Fájlok:** `README.md`, `fly.toml`
