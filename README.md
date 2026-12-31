# Napi beszéd

Mobilra tervezett webalkalmazás a kommunikációs készség fejlesztéséhez: napi téma, 1–2 perc rögtönzött beszéd, AI-elemzés és összehasonlítható pontszám.

- [SPEC.md](SPEC.md): mit tud az alkalmazás, és milyen szabályok szerint készül
- [tasks/plan.md](tasks/plan.md): a megvalósítás terve
- [tasks/todo.md](tasks/todo.md): mi van kész, és mi a következő lépés

## Beállítás egy új gépen

Kell hozzá a Git és a Node.js 24 (legalább 22.18).

1. Klónozd a projektet, és lépj be a mappájába.
2. Telepítsd a csomagokat: `npm install`
3. Másold le a `.env.example` fájlt `.env` néven.
4. Futtasd: `npm run hash-password`. A kiírt két sort másold a `.env` fájlba.
5. Írd be a `.env` fájlba a Gemini API-kulcsodat is (`GEMINI_API_KEY`).
6. Indítsd el: `npm run dev`, és nyisd meg a kiírt címet.

A `.env` titkokat tartalmaz, ezért nincs a gitben. Ne töltsd fel, és ne küldd el senkinek.

## Parancsok

| Parancs | Mire való |
| --- | --- |
| `npm run dev` | Fejlesztés, azonnali frissítéssel |
| `npm test` | Gyors tesztek |
| `npm run test:e2e` | A teljes napi folyamat két böngészőmotorban |
| `npm run typecheck` | Típusellenőrzés |
| `npm run lint` | Kódstílus |
| `npm run eval` | Mérés valódi videókon. **Pénzbe kerül.** |
| `npm run deploy` | Feltöltés a GitHubra, majd kitelepítés a Fly.io-ra |

A `test:e2e` első futtatása előtt egyszer le kell tölteni a böngészőket: `npx playwright install chromium webkit`

## Ami nincs a gitben

- `.env`: jelszó és kulcsok
- `data/`: a helyi adatbázis és a feldolgozásra váró videók
- `eval/videos/`, `eval/results/`: a mintavideók és a mérések eredményei. Csak az `npm run eval` használja őket, ha kellenek, kézzel másold át.

## Kitelepítés

Az alkalmazás a Fly.io-n fut. Új gépen telepíteni kell a `flyctl` programot, és be kell lépni: `fly auth login`

```
npm run deploy
```

Ez feltölti a `main` ág commitjait a GitHubra, majd kitelepíti ugyanazt a változatot a Fly.io-ra. Csak a `main` ágról indul el, és csak akkor, ha minden változtatás commitolva van. A sima `git push` nem frissíti az éles oldalt.
