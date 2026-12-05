/**
 * The first-time tutorial (4.0): a hand-made 5×5 board where every lesson can
 * be worked out from what is on screen. Only the glowing cushion counts at
 * each step, so nothing can go wrong; a cat tapped by mistake costs nothing.
 *
 *   . . . . .      cats at (2,4), (4,2) and (4,4)
 *   . . . 1 1      1 opens the corner: the zeros flood open
 *   . . . 1 *      the 1 at (1,4) touches one closed cushion: a cat
 *   . 1 1 3 2      the 1 at (2,3) has its cat, so (3,4) is safe
 *   . 1 * 2 *      the 1 at (4,1) points at (4,2); the 2 at (3,4) at (4,4)
 *
 * runTutorial resolves 'done' or 'skip'. It touches nothing in the game.
 */

import { UI } from './manor-data.js';

const N = 5;
const CATS = new Set([2 * N + 4, 4 * N + 2, 4 * N + 4]);
const at = (r, c) => r * N + c;
const nb = (i) => {
  const r = Math.floor(i / N), c = i % N, out = [];
  for (let dr = -1; dr <= 1; dr += 1) for (let dc = -1; dc <= 1; dc += 1) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc);
  }
  return out;
};
const NUM = Array.from({ length: N * N }, (_, i) => nb(i).filter((j) => CATS.has(j)).length);

/**
 * The lesson, step by step. `want` is what moves it on: ok (the button),
 * mode (switching Open/Mark), open or mark (a cushion).
 */
const STEPS = [
  { text: 'tutGoal', want: 'ok' },
  { text: 'tutTap', want: 'open', cell: at(0, 0) },
  { text: 'tutNum', want: 'ok', focus: at(1, 4), ring: true },
  { text: ['tutOne', 'tutMarkBtn'], want: 'mode', mode: 'mark', focus: at(1, 4), glow: at(2, 4) },
  { text: 'tutMarkCell', want: 'mark', cell: at(2, 4), focus: at(1, 4) },
  { text: ['tutSafe', 'tutOpenBtn'], want: 'mode', mode: 'open', focus: at(2, 3), glow: at(3, 4) },
  { text: 'tutOpenCell', want: 'open', cell: at(3, 4), focus: at(2, 3) },
  { text: 'tutYour', want: 'mark', cell: at(4, 2), focus: at(4, 1), free: true },
  { text: 'tutTwo', want: 'mark', cell: at(4, 4), focus: at(3, 4), free: true },
  { text: 'tutLast', want: 'open', cell: at(4, 3), free: true },
];

export function runTutorial({ host, mount, fabric = 'gingham', replay = false }) {
  return new Promise((resolve) => {
    const open = new Array(N * N).fill(false), paw = new Array(N * N).fill(false);
    let step = 0, mode = 'open', done = false;
    const IMG = {
      paw: `<img class="ms-paw" src="${host.asset('img/paw.png')}" alt="" draggable="false">`,
      heart: `<img class="ms-heart" src="${host.asset('img/heart.png')}" alt="" draggable="false">`,
      sleep: `<img class="ms-sleepcat" src="${host.asset('img/board-cat-sleep.png')}" alt="" draggable="false">`,
      woke: `<img class="ms-woke" src="${host.asset('img/board-cat-woken.png')}" alt="" draggable="false">`,
      star: `<img src="${host.asset('img/star-seal.png')}" alt="" draggable="false">`,
    };
    const el = document.createElement('div');
    el.className = 'ms-ovl ms-root ms-tutwrap';
    el.dataset.fabric = fabric;
    el.innerHTML = `
      <div class="ms-mtop ms-tuttop">
        <div class="ms-mtitle"><b>${UI.tutTitle}</b></div>
        <button class="ms-st-skip ms-tutskip" data-skip>${UI.tutSkip}</button>
      </div>
      <div class="ms-tuthud">
        <span class="ms-hearts">${[0, 1, 2].map(() => `<i class="on">${IMG.heart}</i>`).join('')}</span>
        <span class="ms-left" data-left></span>
      </div>
      <div class="ms-tutsay"><span class="ms-tutcat">${host.art.cat('peek', 62, 'ms-peekcat')}</span><p data-say></p></div>
      <div class="ms-tutstage">
        <div class="ms-board ms-tutboard" data-board>${Array.from({ length: N * N }, (_, i) => `<button class="ms-cell" data-i="${i}"></button>`).join('')}</div>
      </div>
      <div class="ms-modes ms-tutmodes">
        <button data-mode="open"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 11V5a1.8 1.8 0 0 1 3.6 0v5l4.6.9a2.2 2.2 0 0 1 1.7 2.5l-.8 4.6A3.5 3.5 0 0 1 14.6 21H11a3.5 3.5 0 0 1-2.8-1.4L5 15.4a1.6 1.6 0 0 1 2.4-2.1L9 15" fill="#fff7ea" stroke="#3e2210" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg><span>${UI.open}</span></button>
        <button data-mode="mark">${IMG.paw}<span>${UI.mark}</span></button>
      </div>
      <div class="ms-tutfoot"><button class="ms-mbtn wide primary" data-ok>${UI.gotIt}</button></div>`;
    mount.appendChild(el);
    const board = el.querySelector('[data-board]');
    const cells = [...board.children];
    const say = el.querySelector('[data-say]');
    const okBtn = el.querySelector('[data-ok]');

    let ro = null;
    const size = () => {
      const w = el.clientWidth - 64, h = el.querySelector('.ms-tutstage').clientHeight - 26;
      const s = Math.max(30, Math.min(64, Math.floor(Math.min(w, h) / N)));
      board.style.setProperty('--cell', `${s}px`);
      board.style.gridTemplateColumns = `repeat(${N}, ${s}px)`;
    };

    function draw() {
      const st = STEPS[step] || {};
      cells.forEach((c, i) => {
        let cls = 'ms-cell', html = '';
        if (open[i]) { cls += ' open'; if (NUM[i]) { cls += ` n${NUM[i]}`; html = String(NUM[i]); } }
        else { cls += ' cover'; if (paw[i]) { cls += ' flag'; html = IMG.paw; } }
        if (!done && (st.cell === i || st.glow === i)) cls += ' ms-tglow';
        if (!done && st.focus === i) cls += ' ms-tfocus';
        if (!done && st.ring && nb(st.focus).includes(i)) cls += ' ms-tring';
        if (c.className !== cls) c.className = cls;
        if (c.innerHTML !== html) c.innerHTML = html;
      });
      const left = CATS.size - paw.filter(Boolean).length;
      el.querySelector('[data-left]').innerHTML = `${IMG.sleep}<b>${left}</b><small>${UI.left}</small>`;
      el.querySelectorAll('[data-mode]').forEach((b) => {
        b.classList.toggle('on', b.dataset.mode === mode);
        b.classList.toggle('ms-tglow', !done && st.want === 'mode' && st.mode === b.dataset.mode);
      });
      okBtn.parentElement.hidden = done || st.want !== 'ok';
    }

    function tell(keys, alert = false) {
      const list = Array.isArray(keys) ? keys : [keys];
      say.innerHTML = list.map((k) => `<span>${UI[k] || k}</span>`).join(' ');
      say.classList.toggle('alert', alert);
      say.classList.remove('in'); void say.offsetWidth; say.classList.add('in');
      requestAnimationFrame(size);           // a longer line leaves less room for the board
    }

    function go(n) {
      step = n;
      if (step >= STEPS.length) { finish(); return; }
      host.track('tutorial_step', { step: step + 1, replay: replay ? 1 : 0 });
      tell(STEPS[step].text);
      draw();
    }

    function flood(i) {
      const stack = [i];
      while (stack.length) {
        const k = stack.pop();
        if (open[k] || CATS.has(k)) continue;
        open[k] = true;
        if (!NUM[k]) stack.push(...nb(k).filter((j) => !open[j]));
      }
    }

    function shake(i) {
      cells[i].classList.remove('shake'); void cells[i].offsetWidth; cells[i].classList.add('shake');
    }

    function tap(i) {
      if (done || open[i]) return;
      const st = STEPS[step];
      if (st.want !== 'open' && st.want !== 'mark') {
        // Waiting for a button: point at it again.
        shake(i); host.sound('tap');
        const t = el.querySelector('.ms-tglow:not(.ms-cell)') || okBtn;
        t.classList.remove('nudge'); void t.offsetWidth; t.classList.add('nudge');
        return;
      }
      if (i !== st.cell) {
        if (mode === 'open' && CATS.has(i) && !paw[i]) {
          // A cat: it peeks out and settles back. Nothing is lost here.
          host.sound('mrrp'); host.haptic?.([0, 30]);
          cells[i].innerHTML = IMG.woke; cells[i].classList.add('woke');
          setTimeout(() => draw(), 900);
          tell('tutOops', true);
        } else { host.sound('error'); tell('tutWrong', true); }
        shake(i);
        return;
      }
      if (st.want === 'mark' && mode !== 'mark') { host.sound('tap'); tell('tutMarkBtn', true); el.querySelector('[data-mode="mark"]').classList.add('ms-tglow'); return; }
      if (st.want === 'open' && mode !== 'open') { host.sound('tap'); tell('tutOpenBtn', true); el.querySelector('[data-mode="open"]').classList.add('ms-tglow'); return; }
      if (st.want === 'mark') { paw[i] = true; host.sound('drop'); host.haptic?.(8); }
      else { flood(i); host.sound(i === at(0, 0) ? 'purr' : 'note2'); host.haptic?.(10); }
      go(step + 1);
    }

    function finish() {
      done = true;
      draw();
      host.sound('fanfare');
      host.track('tutorial_done', { skipped: 0, replay: replay ? 1 : 0 });
      const card = document.createElement('div');
      card.className = 'ms-tutdone';
      card.innerHTML = `
        <div class="ms-paper ms-tutdonebox">
          <h3>${UI.tutDone}</h3>
          <p class="ms-tutrow">${IMG.sleep}<span>${UI.tutLeft}</span></p>
          <p class="ms-tutrow">${IMG.heart}<span>${UI.tutHearts}</span></p>
          <p class="ms-tutrow">${IMG.star}<span>${UI.tutStars}</span></p>
          <button class="ms-mbtn wide primary" data-play>${replay ? UI.gotIt : UI.tutPlay}</button>
        </div>`;
      el.appendChild(card);
      requestAnimationFrame(() => card.classList.add('in'));
      card.querySelector('[data-play]').addEventListener('click', () => { host.sound('tap'); end('done'); });
    }

    function end(how) {
      el.remove();
      ro?.disconnect();
      window.removeEventListener('resize', size);
      resolve(how);
    }

    board.addEventListener('click', (e) => {
      const c = e.target.closest('.ms-cell');
      if (c) tap(Number(c.dataset.i));
    });
    el.querySelector('.ms-tutmodes').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b || done) return;
      mode = b.dataset.mode;
      host.sound('tap');
      const st = STEPS[step];
      if (st.want === 'mode' && st.mode === mode) { go(step + 1); return; }
      draw();
    });
    okBtn.addEventListener('click', () => { host.sound('tap'); if (STEPS[step]?.want === 'ok') go(step + 1); });
    el.querySelector('[data-skip]').addEventListener('click', () => {
      host.sound('tap');
      host.track('tutorial_done', { skipped: 1, step: step + 1, replay: replay ? 1 : 0 });
      end('skip');
    });
    window.addEventListener('resize', size);
    ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null;
    ro?.observe(el.querySelector('.ms-tutstage'));
    requestAnimationFrame(size);
    size();
    go(0);
  });
}
