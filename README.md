# Živý Rozvrh (TIMETABLE PWA)

Rodinný denní a týdenní rozvrh jako **instalovatelná PWA aplikace** (pro Android telefon, tablet i notebook) s podporou **Firebase Auth (Google účet)** a **Cloud Firestore** (real-time synchronizace + offline režim).

---

## Hlavní funkce

### 1. Dospělý mód (čistý, klidný minimalismus — světlý i tmavý režim)
* **Rozvrh v pásmech dne** (*Ráno / Dopoledne / Odpoledne / Večer*) bez stresující minutové mřížky — na PC přehledná týdenní tabulka Po–Ne, na mobilu pohodlný denní pohled v zóně palce.
* **Doporučená délka a orientační čas** v každé buňce (`⏱ 30 min`, `cca 19:00`) + automatické součty času v pásmech i dnech.
* **Týdenní šablona:** automaticky naplní nové týdny, aniž by přepsala ruční úpravy v aktuálním týdnu (a změny šablony lze jedním klikem promítnout i do běžícího týdne).
* **Šuplík (Inbox) & bezbolestný přesun:** rychlé zachycení úkolů bez data a přesun nedokončených včerejších bloků jedním klepnutím.
* **Dlouhodobé projekty & vypínatelné deadliny:** kroky/milníky, odpracovaný čas a přepínač termínů (globálně i u každého projektu) s výpočtem doporučeného týdenního tempa.
* **Chytré vedení učení (Duolingo, Databricks, studijní web):**
  * Přímé tlačítko `Otevřít ↗` na konkrétní aplikaci / kurz (na Androidu otevře nativní Duolingo).
  * Záložka **„Kde jsem skončil“** a možnost aktualizovat URL další lekce.
  * **Spaced Repetition (křivka zapomínání):** po vyhodnocení učení (*Těžké / Střední / Lehké*) aplikace sama vloží graficky odlišený opakovací blok do budoucího rozvrhu a sleduje paměťovou stopu.
* **Fokus časovač (Pomodoro)** a 28denní mozaika pravidelnosti (heatmapa).

### 2. Dětský mód (přizpůsobený pro věk 3, 5 a 8 let)
* **Jedna aplikace s rodinnými profily** — pod jedním Google účtem máš svůj dospělý profil i profily všech dětí.
* **Předškolák (3–5 let):** obří barevné vektorové piktogramy (zoubky, oblékání, hračky, koupání, pohádka…) bez nutnosti číst.
* **Školák (8 let):** piktogramy + čitelný název + doporučená délka + hravý časovač (úkoly, čtení, fotbal, Duolingo).
* **Lehká gamifikace:** za splnění bloku skočí hvězdička ⭐ a plní se lišta k vlastní **týdenní odměně** (např. výlet na zmrzlinu, rodinný film).
* **Rodičovský PIN zámek** (výchozí PIN `1234`, změnitelný v *Šablona, PDF & Rodina*).

### 3. PDF na ledničku, Android & chytré hodinky
* **Vektorový PDF / tiskový export (A4 na šířku):**
  * *Týdenní rozvrh:* minimalistický se zaškrtávacími čtverečky `[ ]` i dětský obrázkový s prázdnými hvězdičkami na vybarvování nebo lepení samolepek.
  * *Měsíční přehled:* čistá měsíční mřížka s přepínačem *„Zahrnout / skrýt denní rutiny“*.
* **Android notifikace & chytré hodinky:** připomínky z PWA se na Androidu automaticky zrcadlí na běžné chytré hodinky a týdenní rozvrh lze stáhnout jako `.ics` soubor do kalendáře telefonu.

---

## Rychlé spuštění lokálně

```bash
npm install
npm run dev
```

* Testy: `npm test`
* Lint: `npm run lint`
* Produkční build (včetně PWA Service Workeru): `npm run build`

Dokud není vyplněný soubor `.env`, aplikace automaticky běží v plně funkčním **lokálním offline režimu** (`localStorage`).

---

## Propojení s vlastním Firebase projektem (Google přihlášení + Firestore sync)

Aplikace je připravená na libovolný tvůj vlastní Firebase projekt (včetně projektu na jiném osobním Google účtu):

1. Ve **Firebase Console** otevři svůj projekt (nebo vytvoř nový).
2. V sekci **Authentication → Sign-in method** zapni poskytovatele **Google**.
3. V sekci **Firestore Database** vytvoř databázi (např. region `eur3` / `europe-west3`).
4. V **Project Settings → Your apps → Web app (`</>`)** zkopíruj veřejnou webovou konfiguraci.
5. V kořeni repozitáře vytvoř soubor `.env` podle [`.env.example`](.env.example) a doplň hodnoty `VITE_FIREBASE_*`.
6. Nasazení bezpečnostních pravidel Firestore a webové aplikace na **Firebase Hosting**:

```bash
npm run build
npx firebase-tools login
npx firebase-tools use <tvuj-project-id>
npx firebase-tools deploy --only firestore:rules,hosting
```

7. Nezapomeň ve Firebase Console v **Authentication → Settings → Authorized domains** zkontrolovat, že je povolená tvoje doména (`<project-id>.web.app`).
8. Na Android telefonu otevři nasazenou URL v Chrome a zvol **Menu → Přidat na plochu** — aplikace se nainstaluje jako plnohodnotná PWA.

---

## AI Plánovač (Gemini Helium Low/Medium), hlas a CZ/EN

* **Model & režimy přemýšlení:** využívá `gemini-helium` (`@google/genai` Interactions API) — `low` pro okamžité vyčištění diktování, volitelně `low` / `medium` pro plánování úkolů.
* **Hlasové diktování a odpovědi (CZ & EN):** živý přepis v prohlížeči (Web Speech API, zkratka `Ctrl+Shift+M`) s okamžitým vyčištěním po zastavení a možností vrátit původní přepis; fallback nahrávání přes `gemini-transcribe-1` (`smart` mode) pro nepodporované prohlížeče; hlasové odpovědi přes `SpeechSynthesis` v prohlížeči nebo volitelně přes `gemini-3.8-flash-lite-tts`.
* **Strukturované potvrzování a pojistky:** agent vidí 4 týdny rozvrhu + Šuplík + Projekty + Týdenní šablonu, návrhy se roztřídí do panelu *Navržený plán* s inline úpravami, průběžným auto-ukládáním (více relací v `localStorage` i Firestore), varováním u mazání/šablon/>3 položek, 1-klik Undo a blokací v dětském PIN zámku.
* **Nasazení bezpečné Firebase Cloud Function proxy (`functions/`):**

```bash
cd functions
npm install
npm run build
cd ..
npx firebase-tools functions:secrets:set GEMINI_API_KEY
# Volitelně nastav ALLOWED_EMAILS, AI_RATE_LIMIT_PER_MINUTE, AI_RATE_LIMIT_PER_DAY v functions/.env podle functions/.env.example
npx firebase-tools deploy --only functions,hosting,firestore:rules
```

Pro rychlé lokální testování bez nasazení Cloud Function lze zadat vlastní Gemini API klíč (BYOK, uložený jen lokálně v prohlížeči) v **Nastavení → Cloud, AI & Hodinky**.

