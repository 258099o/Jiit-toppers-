/**
 * Flashcards with Leitner-box spaced repetition: a card you know moves up a
 * box and comes back later; a card you miss goes back to box 1 for tomorrow.
 * Dates are 'YYYY-MM-DD' strings in IST. See tests/study.test.mjs.
 */
export const FLASHCARDS_KEY = 'jiit-toppers:flashcards:v1';
export const BOX_DAYS = [0, 1, 3, 7, 14, 30];
export const MAX_CARDS = 600;
export const MAX_FIELD = 400;

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Parses "question | answer" lines (or "question - answer") into new cards. */
export function parseCards(text, deck, today, makeId) {
  return String(text ?? '').split('\n').flatMap(line => {
    const match = line.match(/^(.+?)\s(?:\||-|=|:)\s(.+)$/) ?? line.match(/^(.+?)\|(.+)$/);
    if (!match) return [];
    const front = match[1].trim().slice(0, MAX_FIELD);
    const back = match[2].trim().slice(0, MAX_FIELD);
    if (!front || !back) return [];
    return [{ id: makeId(), deck: String(deck || 'General').trim().slice(0, 60) || 'General', front, back, box: 1, due: today }];
  });
}

export function dueCards(cards, today, deck) {
  return (cards ?? []).filter(card => card.due <= today && (!deck || card.deck === deck))
    .sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));
}

/** The card after one review. */
export function review(card, knewIt, today) {
  const box = knewIt ? Math.min(BOX_DAYS.length - 1, card.box + 1) : 1;
  return { ...card, box, due: addDays(today, knewIt ? BOX_DAYS[box] : 1), seen: (card.seen ?? 0) + 1 };
}

export function deckStats(cards, today) {
  const decks = new Map();
  for (const card of cards ?? []) {
    const row = decks.get(card.deck) ?? { deck: card.deck, total: 0, due: 0, mastered: 0 };
    row.total += 1;
    if (card.due <= today) row.due += 1;
    if (card.box >= 4) row.mastered += 1;
    decks.set(card.deck, row);
  }
  return [...decks.values()].sort((a, b) => b.due - a.due || a.deck.localeCompare(b.deck));
}
