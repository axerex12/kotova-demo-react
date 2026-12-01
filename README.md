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
4. ei anna kenellekään töitä, joista hän ei ehdi valmiiksi ennen klo 16
5. näyttää selvästi työt, joille ei löydy tekijää, eikä hukkaa niitä

## Käyttö

1. Sivu avautuu valmiiksi arvotulla päivällä: 4 siivoojaa saa kukin 5 satunnaista kohdetta satunnaisessa järjestyksessä. **Arvo uusi päivä** arpoo uudet.
2. **Optimoi reitit**: jokaisen reitti järjestetään nopeimmaksi. Viesti kertoo säästetyt ajominuutit.
3. **Sairas**: siivoojan kohteet jaetaan muille. Jos kukaan ei ehdi kohteeseen ennen klo 16, se siirtyy listaan *Odottaa tekijää*.
4. **Lisää kiireellinen työ**: yksi viidestä varakohteesta lisätään reitille, jossa se lisää vähiten ajoa.
5. **Lisää sijainen**: uusi siivooja ottaa odottavat kohteet.

Viimeisimmän toiminnon muuttamat reitit merkitään tekstillä *muuttui*. Kun osoittaa siivoojan riviä hiirellä tai siirtyy siihen näppäimistöllä, hänen reittinsä korostuu kartalla; kartan reittiviivan osoittaminen korostaa vastaavan rivin. Jokaisella rivillä näkyy ajominuutit ja valmistumisaika.

## Tärkeimmät valinnat

- **Ei tietokantaa eikä palvelinta.** Kaikki toimii selaimessa, joten demo ei voi kaatua palvelimen tai rajapinnan takia. Tila nollautuu sivun latauksessa.
- **Oikeat ajoajat ilman ajonaikaista verkkoa.** Ajoajat ja tiegeometriat haettiin kerran avoimesta OSRM-reitittimestä (OpenStreetMapin tiet ja nopeusrajoitukset) ja tallennettiin tiedostoihin `src/durations.json` ja `src/roads.json`. Haku toistetaan komennolla `npm run roads`. Suunnat haetaan erikseen, koska yksisuuntaiset kadut tekevät A→B ja B→A eri pituisiksi.
- **Tarkka optimointi.** 5 kohteella on vain 120 järjestystä, joten `bestRoute` kokeilee kaikki ja tulos on todistetusti paras. Raja 7 kohdetta (5 040 järjestystä) pitää laskennan nopeana.
- **Halvin lisäys poikkeuksissa.** Uusi kohde kokeillaan jokaisen vapaan siivoojan jokaiseen kohtaan, ja halvin valitaan. Kiireelliset kohteet sijoitetaan ensin.
- **Ajoaika on tavoite, työaika on sääntö.** Ensimmäinen versio minimoi vain ajoaikaa, ja testatessa huomasin sen antavan töitä ylitöihin, vaikka joku toinen olisi ollut valmis jo klo 14:46. Nyt kohde annetaan vain siivoojalle, joka ehtii valmiiksi klo 16 mennessä; muuten se jää odottamaan työnjohtajan päätöstä.
- **Työt eivät katoa.** Jos tilaa ei ole, kohde menee odotuslistaan ja työnjohtaja päättää jatkosta (sijainen tai siirto).
- **Muuttumaton data.** Jokainen toiminto palauttaa uuden suunnitelman eikä muokkaa vanhaa. Reactin tila on yksi `plan`-olio, josta kaikki näkymät lasketaan.
- **Selkeä ja saavutettava käyttöliittymä.** Yksi päätoiminto, riittävät kontrastit, näkyvä näppäimistökohdistus ja värisokeille sopiva paletti. Kohteet on numeroitu kartalla, joten reitin voi seurata ilman värejäkin. Kapealla näytöllä lista on kartan yläpuolella.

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

`npm test` ajaa 21 yksikkötestiä (`src/*.test.js`), jotka tarkistavat muun muassa:

- optimoitu reitti ei ole koskaan hitaampi kuin alkuperäinen, ja tunnettu tapaus ratkeaa oikein
- jokainen kohde on täsmälleen yhdellä siivoojalla, myös sairastumisen jälkeen
- kun tila loppuu, ylijäävät kohteet menevät odotuslistaan ja kiireelliset sijoitetaan ensin
- siivooja, joka ei ehtisi valmiiksi ennen klo 16, ohitetaan, vaikka hän olisi lähimpänä, eikä kukaan päädy ylitöihin missään skenaariossa
- aikataulu ja kellonaikojen pyöristys (8:59,6 → 9:00)
- ajoaikataulukko on täydellinen ja polyline-dekooderi vastaa Googlen dokumentaation esimerkkiä

Osa testeistä käyttää satunnaisia päiviä ja tarkistaa ominaisuuksia, jotka pätevät aina (esim. yhtään kohdetta ei katoa); testisarja ajettiin 30 kertaa peräkkäin ilman virheitä. Testit ajetaan myös GitHub Actionsissa ennen jokaista julkaisua. Käyttöliittymä on testattu käsin selaimessa työpöytä- ja puhelinleveydellä.

## Keskeneräistä ja rajoitukset

- Ajoajoissa ei ole ruuhkia (OSRM käyttää nopeusrajoituksia).
- Jokainen siivous kestää 60 min, eikä asiakkailla ole aikaikkunoita.
- Kiireellinen työ ei syrjäytä tavallista työtä, jos kaikki ovat täynnä; se menee odotuslistaan.
- Optimointi järjestää kunkin reitin, mutta ei siirrä kohteita siivoojalta toiselle.
- Ei tallennusta: sivun lataus arpoo uuden päivän.
- Reitin korostus toimii hiirellä ja näppäimistöllä, ei kosketusnäytöllä.
- Tiedot ovat keksittyjä; kartta ja reititys perustuvat OpenStreetMapiin (© OpenStreetMap contributors).
