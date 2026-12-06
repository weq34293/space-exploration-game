// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), the effects step
// beside it, and the renderer paints what is there. The game moves between five
// screens: title (an attract patrol over the live sector), play, paused, game
// over and sector charted.
//
// ?seed=N fixes the sector. ?shot=title|survey|discovery|charted (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_ANOMALY, EVENT_DOCK, EVENT_HARVEST, EVENT_HIT, EVENT_LOSE,
  EVENT_SCAN, EVENT_SELL, EVENT_STORM, EVENT_WIN,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, renderer.stepFx);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let navTarget = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each discovery.
  function announce(message) {
    status.textContent = message;
  }

  function lastLogText() {
    const entry = world.state.log[world.state.log.length - 1];
    return entry ? entry.text : '';
  }

  function startGame() {
    world.reset();
    navTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart all eight worlds, then dock at Vela Gate.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won ? `Sector charted. Score ${Math.floor(world.state.score)}.` : `Mission failed. ${world.state.loseReason}. Score ${Math.floor(world.state.score)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicked = input.takeNavTarget();
    if (clicked) navTarget = clicked;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, world.attractControl(), null, true);
      renderer.stepFx(STEP, world.state);
      return;
    }
    const control = {
      turn: input.turn(),
      thrust: input.thrust(),
      reverse: input.reverse(),
      boost: input.boost(),
      scan: input.scanHeld(),
      harvest: input.harvestHeld(),
    };
    const events = world.step(STEP, control, navTarget, false);
    renderer.stepFx(STEP, world.state);
    if (events & EVENT_SCAN) {
      sound.scan();
      announce(lastLogText());
    }
    if (events & EVENT_ANOMALY) {
      sound.anomaly();
      announce(lastLogText());
    }
    if (events & EVENT_HARVEST) sound.harvest();
    if (events & EVENT_SELL) sound.sell();
    if (events & EVENT_DOCK) sound.dock();
    if (events & EVENT_STORM) {
      sound.storm();
      announce(lastLogText());
    }
    if (events & EVENT_HIT) announce('Hull scrape.');
    if (events & EVENT_WIN) {
      sound.win();
      endGame(true);
    } else if (events & EVENT_LOSE) {
      sound.lose();
      endGame(false);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, navTarget);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
