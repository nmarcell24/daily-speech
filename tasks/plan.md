# Megvalósítási terv: Napi beszédgyakorló – V1

Forrás: [SPEC.md](../SPEC.md) · Feladatok részletesen: [todo.md](todo.md) · Állapot: jóváhagyva, folyamatban

## Áttekintés

A két legnagyobb bizonytalanság kerül előre: működik-e a felvétel iPhone-on, Safariban, és elég megbízható-e a Gemini pontozása. Amíg ez a kettő nincs valódi eszközön és valódi videóval igazolva, a felület többi része nem készül el. Ha valamelyik elbukik, így kevés munka vész el.

## Sorrend

```
1 Projektváz ─> 2 Bejelentkezés ─> 3 Kitelepítés ─> 4 Felvétel ─> 5 Feltöltés
                                                                      │
                                              A ELLENŐRZÉS: iPhone, Safari
                                                                      │
6 Pontszámítás ─> 7 Gemini-hívás ─> 8 Elemzési folyamat ─> 9 Stabilitásmérő
                                                                      │
                                         B ELLENŐRZÉS: megbízható a pontszám?
                                                                      │
10 Napi téma ─> 11 Kezdőlap és téma ─> 12 Eredmény ─> 13 Fókuszterület ─> 14 Előzmények ─> 15 Törlés
                                                                      │
                                                 C ELLENŐRZÉS: teljes napi folyamat
                                                                      │
16 Végponttól végpontig tesztek ─> 17 Akadálymentesség ─> 18 Éles átadás
```

## Feladatok

| #              | Feladat                                 | Méret | Függ ettől |
| -------------- | --------------------------------------- | ----- | ---------- |
| **1. szakasz** | **Felvétel iPhone-on**                  |       |            |
| 1              | Projektváz                              | M     | –          |
| 2              | Bejelentkezés                           | M     | 1          |
| 3              | Kitelepítés a Fly.io-ra                 | S     | 2          |
| 4              | Felvétel és visszanézés                 | M     | 1          |
| 5              | Feltöltés                               | M     | 2, 4       |
| **2. szakasz** | **Megbízható elemzés**                  |       |            |
| 6              | Szempontok, pontszámítás és mért adatok | M     | 1          |
| 7              | Gemini-hívás                            | M     | 6          |
| 8              | Elemzési folyamat és videótörlés        | M     | 5, 7       |
| 9              | Pontszám-stabilitás mérése              | S     | 7          |
| **3. szakasz** | **Napi használat**                      |       |            |
| 10             | Témalista és napi témaválasztás         | M     | 2          |
| 11             | Kezdőlap és témaképernyő                | M     | 4, 10      |
| 12             | Várakozó képernyő és eredmény           | M     | 8          |
| 13             | Fókuszterület végigvitele               | M     | 11, 12     |
| 14             | Előzmények és grafikon                  | M     | 12         |
| 15             | Korábbi elemzés megnyitása és törlése   | S     | 14         |
| **4. szakasz** | **Véglegesítés**                        |       |            |
| 16             | Végponttól végpontig tesztek            | M     | 13, 15     |
| 17             | Akadálymentesség és mobilnézet          | S     | 16         |
| 18             | Éles átadás                             | S     | 17         |

A feladatok sorban készülnek. Párhuzamosítani csak a 6. és a 10. feladatot lehetne, de ekkora projektnél ez nem éri meg.

## Technikai döntések

- **Feltöltés nyers adatfolyamként.** A videó közvetlenül lemezre íródik, nem kerül a memóriába. Így 512 MB-os gépen is elfér a 200 MB-os fájl.
- **Az elemzés a szerveren belüli háttérfeladat.** Külön várólista-szolgáltatás egy felhasználónál fölösleges. Az állapot az adatbázisban van: `uploaded → analyzing → done | failed`. Induláskor a félbemaradt elemzések újraindulnak.
- **A Fly-gép nem állhat le magától.** Az automatikus leállítást ki kell kapcsolni, különben az oldal bezárása után megszakadhat az elemzés.
- **A kliens 3 másodpercenként kérdezi le az állapotot.** Egyszerűbb, mint az élő kapcsolat, és túléli, ha a Safari felfüggeszti a lapot.
- **A videó hosszát a kliens méri.** A szerver ellenőrzi, hogy a kapott érték 30 és 130 másodperc közé esik-e. Egyetlen megbízható felhasználónál ez elég.
- **A felvétel másodpercenként adja át az adatot.** Enélkül a Safari hibája ([WebKit 315091](https://bugs.webkit.org/show_bug.cgi?id=315091)) miatt a kép kb. 15 másodperc után megáll, csak a hang megy tovább.
- **A Gemini egy szűk interfész mögött van.** A tesztek hamis változatot használnak, és később másik szolgáltató is beköthető.
- **A napi 10 elemzésbe a kézi újrapróbálás is beleszámít,** az automatikus nem. A nap budapesti idő szerint éjfélkor vált.
- **Az újraindítás nem indíthat végtelen számú fizetős hívást.** A próbálkozás a hívás előtt számít, és indításonként legfeljebb kettő lehet.
- **A szempontrendszer egy helyen él.** A `rubric.ts` adja a prompt szintleírásait, a válasz sémáját és a pontszámítás súlyait is, így nem csúszhatnak szét.

### Végpontok

| Végpont                                      | Feladat                                                   |
| -------------------------------------------- | --------------------------------------------------------- |
| `POST`, `GET`, `DELETE /api/session`         | Belépés, munkamenet ellenőrzése, kilépés                  |
| `GET /api/today`                             | Mai téma, fókuszterület, utolsó pontszám                  |
| `POST /api/today/swap`                       | Téma cseréje, naponta egyszer                             |
| `PUT /api/attempts/:id`                      | Videó feltöltése és az elemzés indítása; az azonosítót a kliens adja, így az újraküldés nem kettőz |
| `GET /api/attempts`, `GET /api/attempts/:id` | Előzmények, állapot és eredmény                           |
| `POST /api/attempts/:id/retry`               | Sikertelen elemzés újrapróbálása                          |
| `DELETE /api/attempts/:id`                   | Elemzés törlése                                           |
| `GET /healthz`                               | Működésellenőrzés, az egyetlen védelem nélküli lekérdezés |

## Ami tőled kell

| Mikor            | Mi                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Bármikor         | Node.js 24 telepítése. A fejlesztéshez a 22.18-as vagy újabb verzió is elég, a konténer 24-est használ.                      |
| 3. feladat előtt | Fly.io-fiók bankkártyával; belépés a `fly auth login` paranccsal                                                            |
| 3. feladat       | A titkok beállítása: jelszó-hash és munkamenetkulcs. A parancsokat megadom, az értékeket te írod be.                        |
| A ellenőrzés     | Kb. 10 perc próba az iPhone-odon                                                                                            |
| 9. feladat előtt | Gemini API-kulcs számlázással rendelkező Google Cloud-projektből                                                            |
| B ellenőrzés     | 3 saját videó: egy témáról egy jó és egy szándékosan gyenge, plusz egy másik témáról. Jóváhagyás kb. 3–5 USD API-költségre. |
| 18. feladat      | Jóváhagyás az éles kitelepítésre                                                                                            |

## Kockázatok

| Kockázat                                       | Hatás                              | Kezelés                                                                                                          |
| ---------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| A Safari felvétele hibás vagy megszakad        | Nagy                               | Az A ellenőrzés az első szakasz végén van. Tartalék: felvétel a Kamera alkalmazással, majd feltöltés.            |
| A pontszám 5 pontnál jobban ingadozik          | Nagy                               | B ellenőrzés a felület elkészítése előtt. Sorrendben: pontosabb szintleírások, több futás átlaga, másik modell.  |
| A hangszín értékelése gyenge                   | Nagy, mert az előadásmód 40%-ot ér | A jó és a gyenge videó összevetése az előadásmód pontszámát külön is vizsgálja.                                  |
| Kevés képkocka miatt kimaradnak a gesztusok    | Közepes                            | A B ellenőrzésen 1 és 2 képkocka/másodperc összevetése, a költséggel együtt.                                     |
| Az AI kihagyja a töltelékszavakat az átiratból | Közepes                            | Az egyik mintavideó átiratát kézzel összevetjük a felvétellel.                                                   |
| A Gemini API vagy a modell megváltozik         | Közepes                            | A 7. feladat elején az aktuális dokumentáció ellenőrzése; a modell neve beállítás.                               |
| Adatvesztés                                    | Közepes                            | Az adatbázis tartós köteten van. A 18. feladatban ellenőrizzük, hogy készül-e pillanatkép, és visszaállítható-e. |

## Nyitott kérdések

Nincs.
