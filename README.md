# Bad Camping

Igra u prvom licu za jednog do četiri drugara, u pregledaču. Odete na kampovanje, lovite, pečete meso na vatri i prodajete svašta čudnom čoveku koji živi u šumi. Šta se u toj šumi zaista dešava, neka društvo otkrije samo. Zato ovaj fajl ne kvari iznenađenje.

Nema instalacije za igrače, nema naloga i nema servera koji se plaća. Cela igra je folder `dist/`.

## Kako da je pokreneš na svom računaru

Treba ti [Node.js](https://nodejs.org) 22.12 ili noviji i Chrome ili Edge. U folderu projekta:

```
npm install
npm run dev
```

Igra je onda na adresi http://127.0.0.1:5173. Kad promeniš kod, stranica se sama osveži.

Gotova verzija za objavljivanje:

```
npm run build
npm run preview
```

`build` pravi folder `dist/`, a `preview` ga pokazuje na http://127.0.0.1:4173. Dvoklik na `dist/index.html` neće raditi, jer pregledač traži da stranica dođe sa servera.

## Kako da je staviš na internet besplatno

### GitHub Pages

Sve je spremno u `.github/workflows/deploy.yml`, samo nije pokrenuto.

1. Spoji granu sa igrom u `main`. Dugme iz trećeg koraka se vidi tek kad je fajl na glavnoj grani.
2. Na GitHub-u otvori Settings, pa Pages, i pod "Build and deployment" za Source izaberi "GitHub Actions".
3. Otvori Actions, izaberi "Publish the game" i pritisni "Run workflow".
4. Posle minut ili dva igra je na `https://tvoje-ime.github.io/bad-camping/`.

Na besplatnom nalogu GitHub Pages radi samo za javne repozitorijume. Ako hoćeš da repozitorijum ostane privatan, koristi Netlify Drop.

Ako želiš da se igra sama objavi posle svake izmene na glavnoj grani, u `deploy.yml` ispod `on:` dodaj:

```yaml
  push:
    branches: [main]
```

### Netlify Drop

1. Pokreni `npm run build`, ili uzmi folder `dist/` koji je već u repozitorijumu.
2. Otvori https://app.netlify.com/drop i prevuci ceo folder `dist` na stranicu.
3. Adresu dobijaš odmah. Dok ne napraviš besplatan nalog i ne preuzmeš sajt, zaštićena je privremenom lozinkom. Ako i posle toga traži lozinku, u podešavanjima projekta na Netlify-ju stavi da bude javan.
4. Novu verziju prevučeš na isto mesto, na stranici "Deploys" tog projekta.

## Kako se igra sa drugarima

1. Svi otvore istu adresu. Neka svako ima slušalice, inače mikrofon hvata zvuk igre.
2. Jedan izabere **Host**. Na dasci pored vatre piše kod od pet znakova. **Copy code** kopira kod, a **Copy link** gotov link koji drugari samo otvore.
3. Ostali izaberu **Join** i ukucaju kod, ili kliknu na link.
4. Pregledač pita za mikrofon. Bez dozvole igra radi, ali vas niko ne čuje. Glas se čuje samo izbliza, kao u prirodi.
5. Domaćin izabere težinu i pravila na tabli, pa **Start the trip**. Ko zakasni, može da uđe i kasnije. Njegov šator se pojavi u kampu.

Dobro je znati:

- Igra se odvija na računaru domaćina. Njegov prozor sme da bude u pozadini, ali ne sme da se zatvori, a računar ne sme da zaspi. Kad domaćin izađe, svi se vraćaju u meni.
- Ko ispadne, uđe ponovo istim kodom iz istog pregledača i zatekne svoje stvari.
- Igra se čuva kod domaćina, u njegovom pregledaču: svakog jutra, pri izlasku i posle velikih događaja. Ima tri mesta. **Save to file** pravi fajl koji možeš da prebaciš na drugi računar, a **Load a file** ga učita.
- Ako se neko nikako ne poveže, najčešće je kriva stroga mreža (škola, posao, neki mobilni internet). Probajte drugu mrežu, na primer deljeni internet sa telefona. Ako hoćeš trajno rešenje, u `src/net/ice.js` dodaj TURN server. U fajlu piše kako.
- Ako igra secka, u Settings spusti kvalitet na `low`. Tu možeš da uključiš i prikaz broja slika u sekundi.

## Komande

| Taster | Šta radi |
|---|---|
| W A S D, miš | hodanje i gledanje |
| Shift | trčanje, a kroz nišan snajpera zadržavanje daha |
| C | čučanj (kratko: uključi i isključi, dugo: dok držiš) |
| Space | skok |
| E | uzmi, otvori, pričaj, pomozi |
| levi klik | udari, pucaj, pojedi |
| desni klik | nišani, ili drži pa pusti da baciš |
| G | ispusti |
| R | napuni |
| 1 do 6, točkić | džepovi |
| Q | bajonet |
| F | fenjer |
| J | sveska |
| V, M | pričaj, utišaj mikrofon |
| Esc | pauza |

Svi tasteri mogu da se promene u Settings.

## Kako da dodaš nešto svoje

Sve što se podešava je u `src/data/`, a modeli su funkcije u `src/models/`. Za običan predmet, pušku ili životinju ne moraš da diraš pravila igre. Dok radiš, neka ti bude otvoreno `npm run dev`.

Dok praviš model, otvori http://127.0.0.1:5173/tools/viewer/ i izaberi ga sa spiska. Vrti se u krug, dole pišu mere koje idu u `items.js`, a čim sačuvaš fajl vidiš novu verziju.

Modeli se crtaju kodom. Boja se bira sa `m.color(...)`, a zatim slede oblici: `box` (kutija), `stick` (cev kroz tačke), `drum` (valjak), `blob` (gruda), `loft` (telo kroz prstenove) i `disc` (krug). Mere su u metrima, a `y` je visina. Najlakše je da kopiraš neki postojeći model i menjaš ga.

### Predmet

Primer je kišobran koji može da se nađe u šumi i proda.

1. U `src/data/items.js` dodaj red među ostalo smeće. Redom idu cena, težina u kilogramima i pola širine, visine i dužine:

   ```js
   umbrella: junk(19, 0.6, [0.05, 0.05, 0.4], { noise: 5, sound: 'thud_soft' }),
   ```

2. U `src/data/lang/en.js`, pod `items`, dodaj ime: `umbrella: 'Umbrella'`.
3. U `src/models/items/junk.js` dodaj funkciju sa istim imenom:

   ```js
   umbrella(m) {
     m.color('#7a2f3a', 0.05).stick([[0, 0, -0.4], [0, 0, 0.2]], 0.01, 0.045, { sides: 7 });
     m.color('wood').stick([[0, 0, 0.2], [0, 0, 0.34], [0, 0.05, 0.38], [0, 0.09, 0.33]], 0.012, 0.012, { sides: 5 });
   },
   ```

To je sve. Predmet se sam pojavljuje na mestima iz `src/data/junkspots.js`, ima opis, može da se baci i proda. `noise` je na koliko metara ga životinje čuju kad padne, a `sound` je ime zvuka iz `src/data/sounds.js`. Ako dodaš `size: 'big'`, nosi se obema rukama.

### Oružje

Primer je revolver.

1. U `src/data/weapons.js` dodaj brojeve. `like` kaže od koje puške pozajmljuje držanje, punjenje i zvuk:

   ```js
   revolver: {
     like: 'pistol', ammo: 'nine', damage: 40, pellets: 1, mag: 6, rate: 0.4, auto: false, reload: 1.9, perShell: false,
     spread: 0.6, aimSpread: 0.2, falloff: [26, 70, 0.5], recoil: 2.4, kick: 0, noise: 80, zoom: 1.3, price: 260,
     upgrade: { price: 160, mag: 8 },
   },
   ```

2. U `src/data/items.js` dodaj predmet: `revolver: gun('revolver', 1.2, [0.03, 0.08, 0.14]),`.
3. U `src/data/lang/en.js`, pod `items`, dodaj ime: `revolver: 'Revolver'`.
4. U `src/models/items/guns.js` dodaj model. Cev gleda ka `-z`, a drška je blizu nule. `body` je ono što miruje, `slide` se trza pri pucnju, a `mag` ruka vadi pri punjenju:

   ```js
   revolver: {
     muzzle: [0, 0.062, -0.22], sight: 0.098, grip: [0, -0.03, 0.045], hold: null,
     body(m) {
       m.color('metalDark', 0.05).box([0, 0.05, -0.08], [0.03, 0.03, 0.26]);
       m.color('wood', 0.05).box([0, -0.035, 0.04], [0.036, 0.11, 0.05]);
     },
     slide(m) { m.color('metal', 0.05).box([0, 0.04, -0.01], [0.05, 0.05, 0.06]); },
     mag(m) { m.color('metalDark').box([0, 0, 0], [0.02, 0.04, 0.02]); },
   },
   ```

5. U `src/data/shop.js` ga okači na zid kod prodavca: `revolver: { kind: 'weapon', x: wall, y: 1.0, z: 0.2 },`. Ako hoćeš da se prodaje i njegova dorada, dodaj i `up_revolver` po uzoru na ostale, i ime dorade u `en.js` pod `upgrades`.

### Životinja

Primer je jazavac koji se ponaša kao lisica.

1. U `src/data/animals.js` dodaj:

   ```js
   badger: {
     hp: 45, brain: 'fox', walk: 1.4, run: 5.2, mass: 12, body: [0.3, 0, 0.26], head: [0.4, 0.42, 0.15],
     see: 12, hear: 1.0, active: 'any', count: 4, group: [1, 2], where: 'forest',
     meat: ['badger_meat', 2], parts: ['fox_pelt'],
   },
   ```

   `brain` je ponašanje jedne od postojećih životinja, i od nje pozajmljuje i glas. `body` i `head` su lopte koje meci pogađaju (visina, napred, poluprečnik). `active` je `day`, `night` ili `any`, a `count` je koliko ih ima na mapi.

2. U `src/data/items.js` dodaj meso: `badger_meat: meat('badger', 14, 1, [0.09, 0.06, 0.13]),`. Ako životinja daje i neki nov deo, dodaj ga tu sa `part(...)`, sa imenom u `en.js` i modelom u `src/models/items/parts.js`.
3. U `src/data/lang/en.js` dodaj ime dva puta: pod `items` kao `badger_meat: 'Badger'` i pod `animals` kao `badger: 'badger'`.
4. Napravi model u `src/models/animals/`, najlakše kopiranjem lisice iz `dogs.js`, i upiši ga u `src/models/animals/index.js`. Za prvu probu je dovoljno `badger: fox`.

### Prevod na srpski

Kopiraj `en.js`, `en-vendor.js` i `en-stories.js` iz `src/data/lang/`, prevedi ih i upiši u `src/data/strings.js`. Jezik se onda sam pojavi u Settings.

## Provere i slike

```
npm run verify
```

Napravi igru i pokrene svih 14 provera: od toga da li svaka zagonetka ima rešenje, do četiri prava pregledača koja igraju zajedno. Traje dugo, jer probni igrači prelaze celu igru po nekoliko puta. Možeš i samo neke: `npm run verify 2 9 12`. Sa `-- --details` piše i šta je tačno izmereno.

```
npm run shots
```

Slika sve za folder `shots/`. Može i samo neke: `npm run shots camp-night animal-fox`.

Obe komande koriste Chrome sa tvog računara. Ako ga ne nađu, u promenljivu `CHROME_PATH` stavi putanju do njega.

## Gde je šta

| Folder | Šta je unutra |
|---|---|
| `src/data` | brojevi, cene, tekstovi, raspored mape |
| `src/sim` | pravila igre, bez slike i zvuka |
| `src/net` | povezivanje i slanje stanja |
| `src/client` | slika, komande, meni, efekti |
| `src/models` | svi modeli |
| `src/ui`, `src/audio` | ekrani i zvuk |
| `public/audio` | gotovi zvuci |
| `tests` | provere |
| `tools` | pravljenje zvukova, slova i slika |

Zašto je nešto urađeno baš tako piše u [DECISIONS.md](DECISIONS.md). Odakle je koji zvuk piše u [CREDITS.md](CREDITS.md).
