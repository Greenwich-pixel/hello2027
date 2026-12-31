import { mountSelection } from './select.js';
import { createGame } from './game.js';

const game = createGame();
const start = document.querySelector('#start');
const select = document.querySelector('#select');

function openSelection() {
  const run = game.startLocal();
  start.disabled = true;
  document.querySelector('#home').hidden = true;
  select.dataset.runId = run.runId;
  select.dataset.phase = run.phase;
  mountSelection(select, run);
  select.hidden = false;
  select.querySelector('h2').focus();
}

start.addEventListener('click', openSelection, { once: true });
start.disabled = false;
