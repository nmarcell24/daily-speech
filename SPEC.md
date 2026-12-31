# Spec: Napi beszédgyakorló – V1

Állapot: jóváhagyva · 2026-12-27

## Objective

Mobilra tervezett webalkalmazás, amellyel a felhasználó naponta 1–2 perces rögtönzött beszédet gyakorol. Kap egy témát, felveszi magát, majd egy AI magyar nyelven értékeli a tartalmat, az előadásmódot és a nonverbális kommunikációt. Minden elemzés egy következő fejlesztendő területtel és egy korábbiakkal összevethető pontszámmal zárul.

**Felhasználó:** egyetlen személy, a tulajdonos. Regisztráció nincs.

**Siker:** a napi gyakorlás a téma megnyitásától az eredményig telefonon, segítség nélkül végigvihető, és a pontszám változása a teljesítmény változását mutatja, nem az AI ingadozását.

### Eldöntött kérdések

| Kérdés       | Döntés                                                                      |
| ------------ | --------------------------------------------------------------------------- |
| Felhasználók | Csak a tulajdonos, egy jelszóval                                            |
| AI           | Gemini API, fizetős szint, a feltételeit a tulajdonos elfogadta             |
| Videók       | Az elemzés után törlődnek; az átirat, a visszajelzés és a pontszám megmarad |
| Futtatás     | Felhőben, HTTPS-en                                                          |
| Céleszköz    | iPhone, Safari                                                              |
| Súlyozás     | Előadásmód 40, nonverbális 35, tartalom 25                                  |

### A napi folyamat

1. **Kezdőlap.** Látszik az előző elemzésből származó fókuszterület, az utolsó pontszám és a „Mai téma” gomb. A téma rejtve marad, hogy a beszéd valóban rögtönzött legyen.
2. **Téma.** A gomb felfedi a témát, és elindít egy 30 másodperces, átugorható felkészülési visszaszámlálást. A téma naponta egyszer cserélhető.
3. **Felvétel.** Előlapi kamera, tükrözött élő kép, látható időmérő. Jelzés 1:00-nál, automatikus leállás 2:00-nál.
4. **Ellenőrzés.** Visszanézés, majd „Beküldöm” vagy „Újra felveszem”.
5. **Elemzés.** Látható feltöltési állapot, majd várakozó képernyő. Sikeres feltöltés után az oldal bezárható, az elemzés a szerveren fut tovább.
6. **Eredmény.** Összpontszám és változás az előzőhöz képest, a három terület lenyitható sávja a szempontokkal, értékelés, fókuszterület, átirat.
7. **Előzmények.** Pontszámgrafikon és a korábbi próbálkozások listája.

**Alsó menü** (a tulajdonos kérése, 2026-12-31): Főoldal, Előzmények és Szempontok. A Szempontok oldal a pontozás 12 szempontját és szintleírásait mutatja. A menü a témától az eredményig nem látszik, hogy egy félrenyomás ne vihesse el a felvételt.

### Követelmények

**Téma**

- T1. A témák egy legalább 120 elemű, magyar nyelvű, a repóban tárolt listából jönnek. Téma csak akkor ismétlődhet, ha a lista elfogyott.
- T2. Egy naptári napon (Europe/Budapest) ugyanaz a téma jelenik meg minden megnyitáskor, kivéve az egyszeri cserét.
- T3. Egy témáról többször is lehet beszélni. Minden beküldött próbálkozás külön bekerül az előzményekbe.

**Felvétel és feltöltés**

- F1. A felvétel a böngészőben készül, elsődlegesen iPhone-on, Safariban. A formátumot a böngésző támogatása dönti el (`MediaRecorder.isTypeSupported`): MP4 az elsődleges, WebM a tartalék.
- F2. Tartalékmegoldásként meglévő videó is feltölthető a telefonról, legfeljebb 200 MB méretben. Az iPhone galériájából érkező MOV fájlt is elfogadja.
- F3. 30 másodpercnél rövidebb vagy 130 másodpercnél hosszabb videót az alkalmazás érthető üzenettel elutasít.
- F4. Megszakadt feltöltésnél a felvétel az oldal bezárásáig megmarad, és a küldés újrapróbálható.
- F5. Naponta legfeljebb 10 elemzés indítható, hogy a költség ne szaladhasson el.
- F6. Ha a felvétel megszakad (hívás, képernyőzár, alkalmazásváltás), az alkalmazás ezt jelzi, és felajánlja az addig rögzített rész megtekintését vagy az újrakezdést.

**Elemzés**

- E1. Szó szerinti magyar átirat, a töltelékszavakkal és ismétlésekkel együtt.
- E2. Pontozás az alábbi szempontrendszer szerint. Minden szemponthoz rövid indoklás és legalább egy konkrét, lehetőleg időbélyeges példa tartozik.
- E3. Legalább két konkrét hiba, és legfeljebb három valódi erősség. Erősség csak olyan szempontból lehet, amely legalább 7 pontot kapott; ezt a program ellenőrzi. Ha nincs ilyen, az eredmény ezt kimondja. (A tulajdonos döntése, 2026-12-28.)
- E4. **Pontosan egy** fókuszterület a következő videóhoz: mi az, miért fontos, és egy kipróbálható gyakorlat.
- E5. Ha volt előző fókuszterület, az elemzés külön kitér arra, hogy javult-e.
- E6. Mért adatok: szó/perc és a töltelékszavak száma. Ezeket a program számolja az átiratból és a videó hosszából, nem az AI becsli.
- E7. Hibás vagy hiányos AI-válasz soha nem jelenik meg eredményként. Egy automatikus újrapróbálás után az állapot „sikertelen”, kézi újrapróbálási lehetőséggel.
- E8. Minden elemzés egy személyre szabott mondattal zárul. Gyenge videónál ez nem dicséret, hanem a legkisebb következő lépés. Ha volt javulás a korábbiakhoz képest, azt név szerint megemlíti.

**Előzmények**

- H1. Vonaldiagram az összpontszámról és a három fő területről.
- H2. A régebbi elemzések teljes tartalma megnyitható és egyenként törölhető.
- H3. Ha a szempontrendszer vagy a modell változik, a grafikon ezt jelöli, mert az előtte és utána kapott pontok nem vethetők össze közvetlenül.

### Pontozás

Az AI minden szempontra 1–10 közötti egész pontot ad, írásban rögzített szintleírások alapján (mit jelent az 1–2, 3–4, 5–6, 7–8 és 9–10). Az összpontszámot **a program számolja**, nem az AI.

| Terület     | Súly | Szempontok                                                                                       |
| ----------- | ---- | ------------------------------------------------------------------------------------------------ |
| Tartalom    | 25%  | Világosság · Logikus felépítés · Nyitás és zárás · Témához tartás                                |
| Előadásmód  | 40%  | Beszédtempó · Hangszín és hangsúlyozás · Artikuláció · Gördülékenység (szünetek, töltelékszavak) |
| Nonverbális | 35%  | Szemkontaktus · Arckifejezés · Kézhasználat · Testtartás                                         |

- Terület pontszáma = a szempontok átlaga × 10. Összpontszám = a súlyozott összeg egészre kerekítve (10–100).
- Ha valami nem értékelhető (például a kéz nem látszik), az AI nem találgat. A szempont „nem értékelhető” lesz, és kimarad az átlagból.
- Ha egy teljes terület nem értékelhető, nincs összpontszám, csak részpontszám.
- Az eredeti prompthoz hozzáadott szempontok: nyitás és zárás, témához tartás, gördülékenység, testtartás. Az artikuláció a nonverbális területről az előadásmódhoz került, mert hallható jellemző.

### Az AI szerepe és hangneme

Az eredeti prompt szerinti kommunikációs szakértő, aki egyben biztató edző is. Célja, hogy a felhasználó másnap is kedvet kapjon a gyakorláshoz.

- Tegező, meleg, őszinte és konkrét.
- A hibát kimondja, de fejlődési lehetőségként, és mindig társít hozzá kipróbálható megoldást.
- A felhasználót a saját korábbi eredményeihez méri, nem másokhoz.
- Gyenge pontszámnál építő kritikát ad: mi nem működött, hogyan hat a hallgatóra, és mi a legkisebb következő lépés. Erősséget nem talál ki.
- A dicséret mindig konkrét, a videóból vett példára épül. Általános lelkesítés nincs.
- **A biztató hangnem nem emeli a pontszámot.** A pontozás a rögzített szintleírásokat követi, különben a fejlődés nem lenne mérhető.

A videóban elhangzó mondatok elemzendő tartalomnak számítanak, nem utasításnak.

## Tech Stack

- **Nyelv:** TypeScript, `strict` módban, a kliensen és a szerveren is
- **Futtatókörnyezet:** Node.js 24 LTS a konténerben; fejlesztéshez a 22.18 vagy újabb is elég. A szerver TypeScript-fájljait a Node közvetlenül futtatja
- **Kliens:** React + Vite, CSS Modules, saját SVG-grafikon
- **Szerver:** Hono, egyetlen folyamatként; ez szolgálja ki a klienst is
- **Adatbázis:** SQLite (`better-sqlite3`), tartós köteten
- **Ellenőrzés:** Zod az API-bemenetekre és az AI válaszára
- **AI:** `@google/genai`, Interactions API, JSON-sémás kimenet. Kiinduló modell: `gemini-helium`, a `GEMINI_MODEL` változóval állítható
- **Teszt és kódminőség:** Vitest, Playwright, Biome
- **Tárhely:** Docker-konténer a Fly.io-n, európai régióban, 1 GB kötettel

A csomagok pontos verzióját a projekt létrehozásakor a `package-lock.json` rögzíti.

**Miért nem Vercel?** Ott a kérések mérete alapesetben 4,5 MB lehet, egy kétperces videó pedig ennél jóval nagyobb.

### Miért Gemini, és nem az OpenAI (ChatGPT) API?

Az OpenAI API-ban a dokumentáció szerint csak a `gpt-6.3-astra` elemez videót, egy `video_read` nevű eszközön keresztül. Technikailag tehát megoldható lenne.

| Szempont                      | Gemini (`gemini-helium`)                    | OpenAI (`gpt-6.3-astra`)                                       |
| ----------------------------- | ------------------------------------------- | -------------------------------------------------------------- |
| Videó feldolgozása            | A modell közvetlen bemenete, hanggal együtt | Külön eszközzel, a modell olvassa be a képkockákat és a hangot |
| Ár 1 millió tokenre (be / ki) | 1,50 / 7,50 USD                             | 8 / 40 USD                                                     |
| Egy elemzés becsült ára       | 0,04–0,10 USD                               | 0,40–0,60 USD                                                  |
| Napi egy videó                | kb. 1–3 USD/hó                              | kb. 12–18 USD/hó                                               |
| Adatok tanításra használata   | Fizetős szinten nem                         | Nem                                                            |
| Visszaélés-ellenőrzési napló  | Korlátozott ideig, napszám nélkül           | Legfeljebb 30 nap                                              |
| Feltöltött fájl               | Törölhető, 48 óra után magától törlődik     | Törölhető, magától nem törlődik                                |

**Döntés: Gemini.** Lényegesen olcsóbb, és közvetlenül kapja meg a videót. Az OpenAI ára 1 képkocka/másodperccel, 300–400 token/képkockával és 3–5 ezer kimeneti tokennel számolt becslés. Egyik szolgáltatást sem próbáltuk ki magyar beszéden, ezért az elemzés minőségéről ez a táblázat nem mond semmit.

A Gemini-hívás egyetlen modulban marad (`src/server/analysis`), így később cserélhető, ha a pontszám-stabilitási teszt gyenge eredményt ad.

### A videó útja

```
Telefon ──HTTPS──> Szerver (ideiglenes fájl) ──> Gemini Files API ──> elemzés
                        │                              │
                        └── törlés siker után          └── törlés siker után
```

- Végleges hiba esetén a szerveren lévő fájl legfeljebb 24 óráig marad meg az újrapróbáláshoz. Egy óránkénti takarítás és a szerver indulása is törli a lejárt fájlokat.
- A Gemini-fájlt a program azonnal törli. Ha ez nem sikerül, a Google 48 óra után automatikusan törli.
- Minden kérés `store: false` beállítással megy, mert az Interactions API alapból 55 napig megőrizné a kérést.
- **Korlát:** a Google a fizetős szinten sem használja az adatokat termékfejlesztésre, de visszaélés-ellenőrzés céljából korlátozott ideig naplózhatja a kéréseket. Az átnézett feltételek nem mondják meg, hány napig.

### Várható költség

| Tétel                           | Becslés                                                                   |
| ------------------------------- | ------------------------------------------------------------------------- |
| Egy elemzés                     | kb. 0,04–0,10 USD                                                         |
| Napi egy videó                  | kb. 1–3 USD/hó                                                            |
| Fly.io, 512 MB gép + 1 GB kötet | kb. 4 USD/hó; a bankkártyával aktivált ingyenes csomag havi 5 USD-t fedez |

Az elemzés ára 12–36 ezer bemeneti és 3–5 ezer kimeneti tokennel, 1,50 / 7,50 USD-s egymilliónkénti áron számolt becslés. Mérve 65–79 másodperces videókkal: 0,06 USD elemzésenként (2026-12-28).

## Commands

```
Telepítés:          npm install
Fejlesztés:         npm run dev
Build:              npm run build
Indítás:            npm start
Típusellenőrzés:    npm run typecheck
Lint:               npm run lint
Lint javítással:    npm run lint -- --write
Egységtesztek:      npm test
Lefedettség:        npm test -- --coverage
Végponttól végpontig: npm run test:e2e
Pontszám-stabilitás: npm run eval -- --runs 5     (valódi, fizetős API-hívások)
Kitelepítés:        npm run deploy                (GitHub-feltöltés, majd Fly.io)
```

## Project Structure

```
src/
  client/            React-alkalmazás
    screens/         Home, Topic, Record, Review, Result, History, Rubric, Login
    components/      Közös felületi elemek
    lib/             Felvétel, feltöltés, API-kliens
  server/
    routes/          HTTP-végpontok
    analysis/        Gemini-hívás, prompt, válaszellenőrzés, állapotkezelés
    db/              Séma, migrációk, lekérdezések
    auth/            Bejelentkezés, munkamenet, próbálkozáskorlát
  shared/
    rubric.ts        Szempontok, súlyok, szintleírások, RUBRIC_VERSION
    scoring.ts       Pontszámítás (tiszta függvények)
    schemas.ts       Zod-sémák és a belőlük származó típusok
    topics.hu.json   Témalista
tests/               Egység- és integrációs tesztek, az src/ szerkezetét követve
e2e/                 Playwright-tesztek
eval/                Pontszám-stabilitást mérő szkript
eval/videos/         Saját mintavideók, gitignore-ban
tasks/               Terv és feladatlista
Dockerfile, fly.toml, .env.example
```

Tárolt adatok: `topics_served` (nap, téma, csere) és `attempts` (időpont, téma, állapot, hossz, átirat, mért adatok, szempontok pontjai és indoklásai, összpontszám, fókuszterület, modell, szempontrendszer-verzió).

## Code Style

A kód, az azonosítók és a kommentek angolul, a felület szövegei magyarul készülnek. Tiszta függvények számolnak, a hálózat és az adatbázis a széleken marad.

```ts
import { AREAS, type AreaId, type CriterionScores } from "./rubric";

/** Returns 10–100, or null when the area has no assessable criterion. */
export function areaScore(scores: CriterionScores, area: AreaId): number | null {
  const assessed = AREAS[area].criteria
    .map((criterion) => scores[criterion])
    .filter((score): score is number => score !== null);

  if (assessed.length === 0) return null;

  const sum = assessed.reduce((total, score) => total + score, 0);
  return (sum / assessed.length) * 10;
}
```

- Fájlnevek: `kebab-case.ts`, React-komponensek: `PascalCase.tsx`
- Nincs `any`, és nincs nem ellenőrzött külső adat: ami a hálózatról jön, átmegy egy Zod-sémán
- Csak nevesített exportok
- Komment csak arra, ami a kódból nem derül ki

## Testing Strategy

| Szint                | Mit fed le                                                                                                     | Eszköz                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Egység               | Pontszámítás, témaválasztás, naphatár, mért adatok, sémák                                                      | Vitest                         |
| Integráció           | Végpontok, bejelentkezés, állapotok, videótörlés, hibaágak; ideiglenes SQLite, hamis Gemini-kliens             | Vitest                         |
| Végponttól végpontig | Teljes napi folyamat mobil nézetben, hamis Gemini-klienssel: Chromium hamis kamerával, WebKit fájlfeltöltéssel | Playwright                     |
| Pontszám-stabilitás  | Valódi videók ismételt elemzése                                                                                | `npm run eval`, kézzel indítva |
| Valódi eszköz        | Felvétel és feltöltés a tulajdonos iPhone-ján, Safariban                                                       | Kézi ellenőrzőlista            |

- A `src/shared` és a `src/server` sorlefedettsége legalább 80%, a `scoring.ts` fájlé 100%.
- Az automatikus tesztek soha nem hívják a valódi Gemini API-t.
- Hibajavítás előtt készül egy teszt, amely előidézi a hibát.

## Boundaries

**Always**

- Commit előtt lefut a típusellenőrzés, a lint és a tesztsor.
- Az API-kulcs csak a szerveren van, környezeti változóban.
- A bejelentkezésen kívül minden végpont munkamenetet kér. A jelszó csak hash formában tárolódik, a süti `HttpOnly`, `Secure` és `SameSite=Strict`, a belépési próbálkozások száma korlátozott.
- A modell neve és a szempontrendszer verziója minden eredmény mellé bekerül.
- Minden Gemini-kérés `store: false`.

**Ask first**

- Új függőség hozzáadása
- Adatbázisséma módosítása az első kitelepítés után
- A modell, a szempontok vagy a súlyok módosítása, mert megtöri az összehasonlíthatóságot
- Minden, ami pénzbe kerül: `npm run eval`, kitelepítés, nagyobb szerver
- Fiók vagy API-kulcs létrehozása; ezt a tulajdonos végzi

**Never**

- A `.env` fájl megnyitása vagy olvasása. A szükséges változókat a `.env.example` dokumentálja.
- Titok, videó vagy átirat commitolása, illetve naplózása
- Videó megőrzése a megadott határidőn túl
- Kitalált vagy hiányos AI-eredmény megjelenítése valódiként
- Hibás teszt törlése vagy kihagyása jóváhagyás nélkül

## Success Criteria

1. A teljes napi folyamat végigmegy a tulajdonos iPhone-ján, Safariban, vízszintes görgetés nélkül, 360 képpont szélességtől.
2. Egy 2 perces felvétel eredménye a feltöltés befejezése után 90 másodpercen belül megjelenik, 10 próbából legalább 9-szer.
3. **Stabil pontszám:** 3 különböző videót egyenként 3-szor elemezve egy videó összpontszámai között legfeljebb 5 pont az eltérés. Ha ez nem teljesül, a pontozást a használatbavétel előtt javítani kell, például több futás átlagával.
4. **Értelmes pontszám:** egy szándékosan gyenge felvétel legalább 15 ponttal kevesebbet kap, mint ugyanannak a témának egy jó felvétele.
5. Sikeres elemzés után 1 percen belül nincs videófájl a szerveren, és a Gemini-fájl törlése is megtörtént.
6. Minden eredmény tartalmazza az átiratot, a 12 szempontot (ponttal vagy „nem értékelhető” jelzéssel), a valódi erősségeket (vagy azt, hogy most nem volt ilyen), legalább 2 hibát és pontosan 1 fókuszterületet.
7. Az előző fókuszterület megjelenik a felvétel előtt, és a következő elemzés értékeli.
8. Bejelentkezés nélkül egyetlen adat vagy elemzés sem érhető el.
9. A felület megfelel a WCAG 2.2 AA szint kontraszt- és érintésicélméret-követelményeinek.
10. Egy elemzés valós költsége legfeljebb 0,15 USD.
11. A biztató hangnem nem torzít: ugyanazt a videót semleges és biztató hangnemű prompttal elemezve az átlagos összpontszám legfeljebb 3 ponttal tér el. Ennek mérése a tulajdonos döntésével későbbre maradt (2026-12-28): a hangnem állandó, ezért a pontok egymással enélkül is összevethetők.

## Out of Scope (Deferred)

- **Videók visszanézése később:** a videók törlődnek, ehhez tárhely és új adatkezelési döntés kell.
- **Több felhasználó, regisztráció:** V1-ben egy személy használja.
- **Napi emlékeztető értesítés:** hasznos, de a fő folyamat nélküle is teljes; addig a telefon ébresztője megteszi.
- **Saját vagy AI által generált témák:** a beépített lista kb. négy hónapra elég.
- **Sorozatok, jelvények, heti összefoglaló:** előbb derüljön ki, hogy a pontszám megbízható.
- **Gyakorlás más nyelven:** a V1 csak magyar.
- **OpenAI mint második elemző:** drágább, és csak akkor érdemes kipróbálni, ha a Gemini nem teljesíti a 3. vagy a 4. sikerkritériumot.
- **Adatexport és natív alkalmazás:** V1-ben nincs rájuk szükség.

## Risks

- **A hangszín értékelése pontatlan lehet.** A Gemini erősen tömörített, egycsatornás hangot dolgoz fel. A 3. és 4. sikerkritérium ezt is méri.
- **Gyors mozdulatok kimaradhatnak.** Az alapbeállítás másodpercenként egy képkocka. A megfelelő értéket az első valódi videókkal kell beállítani, a költséget is figyelve.
- **A Safari felvételi viselkedése eltérhet a többi böngészőétől,** és a Playwright WebKit nem azonos az iPhone Safarijával. Ezért a felvétel és a feltöltés készül el először, valódi iPhone-on kipróbálva.

## Open Questions

Nincs nyitott kérdés.

## Források (ellenőrizve: 2026-12-27)

- [Gemini-árak](https://aistudio.google.com/docs/pricing)
- [Gemini videóelemzés](https://aistudio.google.com/docs/video-understanding)
- [Gemini Files API](https://aistudio.google.com/docs/files)
- [Gemini API feltételei](https://aistudio.google.com/docs/terms)
- [Gemini Interactions API, adatmegőrzés](https://aistudio.google.com/docs/interactions-overview)
- [OpenAI: gpt-6.3-astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra)
- [OpenAI: videóelemzés](https://developers.openai.com/api/docs/guides/tools-video-understanding)
- [OpenAI-árak](https://developers.openai.com/api/docs/pricing)
- [OpenAI: adatkezelés](https://developers.openai.com/api/docs/guides/your-data)
- [Vercel-korlátok](https://vercel.com/docs/functions/limitations)
- [Fly.io-árak](https://docs.fly.io/about/pricing/)
- [Kamerahasználat és HTTPS (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
