const QUESTIONS_BANK = [
  // Pi Network
  { type: "pi", cat: "🟣 Pi Network", q: "À quelle date symbolique Pi Network a-t-il été lancé ?", opts: ["14 mars 2019 (Pi Day)", "1er janvier 2020", "31 octobre 2018", "14 juillet 2021"], ans: 0, info: "Le 14 mars (3/14) correspond au nombre mathématique Pi (3,14)." },
  { type: "pi", cat: "🟣 Pi Network", q: "De quelle université viennent les fondateurs de Pi Network ?", opts: ["Harvard", "MIT", "Stanford", "Oxford"], ans: 2, info: "Nicolas Kokkalis et Chengdiao Fan sont docteurs de l'université de Stanford." },
  { type: "pi", cat: "🟣 Pi Network", q: "Quel protocole de consensus utilise la blockchain Pi ?", opts: ["Proof of Work", "Stellar Consensus Protocol (SCP)", "Proof of History", "Lightning"], ans: 1, info: "Le SCP permet de sécuriser le réseau sans gaspiller d'électricité." },
  { type: "pi", cat: "🟣 Pi Network", q: "Quelle application officielle permet d'ouvrir les Pi Apps et le Pi Wallet ?", opts: ["Pi Miner", "Pi Browser", "Pi Chrome", "Pi Exchange"], ans: 1, info: "Pi Browser est le navigateur officiel de l'écosystème Web3 de Pi." },
  { type: "pi", cat: "🟣 Pi Network", q: "Combien de personnes faut-il dans son Cercle de Sécurité pour atteindre 100 % ?", opts: ["3 personnes", "5 personnes", "10 personnes", "20 personnes"], ans: 1, info: "5 Pionniers de confiance suffisent pour compléter votre cercle à 100 %." },

  // Culture générale
  { type: "culture", cat: "🌍 Culture", q: "Quel est le plus grand océan du monde ?", opts: ["Atlantique", "Indien", "Pacifique", "Arctique"], ans: 2, info: "L'océan Pacifique couvre environ un tiers de toute la planète." },
  { type: "culture", cat: "🌍 Culture", q: "Quel continent compte le plus grand nombre de pays ?", opts: ["L'Asie", "L'Europe", "L'Amérique", "L'Afrique"], ans: 3, info: "L'Afrique compte 54 pays souverains reconnus par l'ONU." },
  { type: "culture", cat: "🌍 Culture", q: "Qui a peint « La Joconde » ?", opts: ["Picasso", "Michel-Ange", "Van Gogh", "Léonard de Vinci"], ans: 3, info: "Elle est exposée au musée du Louvre à Paris." },
  { type: "culture", cat: "🌍 Culture", q: "Quelle est la capitale du Japon ?", opts: ["Kyoto", "Tokyo", "Osaka", "Séoul"], ans: 1, info: "Tokyo est la plus grande aire urbaine du monde." },
  { type: "culture", cat: "🌍 Culture", q: "Quel est le plus haut sommet du monde ?", opts: ["Le Kilimandjaro", "Le Mont Blanc", "L'Everest", "Le K2"], ans: 2, info: "L'Everest culmine à environ 8 849 mètres dans l'Himalaya." },

  // Sport
  { type: "sport", cat: "⚽ Sport", q: "Qui a remporté la Coupe du Monde de football 2022 ?", opts: ["La France", "Le Brésil", "L'Argentine", "Le Maroc"], ans: 2, info: "L'Argentine a gagné la finale face à la France aux tirs au but." },
  { type: "sport", cat: "⚽ Sport", q: "Combien de joueurs par équipe sont sur le terrain au coup d'envoi d'un match de football ?", opts: ["9", "10", "11", "12"], ans: 2, info: "10 joueurs de champ et 1 gardien, soit 11 joueurs au total." },
  { type: "sport", cat: "⚽ Sport", q: "Quel sport est pratiqué en NBA ?", opts: ["Baseball", "Basketball", "Football américain", "Hockey"], ans: 1, info: "La NBA est la ligue nord-américaine de basketball." },
  { type: "sport", cat: "⚽ Sport", q: "Combien y a-t-il d'anneaux sur le drapeau olympique ?", opts: ["4", "5", "6", "7"], ans: 1, info: "Les 5 anneaux symbolisent les 5 continents unis par le sport." },
  { type: "sport", cat: "⚽ Sport", q: "Quelle est la durée réglementaire d'un match de football (hors prolongations) ?", opts: ["60 minutes", "80 minutes", "90 minutes", "100 minutes"], ans: 2, info: "Deux mi-temps de 45 minutes chacune." },

  // Sciences & Tech
  { type: "tech", cat: "🔬 Sciences", q: "Quel est le symbole chimique de l'or ?", opts: ["Ag", "Or", "Au", "Fe"], ans: 2, info: "Au vient du mot latin « Aurum »." },
  { type: "tech", cat: "🔬 Sciences", q: "Combien de cœurs possède une pieuvre ?", opts: ["1", "2", "3", "4"], ans: 2, info: "2 cœurs pour ses branchies et 1 cœur principal." },
  { type: "tech", cat: "💻 Tech", q: "En quelle année l'homme a-t-il marché sur la Lune pour la première fois ?", opts: ["1965", "1969", "1972", "1959"], ans: 1, info: "Neil Armstrong a posé le pied sur la Lune le 20 juillet 1969." },
  { type: "tech", cat: "🌌 Espace", q: "Quelle est la planète la plus proche du Soleil ?", opts: ["Vénus", "Mars", "Mercure", "La Terre"], ans: 2, info: "Mercure fait le tour du Soleil en seulement 88 jours." },
  { type: "tech", cat: "🔢 Maths", q: "Quelle est la valeur approchée du nombre Pi (π) ?", opts: ["2,718", "3,14159", "1,618", "3,4159"], ans: 1, info: "Pi est le rapport entre le périmètre d'un cercle et son diamètre." }
];
