import { cardName, isJoker, points, rank, suit } from "../game/cards";
import { ANIMALS } from "../game/protocol";
import { jokerCount, type MakaoRules } from "../game/makao";
import { makaoText } from "./makao";

export type Language = "en" | "pl";

export function preferredLanguage(
  saved: string | null,
  languages: readonly string[],
): Language {
  if (saved === "pl" || saved === "en") return saved;
  for (const tag of languages) {
    const base = tag.split(/[-_]/)[0].toLowerCase();
    if (base === "pl" || base === "en") return base;
  }
  return "en";
}

const polishRules = new Intl.PluralRules("pl");
function plural(n: number, one: string, few: string, many: string) {
  const category = polishRules.select(n);
  return category === "one" ? one : category === "few" ? few : many;
}

const polishRanks = [
  "as",
  "dwójka",
  "trójka",
  "czwórka",
  "piątka",
  "szóstka",
  "siódemka",
  "ósemka",
  "dziewiątka",
  "dziesiątka",
  "walet",
  "dama",
  "król",
];
const polishSuits = ["pik", "kier", "trefl", "karo"];

// All formatting happens in the viewer's language. Shared names and card IDs
// are kept unchanged so two people at the same table can use different languages.
function messages(language: Language) {
  const pl = language === "pl";
  const text = (english: string, polish: string) => (pl ? polish : english);
  const roundCount = (n: number) =>
    n +
    " " +
    (pl ? plural(n, "runda", "rundy", "rund") : n === 1 ? "round" : "rounds");
  const pointWord = (n: number) =>
    pl
      ? plural(n, "punkt", "punkty", "punktów")
      : Math.abs(n) === 1
        ? "point"
        : "points";
  const cardCount = (n: number) =>
    n +
    " " +
    (pl ? plural(n, "karta", "karty", "kart") : n === 1 ? "card" : "cards");
  const pointCount = (n: number) => points(n) + " " + pointWord(n);
  const stack = (n: number) => text("Stack ", "Stos ") + n;
  const tie = (n: number) => text("Tie-break ", "Dogrywka ") + n;
  const round = (n: number) => text("Round ", "Runda ") + n;
  const jokers = (n: number) =>
    text(n + " jokers", n === 3 ? "3 jokery" : "6 jokerów");
  const safeQueen = text("Safe queen (Q♠)", "Bezpieczna dama (Q♠)");
  const stopMakao = "Stop Makao";
  return {
    makao: makaoText(language),
    description: text(
      "Play Two Stacks or Makao with 2–6 players. Challenge computer opponents or invite friends to your table.",
      "Zagraj w Two Stacks lub makao w gronie 2–6 osób. Zmierz się z botami albo zaproś znajomych do stołu.",
    ),
    language: text("Language", "Język"),
    modes: text("Game modes", "Tryby gry"),
    chooseGame: text("Choose a game", "Wybierz grę"),
    solo: text("Play solo", "Graj solo"),
    friends: text("Play with friends", "Graj ze znajomymi"),
    guide: text("How to play", "Jak grać"),
    soundOn: text("Turn sound on", "Włącz dźwięk"),
    mute: text("Mute sound", "Wycisz dźwięk"),
    fullscreen: text("Enter fullscreen", "Włącz pełny ekran"),
    exitFullscreen: text("Exit fullscreen", "Wyłącz pełny ekran"),
    close: text("Close", "Zamknij"),
    dismiss: text("Dismiss", "Zamknij komunikat"),
    reconnect: text("Reconnecting…", "Przywracanie połączenia…"),
    restoring: text(
      "Reconnecting to your table…",
      "Przywracanie połączenia ze stołem…",
    ),
    menu: text("Main menu", "Menu główne"),
    leaveGame: text("Leave game", "Opuść grę"),
    leaveRoom: text("Leave room", "Opuść pokój"),
    leaveGameQuestion: text("Leave game?", "Opuścić grę?"),
    leaveRoomQuestion: text("Leave room?", "Opuścić pokój?"),
    endSolo: text("This solo game will end.", "To zakończy grę solo."),
    endOnline: text(
      "You’ll leave this table and return to the menu.",
      "Opuścisz stół i wrócisz do menu.",
    ),
    substitute: text(
      "A computer player will finish your hand if others are still playing.",
      "Jeśli inni nadal grają, bot dokończy rozgrywkę za Ciebie.",
    ),
    giveUp: text(
      "You’ll give up your seat. You can rejoin before the game starts.",
      "Zwolnisz swoje miejsce. Możesz dołączyć ponownie przed rozpoczęciem gry.",
    ),
    stay: text("Stay at the table", "Zostań przy stole"),

    // Invitations and room setup
    roomCode: text("Room code", "Kod pokoju"),
    copy: text("Copy link", "Kopiuj link"),
    copied: text("Link copied", "Skopiowano"),
    share: text("Share", "Udostępnij"),
    inviteLink: text("Invite link", "Link do pokoju"),
    shareLink: text("Share this link", "Udostępnij ten link"),
    inviteText: (game: string) =>
      text(
        "Join my table in " + game + "!",
        "Dołącz do mojego stołu w " + game + "!",
      ),
    inviteUntilDeal: text(
      "Friends can join until the host deals.",
      "Znajomi mogą dołączyć do pierwszego rozdania.",
    ),
    full: text("Every seat is taken.", "Wszystkie miejsca są zajęte."),
    botsAtDeal: (n: number) =>
      pl
        ? "Przy rozdaniu " +
          (n === 1
            ? "dołączy 1 bot"
            : n <= 4
              ? "dołączą " + n + " boty"
              : "dołączy " + n + " botów") +
          "."
        : n + (n === 1 ? " bot" : " bots") + " will join at the deal.",
    roundCount,
    roundsPerMatch: text("Rounds per match", "Liczba rund"),
    fewerRounds: text("Fewer rounds", "Mniej rund"),
    moreRounds: text("More rounds", "Więcej rund"),
    jokers,
    jokerNote: text(
      "Each can stand for any card.",
      "Każdy zastępuje dowolną kartę.",
    ),
    safeQueen,
    queenNote: text(
      "Blocks attacks from 2, 3, K♥ and K♠.",
      "Blokuje ataki 2, 3, K♥ i K♠.",
    ),
    stopMakao,
    stopNeedsPlayers: text(
      "Available when another person joins.",
      "Dostępne, gdy dołączy druga osoba.",
    ),
    stopNote: text(
      "Catch a missed call for a five-card penalty. Bots are exempt.",
      "Za brak makao można dostać pięć kart. Boty nie biorą w tym udziału.",
    ),
    makaoOptions: (rules: MakaoRules, seats: number) =>
      [
        rules.jokers && jokers(jokerCount(seats)),
        rules.queenBlocks && safeQueen,
        rules.stopMakao && stopMakao,
      ]
        .filter(Boolean)
        .join(" · ") || text("Standard rules", "Zasady podstawowe"),
    logMakaoDraw: (n: number) =>
      pl
        ? "dobiera " + n + " " + plural(n, "kartę", "karty", "kart") + "."
        : "drew " + cardCount(n) + ".",
    fillBots: text("Fill empty seats with bots", "Uzupełnij skład botami"),
    joinTable: text("Join a table", "Dołącz do stołu"),
    createTab: text("Create a room", "Nowy pokój"),
    joinCode: text("Join with code", "Dołącz z kodem"),
    invitation: text("You’re invited to room", "Zaproszenie do pokoju"),
    portrait: text("Choose a portrait", "Wybierz awatar"),
    animals: pl
      ? [
          "Szop",
          "Lis",
          "Lew",
          "Sowa",
          "Królik",
          "Niedźwiedź",
          "Kot",
          "Żaba",
          "Pies",
        ]
      : ANIMALS,
    yourName: text("Your name", "Twój nick"),
    enterName: text("Enter your name", "Wpisz swój nick"),
    computers: text("Computer opponents", "Liczba botów"),
    fewer: text("Fewer opponents", "Mniej przeciwników"),
    more: text("More opponents", "Więcej przeciwników"),
    opponents: text("Opponents", "Przeciwnicy"),
    difficulty: text("Difficulty", "Poziom trudności"),
    relaxed: text("Relaxed", "Łatwy"),
    clever: text("Clever", "Trudny"),
    shareIntro: text(
      "Share a room link with up to five friends.",
      "Wyślij link do pokoju maksymalnie pięciu znajomym.",
    ),
    opening: text("Opening table…", "Otwieranie stołu…"),
    deal: text("Deal cards", "Rozdaj karty"),
    join: text("Join room", "Dołącz do pokoju"),
    create: text("Create room", "Utwórz pokój"),
    gameRoom: text("Game room", "Pokój gry"),
    players: text("Players", "Gracze"),
    playersCount: text("players", "graczy"),
    you: text("You", "Ty"),
    youNote: text("(you)", "(Ty)"),
    away: text("Away", "Brak sieci"),
    host: text("Host", "Gospodarz"),
    cpu: text("CPU", "Bot"),
    remove: (name: string) => text("Remove ", "Usuń gracza ") + name,
    addBot: text("Add computer player", "Dodaj bota"),
    waiting: text("Waiting for players…", "Czekamy na graczy…"),
    start: text("Start game", "Rozpocznij grę"),
    waitStart: (name: string) =>
      pl
        ? "Czekamy, aż " + name + " rozpocznie grę…"
        : "Waiting for " + name + " to start the game…",
    removeQuestion: text("Remove player?", "Usunąć gracza?"),
    removeNote: (name: string) =>
      name +
      text(
        " will lose their seat at this table.",
        " straci miejsce przy tym stole.",
      ),
    removePlayer: text("Remove player", "Usuń gracza"),
    cancel: text("Cancel", "Anuluj"),

    // Table, cards and turn prompts
    cardName: (card: number) =>
      isJoker(card)
        ? text("Joker", "joker")
        : pl
          ? polishRanks[rank(card)] + " " + polishSuits[suit(card)]
          : cardName(card),
    cardCount,
    pointCount,
    pointWord,
    stack,
    round,
    tie,
    pt: (n: number) => (pl ? "pkt" : Math.abs(n) === 1 ? "pt" : "pts"),
    pts: text("pts", "pkt"),
    on: text("on", "na"),
    otherPlayers: text("Other players", "Pozostali gracze"),
    computer: text("computer", "bot"),
    playing: text("playing", "teraz gra"),
    out: text("Out", "Poza grą"),
    done: text("Done", "Koniec"),
    readyCard: (name: string) =>
      pl ? "wybrana karta, " + name : name + " ready",
    locked: text("Locked", "Blokada"),
    drawn: text("Drawn", "Dobrano"),
    draw: text("Draw 2", "Dobierz 2"),
    stock: (n: number) => cardCount(n) + text(" in draw pile", " w talii"),
    piles: text("Stacks and draw pile", "Stosy i talia"),
    hand: text("Your hand", "Twoje karty"),
    drawnCard: text(", drawn", ", dobrana"),
    fresh: text("New", "Nowa"),
    handsEmpty: text(
      "All hands are empty.",
      "Wszyscy zagrali już swoje karty.",
    ),
    watchTie: text(
      "The tied leaders play one card at a time.",
      "Liderzy grają po jednej karcie.",
    ),
    othersFinishing: text(
      "Your hand is clear. The others are finishing.",
      "Nie masz już kart. Pozostali kończą grę.",
    ),
    drewTwo: text("Drew two cards.", "Dobrano dwie karty."),
    single: text("One card per turn.", "Jedna karta na turę."),
    lockedWaiting: text(
      "The deck is locked. Finish your hand.",
      "Talia zablokowana. Zagraj pozostałe karty.",
    ),
    waitTurn: text("Waiting for their play.", "Czekamy na ruch."),
    pickFor: (n: number) =>
      text("Pick a card for stack ", "Wybierz kartę na stos ") + n + ".",
    stackFor: (name: string) =>
      pl
        ? "Wybrana karta to " + name + ". Wybierz stos."
        : "Choose a stack for the " + name.toLowerCase() + ".",
    confirm: text(
      "Confirm your play or tap a stack to take a card back.",
      "Zatwierdź ruch lub dotknij stosu, by cofnąć kartę.",
    ),
    placeOn: (n: number) =>
      text(
        "Drop on stack " + n + " to play.",
        "Upuść kartę na stos " + n + ", by zagrać.",
      ),
    playSingle: text(
      "Play one card on either stack.",
      "Połóż jedną kartę na dowolny stos.",
    ),
    lockedTurn: text(
      "Deck locked. Play one card on each stack.",
      "Talia zablokowana. Zagraj po karcie na każdy stos.",
    ),
    drewTurn: text(
      "You drew two. Play one card on each stack.",
      "Dobrano dwie karty. Zagraj po jednej na każdy stos.",
    ),
    pick: text(
      "Drag to both stacks or tap to preview.",
      "Przeciągnij karty na oba stosy lub dotknij, by sprawdzić wynik.",
    ),
    tieNotice: (n: number) =>
      tie(n) + text(" · One card per turn", " · Jedna karta na turę"),
    lockNotice: (name: string) =>
      name +
      text(" went out · Deck locked", " nie ma już kart · Talia zablokowana"),
    shuffled: text("Draw pile reshuffled", "Talia przetasowana"),
    complete: text("Round complete", "Koniec rundy"),
    yourTurn: text("Your turn", "Twój ruch"),
    turn: (name: string) => (pl ? "Teraz gra " + name : name + "’s turn"),
    cover: text(
      "Reconnecting. A computer will cover the turn if needed.",
      "Trwa łączenie. W razie potrzeby ruch wykona bot.",
    ),
    ready: text("Ready to play", "Potwierdź ruch"),
    empty: text("Hand complete", "Koniec kart"),
    watching: text("Watching the tie-break", "Obserwujesz dogrywkę"),
    undo: text("Undo selection", "Cofnij wybór"),
    swap: text("Swap cards", "Zamień karty"),
    switchStack: text("Switch stack", "Zmień stos"),
    playCard: text("Play card", "Zagraj kartę"),
    playCards: text("Play cards", "Zagraj karty"),

    // Match scores and results
    roundOf: (n: number, limit: number) =>
      round(n) + text(" of ", " z ") + limit,
    extra: (n: number) => text("Extra round ", "Dodatkowa runda ") + n,
    shortExtra: (n: number) => text("Extra ", "Dodatkowa ") + n,
    scoreboard: text("Scoreboard", "Tabela wyników"),
    roundWins: text("Round wins", "Wygrane rundy"),
    player: text("Player", "Gracz"),
    wins: text("Wins", "Wygrane"),
    winsCount: (n: number) =>
      n +
      " " +
      (pl
        ? plural(n, "wygrana", "wygrane", "wygranych")
        : n === 1
          ? "win"
          : "wins"),
    wonRound: (n: number) => text("Won round ", "Wygrana w rundzie ") + n,
    winMark: (name: string, n: number) =>
      pl ? "Rundę " + n + " wygrywa " + name : name + " won round " + n,
    first: text("First place", "Pierwsze miejsce"),
    previous: text("Previous rounds", "Poprzednie rundy"),
    next: text("Next rounds", "Kolejne rundy"),
    page: (start: number, end: number, total: number) =>
      text("Rounds ", "Rundy ") +
      start +
      "–" +
      end +
      text(" of ", " z ") +
      total,
    checkGuide: text(
      "Each check marks a round won.",
      "Każdy znacznik oznacza wygraną rundę.",
    ),
    back: text("Back to table", "Wróć do stołu"),
    history: text("Turn history", "Historia ruchów"),
    reshuffled: text("The deck was reshuffled.", "Talia została przetasowana."),
    logDraw: text("drew two cards.", "dobiera dwie karty."),
    logTie: (n: number) =>
      pl ? "Dogrywkę nr " + n + " zaczyna" : tie(n) + " began with",
    logLock: text(
      "went out, locking the deck.",
      "nie ma już kart. Talia została zablokowana.",
    ),
    logWin: text("won the round.", "wygrywa rundę."),
    closest: text(
      "Scores closest to zero lead.",
      "Prowadzi wynik najbliższy zeru.",
    ),
    latest: text("Latest moves", "Ostatnie ruchy"),
    noCards: text("No cards played yet.", "Nikt jeszcze nie zagrał karty."),
    tied: text("Tied for first", "Remis na pierwszym miejscu"),
    drawnMatch: text("Match drawn", "Mecz zakończony remisem"),
    youWon: text("You won the match!", "Wygrywasz mecz!"),
    matchWinner: (name: string) =>
      name + text(" wins the match!", " wygrywa mecz!"),
    youWonRound: text("You won the round!", "Wygrywasz rundę!"),
    roundWinner: (name: string) =>
      name + text(" wins the round!", " wygrywa rundę!"),
    roundsComplete: (n: number) =>
      pl ? "Rozegrane rundy · " + n : roundCount(n) + " complete",
    lastRound: (name: string) =>
      pl ? "Ostatnią rundę wygrywa " + name : name + " won the last round",
    extraOffer: text(
      "Play one more round with everyone or share first place.",
      "Zagrajcie jeszcze jedną rundę w pełnym składzie lub podzielcie się pierwszym miejscem.",
    ),
    waitChoice: text(
      "Waiting for the host to choose another round or a draw.",
      "Gospodarz zdecyduje, czy gramy dalej, czy kończymy remisem.",
    ),
    roundComplete: (label: string) => label + text(" complete", " zakończona"),
    tieNote: text(
      "Only tied leaders continued. The last tie-break decides the winner.",
      "Dalej grali tylko remisujący liderzy. O zwycięstwie rozstrzyga ostatnia dogrywka.",
    ),
    reset: text(
      "Return to the lobby and clear all wins from this match?",
      "Wrócić do pokoju i wyzerować wyniki tego meczu?",
    ),
    end: text("End match", "Zakończ mecz"),
    keepPlaying: text("Keep playing", "Graj dalej"),
    anotherRound: text("Play one more round", "Zagraj jeszcze jedną rundę"),
    finishDraw: text("Finish as a draw", "Zakończ remisem"),
    newMatch: text("New match", "Nowy mecz"),
    nextRound: text("Next round", "Następna runda"),
    lobby: text("Back to lobby", "Wróć do pokoju"),
    waitNew: text(
      "Waiting for the host to start a new match…",
      "Czekamy, aż gospodarz rozpocznie nowy mecz…",
    ),
    waitDeal: text(
      "Waiting for the host to deal the next round…",
      "Czekamy, aż gospodarz rozda karty w kolejnej rundzie…",
    ),
  };
}
export type GameText = ReturnType<typeof messages>;
export const labels = { en: messages("en"), pl: messages("pl") };
