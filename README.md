# Midnat 26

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
- Holdet med turen eller værten trykker på et felt. Alle kan buzze. Serverens første gyldige modtagelse vinder. Netværksforsinkelse kan påvirke rækkefølgen. Efter 20 sekunder kan værten give ekstra tid eller lukke manuelt.
- Rigtigt giver feltets værdi og næste valg. Forkert koster værdien og låser holdet til næste spørgsmål. Hvis ingen rammer, vælger værten næste hold. Lige slutscore giver delt sejr.
- Nulstil under Spilindstillinger før et nyt spil. Det sletter stillingen og alle hold.

## Spørgsmål

Redigér questions.json før spillet. Behold fem kategorier med fem felter hver i stigende rækkefølge. Eksempel med eget medie, som du har lov at dele, er `["Hvem synger?", "Facit", "klip1.mp3"]`. Læg filen i public. Brug .jpg til billeder. Alt i public er offentligt. Værten kan starte klippet, og hvis browseren blokerer lyd, kan PC'en starte det. Der medfølger ingen musikfiler. Start et nyt spil efter ændringer.

Pristjek har fire regneopgaver med konstruerede priser og én målt timepris. Tjek eventuelt årets sidste dage og opdatér skæringsdatoen. Kilder til udvalgte spørgsmål

- https://supertilbud.dk/elpriser/ (DK1, gennemsnit af kvarterspriser inkl. moms)
- https://www.sonymusic.ca/press_release/harry-styles-returns-with-aperture-new-single-and-music-video-out-now
- https://press.atlanticrecords.com/sites/g/files/g2000014001/files/2026-01/Bruno%20Mars%20-%20_I%20Just%20Might_%20Single_Video%20-%201.9.26.pdf
- https://www.youtube.com/watch?v=vKCsNbrt5yI (DR, Dansk Melodi Grand Prix)
- https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/estadio-azteca-mexico-city-host-opening-match-world-cup-2026

## Holdfoto

Ved tilmelding kan I vælge en figur, tage et foto med telefonens frontkamera eller vælge et billede. Kameraet åbner via telefonens egen filvælger, hvis browseren understøtter det. Træk og zoom inden tilmelding. Originalen forbliver på telefonen. Kun et kvadratisk miniaturebillede på 256 × 256 pixels sendes til serveren, der genkoder det som JPEG uden originalens metadata.

Alle med spillets link kan se billederne. Brug kun billeder, som alle på billedet ønsker vist. Nulstil spillet efter festen for at slette billederne fra spillets datamappe. Fjernes et hold i lobbyen, slettes dets billede også. Kør npm ci efter opdateringen for at få den nye afhængighed jpeg-js.
