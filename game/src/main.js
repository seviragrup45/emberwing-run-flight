// Emberwing Run — entry point: canvas, game loop, state keys, ?shot= states.
import { makeInput } from './input.js';
import { render } from './render.js';
import { shotState } from './shots.js';
import { newGame, startRun, step } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let game = shot ? shotState(shot) : newGame();

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

const input = makeInput(canvas, {
  onKey(code) {
    if (code === 'Enter' && game.mode !== 'play') { startRun(game); announce(); }
    else if (code === 'KeyR' && game.mode !== 'title') { startRun(game); announce(); }
    else if (code === 'KeyP' || code === 'Escape') {
      if (game.mode === 'play') game.mode = 'pause';
      else if (game.mode === 'pause') game.mode = 'play';
    }
  },
  onClick() {
    if (game.mode === 'title' || game.mode === 'crash' || game.mode === 'finish') {
      startRun(game);
      announce();
    }
  },
});

function announce() {
  status.textContent = 'Emberwing Run started. Fly through the golden rings, then land on Runway 36.';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!shot) step(game, input.read(), dt);
  render(ctx, game, canvas.width, canvas.height);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
