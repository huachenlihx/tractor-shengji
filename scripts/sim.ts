// Plays full games with 4 bots and verifies every move is legal. Run: npm run sim
import { botChoosePlay, botStep } from '../lib/ai';
import { collectTrick, ctxOf, newGame, nextRound } from '../lib/game';
import { checkFollow, describe } from '../lib/rules';

let games = 0, rounds = 0, tricks = 0, illegal = 0;
for (let g = 0; g < 30; g++) {
  let s = newGame();
  let guard = 0;
  while (s.phase !== 'gameOver' && guard++ < 100000) {
    if (s.phase === 'roundEnd') { s = nextRound(s); rounds++; continue; }
    if (s.phase === 'play' && s.trick.length === 4) { s = collectTrick(s); tricks++; continue; }
    if (s.phase === 'play') {
      const ctx = ctxOf(s);
      const cards = botChoosePlay(s);
      const hand = s.hands[s.turn];
      if (s.trick.length === 0) { if (!describe(cards, ctx)) illegal++; }
      else if (checkFollow(hand, cards, describe(s.trick[0].cards, ctx)!, ctx)) illegal++;
    }
    s = botStep(s);
  }
  if (s.phase !== 'gameOver') throw new Error('game did not finish');
  games++;
}
console.log({ games, rounds, tricks, illegal });
if (illegal) process.exit(1);
