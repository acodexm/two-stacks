import type { Language } from "./messages";

type Paragraph = [lead: string, body: string];
type Guide = {
  tabs: [string, string, string];
  next: [string, string, string];
  stack: string;
  play: string;
  stackRank: string;
  playRank: string;
  turn: Paragraph[];
  skipped: (n: number) => string;
  scoring: Paragraph[];
  winning: Paragraph[];
};

export const guides: Record<Language, Guide> = {
  en: {
    tabs: ["Your turn", "Scoring", "Winning"],
    next: ["See scoring", "How to win", "Got it"],
    stack: "Stack",
    play: "Play",
    stackRank: "Stack rank",
    playRank: "Play rank",
    turn: [
      [
        "Finish closest to zero.",
        "Two to six players get six cards each from a shuffled 52-card deck. Two cards start the stacks. Only you can see your hand.",
      ],
      [
        "Play one card on each stack.",
        "Drag a card to each stack. Dropping the second plays both cards immediately. In a tie-break, one drop is enough. Tap instead to preview points, swap cards and confirm.",
      ],
      [
        "Need more options?",
        "You can draw exactly two cards once per turn. You still play two, in any combination from your hand.",
      ],
    ],
    skipped: (n) =>
      "skips " +
      n +
      (n === 1 ? " rank." : " ranks.") +
      " Change either card to try another play.",
    scoring: [
      [
        "Each skipped rank costs one point.",
        "Matching and neighboring ranks cost nothing. Suits and colors never matter.",
      ],
      [
        "Count the shorter way in either direction.",
        "Ace sits between king and two, so playing a 2 on a queen skips K and A for −2.",
      ],
    ],
    winning: [
      [
        "First out locks the deck.",
        "Once a hand is empty, nobody can draw. You win as soon as your hand is empty and you have fewer penalties than everyone else still in the running.",
      ],
      [
        "Tied for the lead?",
        "Only those players get two more cards each. The first of them to empty their hand goes first. Play one card per turn on either stack, with no draws. The same win rule applies. If all hands are empty and the lead is still tied, repeat.",
      ],
      [
        "Out of draw cards?",
        "Keep both face-up tops and reshuffle all cards beneath them.",
      ],
      [
        "The first round starts at random.",
        "The player with the most penalties starts the next round, with ties decided randomly.",
      ],
      [
        "Win the most rounds to win the match.",
        "Choose the number of rounds before the deal. Each round is worth one win and penalties reset each round. If first place is tied at the end, the host can deal another full round for everyone or finish as a draw.",
      ],
    ],
  },
  pl: {
    tabs: ["Twój ruch", "Punkty", "Wygrana"],
    next: ["Jak liczyć punkty?", "Jak wygrać?", "Rozumiem"],
    stack: "Na stosie",
    play: "Zagrywasz",
    stackRank: "Wartość karty na stosie",
    playRank: "Wartość zagrywanej karty",
    turn: [
      [
        "Celuj w wynik najbliższy zeru.",
        "W grze bierze udział od 2 do 6 osób. Z potasowanej talii 52 kart każdy dostaje po 6 kart. Dwie odkryte karty rozpoczynają stosy. Tylko Ty widzisz swoje karty.",
      ],
      [
        "Zagraj po jednej karcie na każdy stos.",
        "Przeciągnij po karcie na każdy stos. Upuszczenie drugiej od razu zagrywa obie. W dogrywce wystarczy jedna karta. Możesz też wybrać karty dotknięciem, sprawdzić punkty i zamienić karty miejscami przed zatwierdzeniem.",
      ],
      [
        "Potrzebujesz większego wyboru?",
        "Raz na turę możesz dobrać dokładnie dwie karty. Nadal zagrywasz dwie dowolne karty z ręki, również te właśnie dobrane.",
      ],
    ],
    skipped: (n) =>
      (n === 0
        ? "nie kosztuje Cię ani punktu."
        : "to " +
          n +
          (n === 1
            ? " pominięta wartość."
            : n <= 4
              ? " pominięte wartości."
              : " pominiętych wartości.")) +
      " Zmień jedną z kart, żeby sprawdzić inny ruch.",
    scoring: [
      [
        "Za każdą pominiętą wartość tracisz punkt.",
        "Karty o tej samej lub sąsiedniej wartości nie kosztują punktów. Kolor karty nie ma znaczenia.",
      ],
      [
        "Licz zawsze krótszą drogą.",
        "As leży między królem a dwójką. Gdy zagrywasz 2 na damę (Q), pomijasz króla (K) i asa (A), więc tracisz 2 punkty.",
      ],
    ],
    winning: [
      [
        "Pierwsza osoba bez kart blokuje talię.",
        "Od tej chwili nikt nie dobiera kart. Wygrywasz, gdy nie masz już kart i masz mniej punktów karnych niż każdy z pozostałych graczy w grze.",
      ],
      [
        "Remis na prowadzeniu?",
        "Tylko liderzy dostają po dwie karty. Dogrywkę zaczyna osoba, która jako pierwsza z nich pozbyła się kart. W każdej turze zagraj jedną kartę na dowolny stos, bez dobierania. Zasada wygranej pozostaje taka sama. Jeśli po zagraniu wszystkich kart nadal jest remis, liderzy grają kolejną dogrywkę.",
      ],
      [
        "Skończyła się talia?",
        "Na każdym stosie zostaje wierzchnia karta. Pozostałe karty ze stosów tasujemy i tworzymy nową talię.",
      ],
      [
        "Pierwszą rundę zaczyna losowo wybrana osoba.",
        "Kolejną zaczyna gracz z największą stratą punktów w poprzedniej rundzie. W razie remisu decyduje losowanie.",
      ],
      [
        "Mecz wygrywa osoba z największą liczbą wygranych rund.",
        "Liczbę rund ustalacie przed grą. Każdą rundę zaczynacie od zera. Przy remisie na pierwszym miejscu gospodarz może rozdać wszystkim karty na dodatkową rundę lub zakończyć mecz remisem.",
      ],
    ],
  },
};
