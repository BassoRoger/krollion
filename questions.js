// Spørgsmålspuljen. Nye spørgsmål tilføjes KUN nederst, ellers skifter tidligere dages spørgsmål.
// Hvert svar: "Navn|alternativ|alternativ:andel i procent".
// Andelen er startværdier fra testpanelet. Senere erstattes de af rigtige spillertal.
window.KROLLION_QUESTIONS = [
  {
    q: "Nævn en hovedstad, der starter med B",
    a: [
      "Berlin:30", "Bruxelles|Brussel:12", "Budapest:10", "Bern:8", "Buenos Aires:6",
      "Bukarest|Bucuresti:6", "Beijing|Peking:6", "Beograd|Belgrad:5", "Bratislava:5",
      "Bangkok:5", "Bogotá|Bogota:4", "Bagdad|Baghdad:2", "Beirut:2", "Brasília|Brasilia:2",
      "Baku:1", "Bamako:0.3", "Bishkek:0.3", "Belmopan:0.3", "Brazzaville:0.3",
      "Bangui:0.2", "Bissau:0.2", "Bridgetown:0.2", "Bandar Seri Begawan:0.2", "Basseterre:0.1"
    ]
  },
  {
    q: "Nævn en person fra Matador",
    a: [
      "Mads Skjern|Skjern:25", "Maude Varnæs|Maude:12", "Hans Christian Varnæs|Varnæs:8",
      "Ingeborg Skjern|Ingeborg:6", "Agnes:6", "Misse Mortensen|Misse:5", "Laura:4",
      "Regitze Varnæs|Regitze:4", "Daniel Skjern|Daniel:3", "Kristen Skjern|Kristen:3",
      "Elisabeth Friis|Elisabeth:3", "Røde|Lauritz Jensen:2", "Ellen Skjern|Ellen:1",
      "Ulrik Varnæs|Ulrik:1", "Viggo Skjold Hansen|Skjold Hansen:0.8",
      "Fernando Møghe|Møghe:0.4", "Arnold Vinther|Vinther:0.3"
    ]
  },
  {
    q: "Nævn en dansk ø",
    a: [
      "Fyn:25", "Sjælland:22", "Bornholm:15", "Lolland:6", "Falster:5", "Møn:4", "Ærø:4",
      "Samsø:4", "Langeland:3", "Als:2", "Fanø:2", "Rømø:2", "Amager:2", "Læsø:1",
      "Anholt:1", "Mors:1", "Tåsinge:0.8", "Christiansø:0.6", "Fur:0.5", "Thurø:0.5",
      "Mandø:0.5", "Endelave:0.3", "Tunø:0.3", "Venø:0.3", "Sejerø:0.3", "Hjarnø:0.2",
      "Omø:0.2", "Agersø:0.2", "Livø:0.2", "Strynø:0.2", "Fejø:0.2", "Femø:0.2",
      "Bogø:0.2", "Orø:0.2", "Avernakø:0.1", "Lyø:0.1", "Drejø:0.1", "Askø:0.1",
      "Egholm:0.1", "Hesselø:0.1", "Nekselø:0.1"
    ]
  },
  {
    q: "Nævn et land i Sydamerika",
    a: [
      "Brasilien:30", "Argentina:22", "Chile:12", "Colombia:9", "Peru:8", "Venezuela:5",
      "Ecuador:4", "Bolivia:4", "Uruguay:3", "Paraguay:2", "Guyana:0.4", "Surinam|Suriname:0.3"
    ]
  },
  {
    q: "Nævn en planet i vores solsystem",
    a: [
      "Mars:30", "Jupiter:20", "Saturn:12", "Venus:10", "Jorden:10", "Merkur:6",
      "Neptun:6", "Uranus:5"
    ]
  },
  {
    q: "Nævn en spiller fra det danske herrelandshold i fodbold",
    a: [
      "Christian Eriksen|Eriksen:35", "Peter Schmeichel:12", "Kasper Schmeichel:10",
      "Michael Laudrup:10", "Simon Kjær|Kjær:8", "Rasmus Højlund|Højlund:6",
      "Brian Laudrup:5", "Pierre-Emile Højbjerg|Højbjerg:4", "Nicklas Bendtner|Bendtner:3",
      "Jon Dahl Tomasson|Tomasson:2", "Andreas Christensen:2", "Yussuf Poulsen|Poulsen:2",
      "Daniel Agger|Agger:1", "Martin Braithwaite|Braithwaite:1", "Mikkel Damsgaard|Damsgaard:1",
      "Preben Elkjær|Elkjær:1", "Thomas Delaney|Delaney:0.8", "Joakim Mæhle|Mæhle:0.8",
      "Kasper Dolberg|Dolberg:0.6", "Joachim Andersen:0.6", "Allan Simonsen|Simonsen:0.5",
      "Dennis Rommedahl|Rommedahl:0.5", "Jannik Vestergaard|Vestergaard:0.5",
      "Morten Olsen:0.4", "John Jensen:0.3", "Thomas Helveg|Helveg:0.2",
      "Flemming Povlsen|Povlsen:0.2", "Henrik Larsen:0.2"
    ]
  },
  {
    q: "Nævn et grundstof",
    a: [
      "Ilt|Oxygen:18", "Brint|Hydrogen:14", "Kulstof|Carbon:12", "Guld:10", "Jern:8",
      "Kvælstof|Nitrogen:6", "Helium:6", "Sølv:5", "Kobber:3", "Natrium:2", "Uran:2",
      "Klor:2", "Bly:2", "Aluminium:2", "Calcium:1", "Kalium:1", "Zink:1", "Neon:1",
      "Magnesium:1", "Svovl:1", "Kviksølv:1", "Lithium|Litium:1", "Platin:0.5",
      "Titan:0.5", "Fosfor:0.5", "Tin:0.5", "Silicium:0.5", "Plutonium:0.5", "Argon:0.3",
      "Nikkel:0.3", "Fluor:0.3", "Jod:0.3", "Krypton:0.3", "Radon:0.2", "Kobolt|Cobalt:0.2",
      "Wolfram:0.2", "Bor:0.2", "Xenon:0.2", "Mangan:0.1", "Krom:0.1", "Beryllium:0.1",
      "Gallium:0.1", "Germanium:0.1", "Selen:0.1", "Arsen:0.1", "Radium:0.1",
      "Osmium:0.05", "Iridium:0.05", "Thorium:0.05", "Polonium:0.05", "Cæsium|Cesium:0.05"
    ]
  },
  {
    q: "Nævn en hovedstad i Europa",
    a: [
      "Paris:22", "London:18", "Berlin:14", "Rom:8", "Madrid:7", "København:6", "Oslo:5",
      "Stockholm:5", "Amsterdam:3", "Wien:2", "Helsinki|Helsingfors:2", "Lissabon:2",
      "Athen:1.5", "Bruxelles|Brussel:1.5", "Prag:1", "Warszawa|Warszawa:1", "Dublin:1",
      "Budapest:0.8", "Moskva:0.8", "Reykjavik|Reykjavík:0.6", "Bern:0.5", "Kyiv|Kiev:0.5",
      "Tallinn:0.3", "Riga:0.3", "Vilnius:0.2", "Minsk:0.2", "Bukarest:0.2", "Sofia:0.2",
      "Beograd:0.2", "Zagreb:0.2", "Ljubljana:0.2", "Bratislava:0.2", "Luxembourg:0.2",
      "Valletta:0.1", "Monaco:0.1", "Tirana:0.1", "Sarajevo:0.1", "Vatikanstaten:0.1",
      "Andorra la Vella:0.05", "San Marino:0.05", "Vaduz:0.05", "Podgorica:0.05",
      "Skopje:0.05", "Chisinau|Chișinău:0.05", "Nicosia:0.05"
    ]
  },
  {
    q: "Nævn et medlem af den danske kongefamilie",
    a: [
      "Kong Frederik|Frederik:25", "Dronning Margrethe|Margrethe:18", "Dronning Mary|Mary:20",
      "Kronprins Christian|Christian:12", "Prins Joachim|Joachim:6", "Prinsesse Isabella|Isabella:5",
      "Prins Vincent|Vincent:4", "Prinsesse Josephine|Josephine:3", "Prinsesse Marie|Marie:3",
      "Prins Nikolai|Nikolai:3", "Prins Felix|Felix:1.5", "Prins Henrik|Henrik:1",
      "Prinsesse Athena|Athena:0.8", "Prinsesse Benedikte|Benedikte:0.5"
    ]
  },
  {
    q: "Nævn en person fra Olsen Banden",
    a: [
      "Egon Olsen|Egon:40", "Benny Frandsen|Benny:20", "Kjeld Jensen|Kjeld:18",
      "Yvonne Jensen|Yvonne:12", "Børge Jensen|Børge:3", "Hallandsen:2",
      "Dynamit-Harry|Dynamit Harry:0.8", "Kriminalassistent Jensen:0.5"
    ]
  },
  {
    q: "Nævn et pattedyr, der lever vildt i Danmark",
    a: [
      "Ræv:18", "Rådyr:14", "Hare:8", "Egern:8", "Pindsvin:8", "Grævling:4", "Krondyr:4",
      "Mus:4", "Sæl:4", "Muldvarp:3", "Vildsvin:2", "Ulv:2", "Odder:1", "Marsvin:1",
      "Flagermus:1", "Dådyr:1", "Mår:0.5", "Mink:0.5", "Bæver:0.5", "Ilder:0.3",
      "Hermelin|Lækat:0.3", "Sikahjort|Sika:0.3", "Gråsæl:0.3", "Spættet sæl:0.3",
      "Brud:0.2", "Spidsmus:0.2", "Mosegris:0.2", "Husmår:0.2", "Skovmår:0.2"
    ]
  },
  {
    q: "Nævn en verdensberømt maler",
    a: [
      "Pablo Picasso|Picasso:20", "Vincent van Gogh|Van Gogh:20", "Leonardo da Vinci|Da Vinci|Leonardo:15",
      "Claude Monet|Monet:8", "Rembrandt:6", "Michelangelo:5", "Salvador Dalí|Dali|Dalí:5",
      "Edvard Munch|Munch:3", "Andy Warhol|Warhol:3", "Frida Kahlo|Kahlo:2", "Banksy:2",
      "Henri Matisse|Matisse:1", "Auguste Renoir|Renoir:1", "Johannes Vermeer|Vermeer:1",
      "Paul Cézanne|Cezanne|Cézanne:0.8", "Raffael|Rafael:0.8", "Gustav Klimt|Klimt:0.6",
      "Paul Gauguin|Gauguin:0.5", "Edgar Degas|Degas:0.5", "Sandro Botticelli|Botticelli:0.5",
      "P.S. Krøyer|Krøyer:0.5", "Wassily Kandinsky|Kandinsky:0.4", "René Magritte|Magritte:0.4",
      "Caravaggio:0.4", "Jackson Pollock|Pollock:0.3", "Francisco Goya|Goya:0.3",
      "Peter Paul Rubens|Rubens:0.3", "Édouard Manet|Manet:0.3", "Vilhelm Hammershøi|Hammershøi:0.3",
      "William Turner|Turner:0.2", "Edward Hopper|Hopper:0.2", "Diego Velázquez|Velazquez|Velázquez:0.2",
      "Jean-Michel Basquiat|Basquiat:0.2", "Hieronymus Bosch|Bosch:0.2", "Pieter Bruegel|Bruegel:0.2",
      "Marc Chagall|Chagall:0.2", "Joan Miró|Miro|Miró:0.2", "Piet Mondrian|Mondrian:0.2",
      "Tizian|Titian:0.1", "El Greco:0.1", "Georges Seurat|Seurat:0.1", "Hokusai:0.1",
      "Henri de Toulouse-Lautrec|Toulouse-Lautrec:0.1"
    ]
  },
  {
    q: "Nævn en farve i regnbuen",
    a: [
      "Rød:25", "Blå:20", "Grøn:15", "Gul:15", "Orange:10", "Lilla|Violet:10", "Indigo:5"
    ]
  },
  {
    q: "Nævn en verdensberømt musiker eller et band fra Storbritannien",
    a: [
      "The Beatles|Beatles:30", "Queen:12", "The Rolling Stones|Rolling Stones:8", "Ed Sheeran:8",
      "Adele:6", "Elton John:5", "Coldplay:5", "David Bowie|Bowie:3", "Pink Floyd:2",
      "Oasis:2", "Harry Styles:2", "One Direction:2", "Led Zeppelin:1", "Spice Girls:1",
      "Amy Winehouse:1", "Dua Lipa:1", "Freddie Mercury:1", "Paul McCartney:1", "John Lennon:1",
      "Radiohead:0.5", "Arctic Monkeys:0.5", "The Who:0.5", "The Police|Sting:0.5",
      "Sam Smith:0.5", "Phil Collins:0.5", "Robbie Williams:0.5", "George Michael:0.4",
      "Muse:0.3", "Black Sabbath:0.3", "Iron Maiden:0.3", "Depeche Mode:0.3", "Blur:0.3",
      "Lewis Capaldi:0.3", "Rod Stewart:0.3", "Duran Duran:0.2", "Genesis:0.2",
      "Deep Purple:0.2", "The Clash:0.2", "Sex Pistols:0.2", "Tom Jones:0.2", "Kate Bush:0.2"
    ]
  }
];
