# Siivousreitit

Minidemo siivousyrityksen päivittäiseen työnjohtoon: siivoojien reitit optimoidaan ja päivän poikkeukset (sairastuminen, kiireellinen työ) hoidetaan muutamalla klikkauksella.

**Demo:** https://axerex12.github.io/kotova-demo-react/ (ei kirjautumista)

## Käynnistys

Vaatii Node.js 22+.

```
npm install
npm run dev     # http://localhost:5173/kotova-demo-react/
npm test        # yksikkötestit
```

## Ratkaistava ongelma

Kaikki siivoojat lähtevät aamulla toimistolta (Hiomotie 19) ja kiertävät päivän kohteet. Jos kohteiden järjestys on huono, päivä kuluu autossa. Työnjohtaja tarvitsee työkalun, joka

1. laskee jokaiselle siivoojalle nopeimman ajojärjestyksen ja näyttää saapumisajat
2. jakaa sairastuneen siivoojan kohteet muille niin, että lisäajo on mahdollisimman pieni
3. sijoittaa kesken päivän tulevan kiireellisen työn halvimpaan kohtaan jonkun reittiä
4. näyttää selvästi työt, joille ei löydy tekijää, eikä hukkaa niitä

## Käyttö

1. **Arvo uudet työt**: 4 siivoojaa saa kukin 5 satunnaista kohdetta satunnaisessa järjestyksessä.
2. **Optimoi reitit**: jokaisen reitti järjestetään nopeimmaksi. Viesti kertoo säästetyt ajominuutit.
3. **Sairas**: siivoojan kohteet jaetaan muille. Jos kenelläkään ei ole tilaa (max 7 kohdetta/päivä), kohde siirtyy listaan *Odottaa tekijää*.
4. **Kiireellinen työ**: yksi viidestä varakohteesta lisätään reitille, jossa se lisää vähiten ajoa.
5. **Lisää sijainen**: uusi siivooja ottaa odottavat kohteet.

## Tärkeimmät valinnat

- **Ei tietokantaa eikä palvelinta.** Kaikki toimii selaimessa, joten demo ei voi kaatua palvelimen tai rajapinnan takia. Tila nollautuu sivun latauksessa.
- **Oikeat ajoajat ilman ajonaikaista verkkoa.** Ajoajat ja tiegeometriat haettiin kerran avoimesta OSRM-reitittimestä (OpenStreetMapin tiet ja nopeusrajoitukset) ja tallennettiin tiedostoihin `src/durations.json` ja `src/roads.json`. Haku toistetaan komennolla `npm run roads`. Suunnat haetaan erikseen, koska yksisuuntaiset kadut tekevät A→B ja B→A eri pituisiksi.
- **Tarkka optimointi.** 5 kohteella on vain 120 järjestystä, joten `bestRoute` kokeilee kaikki ja tulos on todistetusti paras. Raja 7 kohdetta (5 040 järjestystä) pitää laskennan nopeana.
- **Halvin lisäys poikkeuksissa.** Uusi kohde kokeillaan jokaisen vapaan siivoojan jokaiseen kohtaan, ja halvin valitaan. Kiireelliset kohteet sijoitetaan ensin.
- **Työt eivät katoa.** Jos tilaa ei ole, kohde menee odotuslistaan ja työnjohtaja päättää jatkosta (sijainen tai siirto).
- **Muuttumaton data.** Jokainen toiminto palauttaa uuden suunnitelman eikä muokkaa vanhaa. Reactin tila on yksi `plan`-olio, josta kaikki näkymät lasketaan.

Tekniikat: React 19, Vite, Leaflet + OpenStreetMap-kartta, Noden sisäänrakennettu testiajuri.

## Rakenne

| Tiedosto | Sisältö |
|---|---|
| `src/data.js` | Toimisto, siivoojat ja kohteet (keksittyä dataa) |
| `src/route.js` | Ajoajat, tiegeometria ja reitin optimointi |
| `src/plan.js` | Päivän suunnitelma: arvonta, optimointi, sairastuminen, kiireellinen työ, sijainen, aikataulu |
| `src/App.jsx` | Käyttöliittymä ja kartta |
| `scripts/fetch-roads.js` | Kertaluonteinen OSRM-haku |

## Testaus

`npm test` ajaa 16 yksikkötestiä (`src/*.test.js`), jotka tarkistavat muun muassa:

- optimoitu reitti ei ole koskaan hitaampi kuin alkuperäinen, ja tunnettu tapaus ratkeaa oikein
- jokainen kohde on täsmälleen yhdellä siivoojalla, myös sairastumisen jälkeen
- kun tila loppuu, ylijäävät kohteet menevät odotuslistaan ja kiireelliset sijoitetaan ensin
- aikataulu ja kellonaikojen pyöristys (8:59,6 → 9:00)
- ajoaikataulukko on täydellinen ja polyline-dekooderi vastaa Googlen dokumentaation esimerkkiä

Testit ajetaan myös GitHub Actionsissa ennen jokaista julkaisua. Käyttöliittymä on testattu käsin selaimessa.

## Keskeneräistä ja rajoitukset

- Ajoajoissa ei ole ruuhkia (OSRM käyttää nopeusrajoituksia).
- Jokainen siivous kestää 60 min, eikä asiakkailla ole aikaikkunoita.
- Työpäivän pituutta ei valvota (esim. varoitus klo 16 jälkeen).
- Kiireellinen työ ei syrjäytä tavallista työtä, jos kaikki ovat täynnä; se menee odotuslistaan.
- Optimointi järjestää kunkin reitin, mutta ei siirrä kohteita siivoojalta toiselle.
- Ei tallennusta: sivun lataus arpoo uuden päivän.
- Käyttöliittymä on tehty työpöydälle, ei puhelimelle.
- Tiedot ovat keksittyjä; kartta ja reititys perustuvat OpenStreetMapiin (© OpenStreetMap contributors).
