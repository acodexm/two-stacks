import { rank, type Card } from "../game/cards";
import type { MakaoEffect } from "../game/makao";
import type { Language } from "./messages";

export function makaoText(language: Language) {
  const pl = language === "pl";
  const text = (english: string, polish: string) => (pl ? polish : english);
  const suits = pl
    ? ["Pik", "Kier", "Trefl", "Karo"]
    : ["Spades", "Hearts", "Clubs", "Diamonds"];
  const skip = (n: number) =>
    pl
      ? "Pomiń " + n + (n === 1 ? " turę" : n <= 4 ? " tury" : " tur")
      : "Skip " + n + (n === 1 ? " turn" : " turns");
  const draw = (n: number) => text("Draw ", "Dobierz ") + n;
  const request = (n: number) => text("Rank ", "Żądanie ") + n;
  const block = text("Attack blocked!", "Atak zablokowany!");
  const queen = text("Any card", "Dowolna karta");
  const effectName = (effect: MakaoEffect) => {
    switch (effect?.kind) {
      case "attack":
        return "+" + effect.count;
      case "demand":
        return request(effect.rank);
      case "suit":
        return suits[effect.suit];
      case "skip":
        return skip(effect.count);
      default:
        return "";
    }
  };
  return {
    draw,
    drawMore: (n: number) =>
      text("Draw " + n + " more", "Dobierz jeszcze " + n),
    skip,
    suits,
    block,
    effectName,
    queen,
    pile: text("Discard pile", "Stos kart"),
    table: text("At this table", "Przy tym stole"),
    pass: text("Pass", "Pasuj"),
    call: "Makao!",
    stop: "Stop Makao!",
    finish: text("Makao and out!", "Makao i po makale!"),
    chooseSuit: text("Choose a suit", "Wybierz kolor"),
    chooseRank: text("Request a rank", "Wybierz wartość"),
    jokerAs: text("Play joker as…", "Zagraj jokera jako…"),
    jokerRank: text("Joker rank", "Wartość jokera"),
    pickRank: text(
      "Pick a rank, then a suit.",
      "Wybierz wartość, a potem kolor.",
    ),
    rankRequest: text(
      "Everyone must play this rank, including you.",
      "Każdy musi zagrać kartę tej wartości, także Ty.",
    ),
    rank: (r: string) => text("Rank ", "Wartość ") + r,
    as: text("as", "jako"),
    addCard: text("Add to selection", "Dodaj do zaznaczenia"),
    set: (n: number) =>
      text(
        n + " cards selected.",
        "Wybrano " + n + (n < 5 ? " karty." : " kart."),
      ),
    addSet: text(
      "Tap cards marked + to add them.",
      "Dotknij karty z plusem, by ją dodać.",
    ),
    match: text(
      "Match rank or suit. Tap matching ranks to stack.",
      "Dopasuj kolor lub wartość. Łącz karty tej samej wartości.",
    ),
    playDrawn: text(
      "Play your new card or pass.",
      "Zagraj dobraną kartę albo spasuj.",
    ),
    noMatch: text(
      "No match. Draw one card.",
      "Brak pasującej karty. Dobierz jedną.",
    ),
    wait: text("Play a 4 or skip your turn.", "Zagraj 4 lub pomiń turę."),
    defend: text(
      "Defend or draw. The first card can save you.",
      "Broń się lub dobierz. Pierwsza karta może Cię uratować.",
    ),
    drawnDefense: text(
      "Play the new card to defend or draw the rest.",
      "Broń się dobraną kartą lub dobierz resztę.",
    ),
    demand: (n: number, jack: boolean) =>
      jack
        ? text(
            "Play " + n + " or change the request with a jack.",
            "Zagraj " + n + " lub zmień żądanie waletem.",
          )
        : text(
            "Play " + n + " if you have it.",
            "Jeśli masz kartę o wartości " + n + ", zagraj ją.",
          ),
    suitRequest: (n: number) =>
      text("Play the chosen suit or an ace.", "Zagraj żądany kolor albo asa.") +
      " · " +
      suits[n],
    lastCard: text(
      "Call Makao before you play.",
      "Zgłoś makao przed zagraniem.",
    ),
    missed: (name: string) =>
      text(name + " missed Makao!", name + " nie zgłasza makao!"),
    firstOut: text(
      "First to empty their hand wins.",
      "Wygrywa pierwsza osoba bez kart.",
    ),
    skipped: text("skipped a turn.", "pomija turę."),
    passed: text("passed.", "pasuje."),
    penalty: text("Missed Makao", "Brak makao"),
    played: text("played", "zagrywa"),
    requirements: (effect: MakaoEffect, top: Card) =>
      effectName(effect) || (rank(top) === 11 ? queen : ""),
  };
}

export const makaoGuides = {
  en: {
    tabs: ["Your turn", "Action cards", "Winning"],
    next: ["See action cards", "How to win", "Got it"],
    pages: [
      [
        [
          "Get rid of your cards first.",
          "Each player starts with five. Use one deck for 2–4 people and two for 5–6. A card from 5 to 10 starts the pile.",
        ],
        [
          "Match rank or suit.",
          "Drag a card onto the pile to play it. For aces, jacks and jokers, finish the choices first. Tap a card to preview it.",
        ],
        [
          "Stack cards of the same rank.",
          "Tap a legal card, then tap any cards marked + to add them. Tap again to remove one. Drag any selected card to the pile or press Play cards. The last card stays on top. Three 2s attack for six.",
        ],
        [
          "You can draw instead.",
          "Play just the new card if it fits, or pass. If it doesn’t fit, your turn ends. When the deck runs out, keep the top card and shuffle the rest of the pile.",
        ],
      ],
      [
        [
          "2 and 3",
          "The next player draws that many or adds to the attack with the same rank, a suited 2 or 3, or an attacking king of that suit.",
        ],
        [
          "K♥ and K♠",
          "K♥ adds five for the next player. K♠ adds five for the previous player. Counter either king with K♠, a joker played as K♠, or a 2 or 3 of the attacking suit. K♣ and K♦ cannot go on top of an attacking king, even in a set.",
        ],
        [
          "Drawing under attack?",
          "Only the first card can save you. If it can defend, select it first. You can add cards of the same rank. Against 3♥, a drawn 2♥ plus another 2 passes on seven. If you can’t defend or choose not to, draw the rest and end your turn.",
        ],
        [
          "4",
          "Play another 4 to pass the skips on, or miss one turn for each 4. Paused players avoid attacks.",
        ],
        [
          "Jack",
          "Request 5–10. Everyone, including you, must play that rank on their next turn or draw if they lack it. A jack can change the request while a jack is on top.",
        ],
        ["Ace", "Choose a suit. Play that suit or another ace."],
        [
          "Queen",
          "Goes on anything and accepts anything unless an action is pending.",
        ],
      ],
      [
        [
          "One card left?",
          "Select the cards you want to play. If that leaves one card, choose Makao! before you play. With Stop Makao on, dropping those cards gives you time to call before you confirm.",
        ],
        [
          "Optional Stop Makao",
          "With at least two people in the lobby, the host can turn this on. If someone forgets to call Makao, the next player can choose Stop Makao! before playing to make them draw five. Bots can neither call Stop nor receive the penalty.",
        ],
        [
          "Empty hand?",
          "You win immediately. Finish with a stack and the table calls “Makao and out!” for you. Most round wins takes the match. Tied leaders can share first place or play another round with everyone.",
        ],
        [
          "Optional jokers",
          "Add three per deck. Pick any rank and suit. The joker follows all the rules of the card it represents.",
        ],
        [
          "Optional safe queen",
          "Q♠ cancels the entire draw attack from a 2, 3, K♥ or K♠, even when suits differ.",
        ],
      ],
    ],
  },
  pl: {
    tabs: ["Twój ruch", "Karty funkcyjne", "Wygrana"],
    next: ["Karty funkcyjne", "Jak wygrać?", "Rozumiem"],
    pages: [
      [
        [
          "Pozbądź się kart jako pierwszy.",
          "Każdy dostaje pięć kart. Dla 2–4 osób używamy jednej talii, dla 5–6 dwóch. Stos otwiera karta od 5 do 10.",
        ],
        [
          "Dopasuj kolor lub wartość.",
          "Przeciągnij kartę na stos, by ją zagrać. As, walet i joker wymagają dodatkowego wyboru. Dotknij karty, by sprawdzić ruch.",
        ],
        [
          "Łącz karty tej samej wartości.",
          "Dotknij pasującej karty, a potem dodaj kolejne oznaczone plusem. Dotknij ponownie, by cofnąć wybór. Przeciągnij jedną z wybranych kart na stos lub wybierz „Zagraj karty”. Ostatnia karta zostaje na wierzchu. Trzy dwójki to atak za sześć kart.",
        ],
        [
          "Możesz też dobrać kartę.",
          "Jeśli pasuje, zagraj ją lub spasuj. Jeśli nie, kończysz turę. Gdy zabraknie kart, na stosie zostaje wierzchnia karta, a resztę tasujemy.",
        ],
      ],
      [
        [
          "2 i 3",
          "Kolejny gracz dobiera tyle kart albo powiększa atak. Może zagrać tę samą wartość lub 2, 3 albo atakującego króla w tym samym kolorze.",
        ],
        [
          "K♥ i K♠",
          "K♥ atakuje następną osobę za pięć kart, a K♠ poprzednią. Oba króle można przebić dwójką lub trójką w tym samym kolorze. Możesz też zagrać K♠ lub jokera jako K♠, by doliczyć pięć kart i skierować cały atak do poprzedniej osoby. Na atakującego króla nie można położyć K♣ ani K♦, nawet w jednym zagraniu.",
        ],
        [
          "Dobierasz podczas ataku?",
          "Tylko pierwsza dobrana karta może Cię uratować. Jeśli pozwala się obronić, zaznacz ją jako pierwszą. Możesz dołożyć karty tej samej wartości. Po 3♥ dobrana 2♥ i jeszcze jedna dwójka dają atak za siedem kart. Jeśli nie możesz lub nie chcesz się bronić, dobierasz resztę i kończysz turę.",
        ],
        [
          "4",
          "Przebij inną czwórką albo tracisz tyle tur, ile zagrano czwórek. W czasie pauzy ataki Cię omijają.",
        ],
        [
          "Walet",
          "Wybierz wartość od 5 do 10. W następnej turze każdy, także Ty, musi zagrać żądaną wartość lub dobrać kartę, jeśli jej nie ma. Dopóki na wierzchu jest walet, inny walet zmienia żądanie.",
        ],
        ["As", "Wybierz kolor. Pasują karty w tym kolorze oraz kolejny as."],
        [
          "Dama",
          "Dama na wszystko, wszystko na damę. Wyjątkiem jest trwający efekt karty funkcyjnej.",
        ],
      ],
      [
        [
          "Zostanie Ci jedna karta?",
          "Zaznacz karty, które chcesz zagrać. Jeśli zostanie Ci jedna karta, wybierz Makao! przed zagraniem. Gdy obowiązuje Stop Makao, po przeciągnięciu kart na stos masz czas na zgłoszenie przed zatwierdzeniem ruchu.",
        ],
        [
          "Opcjonalne Stop Makao",
          "Gospodarz może włączyć tę zasadę, gdy w pokoju są przynajmniej dwie osoby. Jeśli ktoś zapomni o makao, kolejna osoba może przed swoim zagraniem wybrać Stop Makao! Wtedy zapominalski gracz dobiera pięć kart. Boty nie zgłaszają Stop Makao i nie dostają tej kary.",
        ],
        [
          "Nie masz już kart?",
          "Wygrywasz rundę. Jeśli kończysz kilkoma kartami naraz, stół zgłasza za Ciebie „Makao i po makale!”. Mecz wygrywa osoba z największą liczbą wygranych rund. Przy remisie można podzielić się wygraną lub zagrać jeszcze jedną rundę w pełnym składzie.",
        ],
        [
          "Opcjonalne jokery",
          "Po trzy na talię. Wybierz dowolną wartość i kolor. Joker działa tak jak karta, którą zastępuje.",
        ],
        [
          "Opcjonalna bezpieczna dama",
          "Dama pik (Q♠) zatrzymuje cały atak dwójek, trójek, K♥ i K♠ niezależnie od koloru.",
        ],
      ],
    ],
  },
};
