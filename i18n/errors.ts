import type { Language } from "./messages";

// Keep the API compatible with clients that opened a room before an update.
// All errors intended for the player must have a Polish translation here.
const polish = {
  "A table needs 2 to 6 players.": "Przy stole może grać od 2 do 6 osób.",
  "This round is over.": "Ta runda już się skończyła.",
  "Wait for your turn.": "Poczekaj na swoją kolej.",
  "That action belongs to a different game.": "Ta akcja dotyczy innej gry.",
  "Play one card or a set of three or four.":
    "Zagraj jedną kartę, trójkę lub czwórkę kart tej samej wartości.",
  "Choose distinct cards from your hand.": "Wybierz różne karty z ręki.",
  "Play the card you drew or pass.": "Zagraj dobraną kartę albo spasuj.",
  "Choose a face for each joker only.":
    "Wybierz kartę zastępowaną przez każdego jokera. Pozostałe karty nie mogą się zmieniać.",
  "Those cards do not match the current play.":
    "Te karty nie pasują do bieżącego zagrania.",
  "Choose a suit only when playing an ace.":
    "Wybierz kolor tylko przy zagrywaniu asa.",
  "Request a rank from 5 to 10 only when playing a jack.":
    "Wybierz żądaną wartość od 5 do 10 tylko przy zagrywaniu waleta.",
  "Call Makao when you have one card left.":
    "Zgłoś makao, gdy zostaje Ci jedna karta.",
  "There is no missed Makao call.": "Nikt nie zapomniał zgłosić makao.",
  "Stop Makao needs at least two human players.":
    "Do gry ze Stop Makao potrzeba co najmniej dwóch osób.",
  "Play a card or draw first.": "Najpierw zagraj albo dobierz kartę.",
  "You cannot draw now.": "Teraz nie możesz dobrać karty.",
  "The draw pile is locked.": "Talia jest zablokowana.",
  "You already drew two cards this turn.":
    "W tej turze masz już dwie dobrane karty.",
  "Play one card on either stack.": "Zagraj jedną kartę na dowolny stos.",
  "Play one card on each stack.": "Zagraj po jednej karcie na każdy stos.",
  "Choose different cards from your hand.": "Wybierz dwie różne karty z ręki.",
  "Table not found. Check the code or ask for a new invite.":
    "Nie znaleziono pokoju. Sprawdź kod lub poproś o nowe zaproszenie.",
  "The table is busy. Please try again.":
    "Stół jest chwilowo zajęty. Spróbuj ponownie.",
  "All six seats are taken.": "Wszystkie sześć miejsc jest zajętych.",
  "Finish this round before dealing another.":
    "Zakończ tę rundę przed kolejnym rozdaniem.",
  "Wait for the host to deal.": "Poczekaj, aż gospodarz rozda karty.",
  "Only the host can do that.": "Tylko gospodarz może to zrobić.",
  "All scheduled rounds are complete.":
    "Wszystkie zaplanowane rundy już się skończyły.",
  "The match is not tied for first.": "Nie ma remisu na pierwszym miejscu.",
  "Finish this match first.": "Najpierw zakończ ten mecz.",
  "This is a solo game.": "To gra solo.",
  "The round is already underway.": "Runda już trwa.",
  "Choose another seat.": "Wybierz inne miejsce.",
  "This table is for solo play.": "Ten stół służy do gry solo.",
  "This table is already playing. Ask the host to return to the lobby after the round.":
    "Gra już trwa. Poproś gospodarza, aby po rundzie wrócił do pokoju.",
  "That name is taken. Try another one.":
    "Ten nick jest już zajęty. Wybierz inny.",
  "You no longer have a seat at this table.":
    "Nie masz już miejsca przy tym stole.",
  "The table has changed. Check the latest cards and try again.":
    "Sytuacja na stole się zmieniła. Sprawdź karty i spróbuj ponownie.",
  "Invalid table request.": "Nie udało się wykonać tej akcji.",
  "Table request too large.": "Przesłano za dużo danych.",
  "Enter a name of 1–16 characters, starting with a letter or number.":
    "Wpisz nick o długości od 1 do 16 znaków. Zacznij od litery lub cyfry.",
  "Enter the six characters on your invite.":
    "Wpisz sześć znaków z zaproszenia.",
  "Invalid table request. Check your choices.":
    "Sprawdź wybrane opcje i spróbuj ponownie.",
  "The table is temporarily unavailable. Please try again.":
    "Stół jest chwilowo niedostępny. Spróbuj ponownie.",
  "Connection lost. Check your connection and try again.":
    "Utracono połączenie. Sprawdź dostęp do internetu i spróbuj ponownie.",
  "That invite looks incomplete. Ask the host for a new link.":
    "Zaproszenie jest niepełne. Poproś gospodarza o nowy link.",
  "Open your solo game in the tab where you started it.":
    "Otwórz grę solo w tej samej karcie przeglądarki co wcześniej.",
  "Please reopen the table.": "Otwórz stół ponownie.",
  "Enter a name to take a seat.": "Wpisz swój nick, aby zająć miejsce.",
  "Enter all six characters of the room code.":
    "Wpisz wszystkie sześć znaków kodu pokoju.",
};
export type ErrorMessage = keyof typeof polish;
export function localizeError(language: Language, message: string) {
  if (language === "en" || !message) return message;
  return Object.hasOwn(polish, message)
    ? polish[message as ErrorMessage]
    : "Coś poszło nie tak. Spróbuj ponownie.";
}
