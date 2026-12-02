// Cliffside Grand Prix — bootstrap: build the state, bind input, run the loop.

import { makeState, bindInput, runGame } from './game.js';

const canvas = document.getElementById('game');
const state = makeState(canvas);
// Exposed for debugging and automated play-tests; the game never reads it.
window.__game = state;
bindInput(state);
runGame(state);
