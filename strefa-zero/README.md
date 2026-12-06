# Strefa Zero

Mroczna gra przetrwania w apokalipsie zombie, w którą grasz, chodząc po prawdziwej okolicy. Działa w przeglądarce telefonu i nie wymaga instalacji.

## Jak grać
- **Szabruj**: sklepy, apteki, stacje i posterunki z OpenStreetMap to miejsca z łupami. Podejdź na 40 m i przeszukaj. Po 45 minutach znów coś się w nich pojawia.
- **Unikaj**: zombie widzą cię z około 55 m za dnia i 90 m nocą, a hałas (bieg, przeszukiwanie) zwiększa ten zasięg. Szwendacza za dnia przegonisz marszem. Biegacze pojawiają się nocą.
- **Walcz**: uderzaj, gdy wskazówka jest w czerwonym polu. Środek pola to trafienie w głowę. Ugryzienie może zakazić.
- **Przetrwaj**: głód, pragnienie i infekcja spadają w prawdziwym czasie. Infekcję leczysz antybiotykami z aptek.
- **Schronienie**: zajmij je w dowolnym miejscu. W środku zombie nie wejdą, a rany się goją. Rozbudowy: barykady, deszczówka, ogródek, warsztat i radiostacja.
- **Radio**: co jakiś czas pojawia się zrzut zaopatrzenia 300–1100 m od ciebie. Otwarcie skrzyni przyciąga hordę.
- Noc w grze trwa od 21:00 do 5:00 według twojego zegara.

Tryb testowy pozwala grać przy biurku: dotknij mapy, przytrzymaj strzałki na ekranie albo użyj klawiszy strzałek lub WASD. „Bieg” i Shift przyspieszają, a „×5” pięciokrotnie przyspiesza chodzenie. W walce możesz uderzać spacją.

Mapę obracasz i pochylasz dwoma palcami. Przycisk „Ja” wraca do twojej pozycji.

## Publikacja (GitHub Pages)
GPS w przeglądarce działa tylko przez HTTPS, więc gra potrzebuje hostingu.
1. Załóż nowe publiczne repozytorium na GitHubie i wgraj do niego wszystkie pliki z tego folderu (*Add file → Upload files*).
2. Wejdź w *Settings → Pages → Branch: main / (root) → Save*.
3. Po około minucie gra będzie dostępna pod adresem `https://TWOJ-LOGIN.github.io/NAZWA-REPO/`. Otwórz go w telefonie i dodaj do ekranu głównego.

Inne darmowe opcje: Netlify Drop (przeciągasz folder na app.netlify.com/drop) albo Cloudflare Pages.

## Dane i licencje
- Mapa: dane © współtwórcy OpenStreetMap, kafelki wektorowe OpenFreeMap (bez klucza) z własnym stylem w `src/map/style.js`. Gdy nie działają, gra przełącza się na przyciemnione kafelki rastrowe OpenStreetMap.
- Miejsca: Overpass API (OpenStreetMap). Jeśli nie odpowiada, gra generuje wraki i ruiny.
- MapLibre GL JS 4.7.1 (BSD-3) znajduje się w folderze `vendor/`.
- Zapis gry przechowuje localStorage przeglądarki.

## Dla twórców

Opis budowy gry i plan trybu wieloosobowego: [ARCHITECTURE.md](ARCHITECTURE.md). Testy: `npm test`.
