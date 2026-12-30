# Heimdalsdysten

Dansk nytårsquiz for 2–6 hold. Ét spil pr. server. Afsæt cirka et minut pr. felt.

## På Railway

1. Læg filerne fra den udpakkede mappe i roden af dit private GitHub-repository sammen med package.json. Gem eventuelt en eksisterende README først.
2. Vælg projektet som kilde for én Node-service med én replika. Startkommandoen er `npm start`.
3. Sæt `HOST_KEY` i Variables til en lang, privat, tilfældig kode på mindst 10 tegn. Gem den aldrig i Git. Brug en volume på `/data` og `DATA_DIR=/data`, hvis stillingen skal overleve nye deployments.
4. Generér et offentligt HTTPS-domæne. Tjek `/health` for OK. Åbn kun spillet for gæster, der må se spørgsmålene. Alle med domænet kan åbne TV-visningen og se spilkoden. Stop tjenesten efter festen.

## Lokal prøve på Windows

Installer Node.js 22 eller nyere. Åbn PowerShell i den udpakkede mappe.

```powershell
npm ci
npm test
$env:HOST_KEY = [guid]::NewGuid().ToString()
Write-Host $env:HOST_KEY
npm start
```

Brug http://localhost:3000 i browseren. På samme private wi-fi kan du åbne PC'ens lokale IPv4-adresse med port 3000 på TV-visningen, så QR-koden virker på telefonerne. Brug HTTPS på Railway til festen.

## Spil

- PC på TV åbner `/display` i fuld skærm. Klik på lydknappen i lobbyen.
- Værten åbner `/host` på mobilen og bruger HOST_KEY. Vælg starthold, når alle er klar.
- En mobil pr. hold scanner QR eller åbner `/join`. Vælg navn og figur. Ved afbrydelse bruges samme browser. Test med separate browserprofiler.
- Holdet med turen siger sit valg højt. Kun værten kan trykke på felterne og se spørgsmålet med facit på forhånd. Vælg et andet felt uden at bruge spørgsmålet, eller tryk på **Acceptér** for at vise spørgsmålet, starte uret og åbne buzzere for alle hold. Serverens første gyldige modtagelse vinder. Netværksforsinkelse kan påvirke rækkefølgen. Efter 20 sekunder låser buzzeren på både server og mobil. Musik varer hele sangen. Værten viser facit manuelt.
- Rigtigt giver feltets værdi og næste valg. Forkert koster værdien og låser holdet til næste spørgsmål. Hvis ingen rammer, vælger værten næste hold. Lige slutscore giver delt sejr.
- Nulstil under Spilindstillinger før et nyt spil. Det sletter stillingen og alle hold.

## Spørgsmål

Redigér questions.json før spillet. Behold fem kategorier med fem felter hver i stigende rækkefølge. Eksempel med eget medie, som du har lov at dele, er `["Hvem synger?", "Facit", "klip1.mp3"]`. Læg filen i public. Brug .jpg til billeder. Alt i public er offentligt. Værten kan starte klippet, og hvis browseren blokerer lyd, kan PC'en starte det. Der medfølger ingen musikfiler. Start et nyt spil efter ændringer.

### Pristjek

Angiv facit som et helt tal i kroner uden anførselstegn for at aktivere bud i stedet for buzzer. Alle hold sender ét bud hver. Værten ser straks beløbet og afstanden til facit. De andre hold og TV’et ser først beløbene ved afsløringen. Både over- og underbud tæller. Værten lukker buddene manuelt, også efter de vejledende 20 sekunder. Alle hold med mindst afstand til prisen får feltets fulde point. Ingen minuspoint. Ved lighed eller ingen bud vælger værten næste hold.

Se [kilder og priser](KILDER.md). Nulstil et gammelt testspil, før I bruger det nye bræt.

## Holdfoto

Ved tilmelding kan I vælge en figur, tage et foto med telefonens frontkamera eller vælge et billede. Kameraet åbner via telefonens egen filvælger, hvis browseren understøtter det. Træk og zoom inden tilmelding. Originalen forbliver på telefonen. Kun et kvadratisk miniaturebillede på 256 × 256 pixels sendes til serveren, der genkoder det som JPEG uden originalens metadata.

Alle med spillets link kan se billederne. Brug kun billeder, som alle på billedet ønsker vist. Nulstil spillet efter festen for at slette billederne fra spillets datamappe. Fjernes et hold i lobbyen, slettes dets billede også. Kør npm ci efter opdateringen for at få den nye afhængighed jpeg-js.

## Hvis en telefon går i dvale

Åbn samme fane igen. Holdets adgang gemmes i browseren, og værtskoden gemmes i værtsfanen. En genindlæsning ændrer ikke point, svarret eller resterende tid. Når fanen bliver synlig, henter den spilstillingen igen. På HTTPS forsøger spillet at holde skærmen vågen, hvis enheden tillader det. Manuel lås og strømbesparelse kan stadig slukke skærmen.

Brug samme domæne og browser, og undgå privat browsing. Hvis værtsfanen lukkes helt, kan værten logge ind igen med HOST_KEY. Ved servergenstart kræver gendannelse, at data er bevaret på en vedvarende volume. Nulstilling starter et nyt spil.

## Musik på værtsmobilen

Åbn **Musik · Vælg lydfiler** i lobbyen, på brættet eller i forhåndsvisningen. Vælg dine egne lydfiler og tryk **Gem**. Filerne gemmes i browserens lokale database på værtsmobilen. Du kan fjerne dem i samme menu. Ingen filer sendes til serveren. Tilslut eventuelt en højttaler.

Når værten accepterer, starter tiden, og mobilen forsøger at afspille lyd uden video. Tryk på afspil, hvis browseren blokerer lyd. Et buzz stopper lyden, og ved forkert svar starter klippet forfra. Hold og TV ser ingen afspiller. Uden lyd kan spørgsmålene besvares ud fra teksten.

YouTube er slået fra som standard. Hvis du aktivt vælger at vise video på værtsmobilen, bruges dine gemte links kun for felter uden lydfil. En synlig video kan afsløre titlen på værtsmobilen.

## Automatisk musik på TV-pc’en

Åbn /display over HTTPS, tryk på højttaleren med hængelås og indtast den private musikkode. Det er en anden kode end HOST_KEY. Ved et privat link med koden i #musik fjernes fragmentet fra adresselinjen ved indlæsning. Del kun det almindelige link med gæsterne. Koden gemmes lokalt i TV-browseren. Vælg **Glem musik på denne enhed** i musikmenuen efter festen på en delt computer.

Hver gang siden åbnes, hentes de ti krypterede lydklip automatisk og dekodes lokalt. Tryk på højttalerikonet for at aktivere lyden. Kontrollér, at testtonen kan høres. Hold musen over ikonet for at se antallet af klargjorte klip. Den gamle ZIP kan stadig bruges som reserve. Lad lydfiler og YouTube på værtsmobilen være slået fra, når TV’et spiller musikken.

Musikfelternes ur følger hele den indsendte sang. Buzz sætter sangen på pause. Efter et forkert svar fortsætter sangen fra samme sted. Holdene gætter kunstneren. I duetten godkendes ét af de to navne.

## Værtsmobil og finale

- **Pause** stopper tid, musik, buzz og bud. Tryk **Fortsæt** for at genoptage. Online og offline viser, hvilke hold der har forbindelse til serveren.
- **Fortryd** gendanner spillet før den seneste værtsbeslutning, inklusive point og statistik. Der er ét trin. Nulstilling og fjernelse af hold kan ikke fortrydes.
- **± Point** lægger point til eller trækker dem fra ét hold uden at ændre statistikken. Sæt åbne spørgsmål på pause først.
- Aktivér lyd på TV-pc’en før start for at høre signalerne. TV’et tæller de sidste fem sekunder ned med lyd i buzzerrunderne.
- Finalen viser podiet med delte placeringer. Flest rigtige tæller godkendte buzzersvar. Hurtigste buzz måles fra seneste åbning af buzzeren, også ved forkert svar. Bedste prisgæt er den mindste forskel i kroner. Pauser tæller ikke med.

## Valgfri lynquiz

Når de 25 felter er afsluttet og hovedspillets vinder er kåret, kan værten vælge **Start lynquiz**. De samme hold fortsætter, men med en separat pointtavle, der starter på 0. Hovedspillets resultater bevares. Lynquizzen har 20 nye blandede spørgsmål fra `bonus.json`, herunder otte DBA-budrunder med foto, fem separate musikrunder på 32–60 sekunder med alders- og kunstnergæt, fotoquiz og årsfakta.

Værten forhåndsviser og åbner hvert spørgsmål. Buzzerrunder uden musik har 15 sekunder. Rigtigt svar giver 100 point og forkert svar koster 100. Pristjek giver 100 til nærmeste bud og alle ved lighed. Pristjek kan lukkes manuelt efter de vejledende 15 sekunder. Værten kan afslutte lynquizzen før sidste spørgsmål og kåre en selvstændig vinder. Pause, genforbindelse og fortryd virker også i lynquizzen.

Vælg **Spil senere** efter hovedfinalen for at beholde podiet og alle hold. Åbn /host igen i samme spil og tryk **Gå direkte til lynquiz**. Undgå nulstilling. Som ved resten af spillet kræver lagring på tværs af deploys et permanent datalager.

I lobbyen kan værten også vælge **Gå direkte til lynquiz**, når 2–6 hold er tilmeldt. Så er der kun ét podium.

Åbn /prove.html for en lokal generalprøve med både TV og værtsmobil. De tre fiktive hold buzzer og byder automatisk på tre prøvespørgsmål. For at høre musik kan du aktivere lyd på prøve-TV’et før start. Ingen spilhandlinger sendes til det aktive spil.

Lynquizzen henter automatisk fem egne klip med samme musikkode. Tiden følger hele klippet. Den lokale ZIP indeholder kun hovedspillet.
