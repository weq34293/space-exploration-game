// Sound with no files: short oscillator blips through the Web Audio API.
// Created on the first user gesture; silent when audio is unavailable.

export function createSound() {
  let audio = null;

  function ensure() {
    if (audio) return audio;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      audio = new Context();
    } catch {
      return null;
    }
    return audio;
  }

  /** A blip at `frequency` Hz for `seconds`, sliding down to `slideTo`. */
  function blip(frequency, seconds, slideTo) {
    const context = ensure();
    if (!context) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
      gain.gain.setValueAtTime(0.08, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + seconds);
    } catch {
      // Audio is decoration: a failure never stops the game.
    }
  }

  return {
    scan: () => blip(660, 0.25, 990),
    harvest: () => blip(520, 0.12, 700),
    sell: () => {
      blip(784, 0.14, 784);
      setTimeout(() => blip(1046, 0.2, 1046), 90);
    },
    storm: () => blip(196, 0.5, 147),
    anomaly: () => {
      blip(440, 0.3, 880);
      setTimeout(() => blip(880, 0.35, 1320), 120);
    },
    dock: () => blip(330, 0.3, 495),
    win: () => {
      blip(523, 0.25, 523);
      setTimeout(() => blip(659, 0.25, 659), 180);
      setTimeout(() => blip(784, 0.45, 784), 360);
    },
    lose: () => blip(220, 0.6, 110),
  };
}
