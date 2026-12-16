/* Fresco Marketplace: interactions. Vanilla JS, no dependencies. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- CONFIG: update these when things change ---------------- */
  const HOLIDAY_END = new Date('2027-01-02T00:00:00+11:00'); // ribbon + holiday hours hide after this
  const ORDER_CUTOFF_HOUR = 12;           // weekday order cut-off (Sydney time)
  const DELIVERY_DAYS = [1, 4];           // Mon, Thu (0 = Sun)
  const SHOP = 'https://shop.coastbeat.com.au/collections/fresco-marketplace-coffs-central/products/';

  const BOXES = {
    couples: {
      name: 'Couples box', price: 49, badge: 'assets/brand/badge-49.svg', url: SHOP + 'couples-box-1',
      items: ['4 Bananas', '2 Pears', 'Lemon or 2 Limes', 'Telegraph or 2 Lebanese Cucumbers', '2 Oranges', '1kg Carrots',
        'Pumpkin', '2 Onions (brown, white or red)', '2kg Brushed Potatoes', '2 Small Red Apples', 'Broccoli or Zucchini',
        'Pineapple', 'Cherry Tomatoes or 2 Tomatoes', 'Avocado', 'Kale, Silverbeet or Lettuce', 'Gold Sweet Potato',
        '3 Mandarins', '¼ Drumhead Cabbage', 'Broccoli head']
    },
    family: {
      name: 'Family box', price: 69, badge: 'assets/brand/badge-69.svg', url: SHOP + 'family-box',
      items: ['6 Bananas', '3 Pears', 'Lemon or 2 Limes', 'Telegraph or 2 Lebanese Cucumbers', '3 Oranges', '1kg Carrots',
        '½ Pumpkin', '3 Onions (brown, white or red)', '2kg Brushed Potatoes', '4 Small Red Apples', 'Broccoli or 2 Zucchini',
        'Pineapple', 'Cherry Tomatoes or 3 Tomatoes', 'Avocado', 'Iceberg or Cos Lettuce', '2 Small Green Apples',
        'Green or Red Capsicum', 'Celery', '2 Small Gold Sweet Potatoes', '4 Mandarins', '¼ Drumhead Cabbage', 'Broccoli head']
    }
  };

  // North → south. Delivery area is "Bonville to Safety Beach".
  const COAST = ['Safety Beach', 'Woolgoolga', 'Sandy Beach', 'Hearnes Lake', 'Emerald Beach', 'Moonee Beach', 'Sapphire Beach',
    'Korora', 'Coffs Harbour', 'Boambee East', 'Toormina', 'Sawtell', 'Boambee', 'Bonville'];
  const ALIASES = { 'park beach': 'Coffs Harbour', 'coffs': 'Coffs Harbour', 'jetty': 'Coffs Harbour', 'coffs harbour jetty': 'Coffs Harbour',
    'north boambee valley': 'Boambee', 'west coffs': 'Coffs Harbour', 'diggers beach': 'Korora', 'woopi': 'Woolgoolga', 'moonee': 'Moonee Beach', 'emerald': 'Emerald Beach', 'sapphire': 'Sapphire Beach' };

  /* ---------------- Sydney time helper ---------------- */
  const sydneyNow = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-AU', {
      timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, weekday: 'short'
    }).formatToParts(new Date()).map(x => [x.type, x.value]));
    const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return { day: days[p.weekday], h: +p.hour % 24, m: +p.minute, s: +p.second, date: `${p.year}-${p.month}-${p.day}` };
  };

  /* ---------------- holiday ribbon + hours ---------------- */
  const holiday = $('#holiday');
  const inHoliday = new Date() < HOLIDAY_END;
  if (inHoliday && !sessionStorage.getItem('fresco-holiday-dismissed')) holiday.hidden = false;
  if (!inHoliday) $('#holidayHours')?.remove();
  $('.holiday__close')?.addEventListener('click', () => { holiday.hidden = true; sessionStorage.setItem('fresco-holiday-dismissed', '1'); });

  /* ---------------- hero word swap ---------------- */
  const words = ['local fruit & veg', 'Italian deli', 'pantry treasures', 'organic produce', 'fresh flowers', 'gelato & pasta'];
  const wordEl = $('.swap__word');
  let wi = 0;
  if (!reduceMotion) setInterval(() => {
    wordEl.classList.remove('in'); wordEl.classList.add('out');
    setTimeout(() => {
      wi = (wi + 1) % words.length;
      wordEl.textContent = words[wi];
      wordEl.classList.remove('out'); wordEl.classList.add('in');
    }, 430);
  }, 2600);

  /* ---------------- live order cut-off ---------------- */
  const cutoffEl = $('#cutoff');
  const dayName = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d];
  const renderCutoff = () => {
    const n = sydneyNow();
    const weekday = n.day >= 1 && n.day <= 5;
    const minsLeft = (ORDER_CUTOFF_HOUR * 60) - (n.h * 60 + n.m);
    if (weekday && minsLeft > 0) {
      const h = Math.floor(minsLeft / 60), m = minsLeft % 60;
      const deliv = DELIVERY_DAYS.includes(n.day) ? ' or delivery this arvo' : '';
      cutoffEl.innerHTML = `Order in the next <b>${h ? h + 'h ' : ''}${m}m</b> for pick-up today 3–6pm${deliv}!`;
    } else {
      let d = (n.day + 1) % 7; while (d === 0 || d === 6) d = (d + 1) % 7;
      const when = d === (n.day + 1) % 7 ? 'tomorrow' : dayName(d);
      cutoffEl.innerHTML = `Order now for pick-up <b>${when}</b>, 3–6pm`;
    }
  };
  renderCutoff(); setInterval(renderCutoff, 30000);

  /* ---------------- fruit box packer ----------------
     Each line in BOXES[...].items is matched to a drawn produce sprite (#p-* in index.html),
     laid out in rows inside the box, then dropped in back-to-front. The first match wins, so
     "Broccoli or Zucchini" shows broccoli. New produce: draw a #p-* symbol and add a row here.
     Columns: pattern, sprite, width (% of box), 0 = big/back row, 1 = small/front, colour. */
  const PRODUCE = [
    [/pineapple/i, 'pineapple', 19, 0], [/celery/i, 'celery', 17, 0], [/kale|silverbeet/i, 'kale', 18, 0],
    [/lettuce|iceberg|cos\b/i, 'lettuce', 16, 0], [/cabbage/i, 'cabbage', 15, 0], [/pumpkin/i, 'pumpkin', 17, 0],
    [/banana/i, 'bananas', 18, 0], [/cucumber/i, 'cucumber', 17, 0], [/carrot/i, 'carrots', 15, 0], [/broccoli/i, 'broccoli', 14, 0],
    [/sweet potato/i, 'sweetpotato', 15, 1], [/potato/i, 'potato', 11, 1], [/cherry tomato/i, 'punnet', 14, 1], [/tomato/i, 'tomato', 9.5, 1],
    [/green apple/i, 'apple', 10.5, 1, '#9BC54A'], [/apple/i, 'apple', 10.5, 1, '#D7302B'], [/capsicum/i, 'capsicum', 11, 1],
    [/avocado/i, 'avocado', 10.5, 1], [/pear/i, 'pear', 11, 1], [/mandarin/i, 'mandarin', 9.5, 1], [/orange/i, 'orange', 11, 1],
    [/lemon|lime/i, 'lemon', 10, 1], [/onion/i, 'onion', 10.5, 1]
  ];
  const ONE_PIECE = ['bananas', 'punnet', 'kale', 'lettuce', 'celery', 'cabbage', 'pumpkin', 'pineapple'];
  const STAGE = 600 / 520; // packer width / height

  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lerp = (a, b, t) => a + (b - a) * t;

  const visualsFor = (text, i) => {
    const p = PRODUCE.find(([re]) => re.test(text));
    if (!p) return [];
    const m = text.match(/^(\d+)\s*(kg)?/i);
    let n = m ? +m[1] : 1;
    if (m?.[2]) n = p[1] === 'potato' ? 3 : 2;
    if (ONE_PIECE.includes(p[1])) n = 1;
    return Array.from({ length: Math.min(n, 3) }, () => ({ i, sprite: p[1], size: p[2], tier: p[3], color: p[4] }));
  };

  const layout = (items, seed) => {
    const rnd = rng(seed);
    const shuffle = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
    const vis = items.flatMap(visualsFor).map(v => ({ ...v, size: v.size * 1.4 }));
    const ordered = [...shuffle(vis.filter(v => !v.tier)), ...shuffle(vis.filter(v => v.tier))];
    const total = ordered.reduce((s, v) => s + v.size, 0);
    const n = Math.max(3, Math.ceil(total / 130));
    const rows = Array.from({ length: n }, () => []);
    let acc = 0;
    ordered.forEach(v => { rows[Math.min(n - 1, Math.floor(acc / (total / n)))].push(v); acc += v.size; });
    const out = [];
    rows.forEach((row, r) => {
      const t = r / (n - 1);                              // 0 = back row, 1 = front row
      const y = lerp(51, 71, t), x0 = lerp(11, 5, t), x1 = lerp(89, 95, t);
      const w = row.reduce((s, v) => s + v.size, 0);
      let cum = 0;
      shuffle(row).forEach((v, k) => {
        const c = x0 + (x1 - x0) * (cum + v.size / 2) / w; cum += v.size;
        v.x = Math.min(x1 - v.size / 2, Math.max(x0 + v.size / 2, c + (rnd() - .5) * 3));
        v.y = y + (rnd() - .5) * 3;
        v.rot = (rnd() - .5) * 26;
        v.z = r * 50 + k + 1;
        out.push(v);
      });
    });
    return out;
  };

  const packer = $('#packer');
  const packItems = $('#packerItems');
  const chips = () => $$('#boxItems li');
  let packRun = 0, timers = [], packed = false;
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  const pack = (key, animate = !reduceMotion) => {
    const run = ++packRun; clearTimers(); packed = true;
    const b = BOXES[key];
    const vis = layout(b.items, key === 'family' ? 11 : 7);
    packItems.innerHTML = '';
    chips().forEach(li => li.classList.toggle('is-packed', !animate));
    const H = packer.clientHeight;
    const landed = new Set();
    vis.forEach((v, k) => {
      const el = document.createElement('div');
      el.className = 'produce'; el.dataset.i = v.i;
      el.style.cssText = `left:${v.x - v.size / 2}%;top:${v.y - v.size * STAGE}%;width:${v.size}%;z-index:${v.z};transform:rotate(${v.rot}deg);${v.color ? `color:${v.color}` : ''}`;
      el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#p-${v.sprite}"/></svg>`;
      packItems.append(el);
      if (!animate) return;
      const delay = 150 + k * 75, dur = 820, r0 = v.rot + (Math.random() - .5) * 120;
      const drop = H * v.y / 100 + 60;
      el.animate([
        { transform: `translateY(${-drop}px) rotate(${r0}deg)`, opacity: 0, easing: 'cubic-bezier(.55,0,1,.6)' },
        { opacity: 1, offset: .2 },
        { transform: `translateY(0) rotate(${v.rot}deg) scale(1.1,.86)`, offset: .66, easing: 'ease-out' },
        { transform: `translateY(${-H * .035}px) rotate(${v.rot}deg) scale(.96,1.05)`, offset: .83, easing: 'ease-in' },
        { transform: `translateY(0) rotate(${v.rot}deg)` }
      ], { duration: dur, delay, fill: 'backwards' });
      timers.push(setTimeout(() => {
        if (run !== packRun || landed.has(v.i)) return;
        landed.add(v.i); chips()[v.i]?.classList.add('is-packed');
      }, delay + dur * .66));
    });
    // List lines with no drawing still get ticked off once the box is full.
    if (animate) timers.push(setTimeout(() => run === packRun && chips().forEach(li => li.classList.add('is-packed')), 150 + vis.length * 75 + 820));
  };

  const unpack = () => new Promise(res => {
    const els = $$('.produce', packItems);
    if (reduceMotion || !els.length) return res();
    clearTimers(); ++packRun;
    els.forEach((el, k) => el.animate(
      [{ opacity: 1 }, { transform: `${el.style.transform} translateY(-60%) scale(.7)`, opacity: 0 }],
      { duration: 280, delay: (els.length - k) * 6, easing: 'ease-in', fill: 'forwards' }));
    setTimeout(res, 280 + els.length * 6);
  });

  // Hover a chip to find it in the box, or a piece of produce to find it in the list.
  const setHot = i => {
    packer.classList.toggle('has-hot', i != null);
    $$('.produce', packItems).forEach(el => el.classList.toggle('is-hot', el.dataset.i === i));
    chips().forEach((li, k) => li.classList.toggle('is-hot', String(k) === i));
  };
  packItems.addEventListener('pointerover', e => setHot(e.target.closest('.produce')?.dataset.i ?? null));
  packItems.addEventListener('pointerleave', () => setHot(null));
  $('#boxItems').addEventListener('pointerover', e => { const li = e.target.closest('li'); setHot(li ? String(chips().indexOf(li)) : null); });
  $('#boxItems').addEventListener('pointerleave', () => setHot(null));

  /* ---------------- fruit box toggle ---------------- */
  const pill = $('.toggle__pill');
  const btns = $$('.toggle__btn');
  let current = 'couples';
  const placePill = btn => { pill.style.width = btn.offsetWidth + 'px'; pill.style.transform = `translateX(${btn.offsetLeft - 6}px)`; };
  const renderBox = key => {
    const b = BOXES[key];
    $('#boxName').textContent = b.name;
    $('#boxCount').textContent = b.items.length;
    $('#boxPrice').textContent = b.price;
    const link = $('#boxLink'); link.href = b.url; link.textContent = `Order the ${b.name.toLowerCase()}`;
    const badge = $('#boxBadge'); badge.src = b.badge; badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop');
    $('#boxItems').innerHTML = b.items.map((t, i) =>
      `<li class="${/ or /i.test(t) ? 'is-or' : ''}${packed && reduceMotion ? ' is-packed' : ''}">${t}</li>`).join('');
  };
  btns.forEach(btn => btn.addEventListener('click', async () => {
    if (btn.dataset.box === current) return;
    current = btn.dataset.box;
    btns.forEach(b => { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-selected', b === btn); });
    placePill(btn);
    const key = current;
    await unpack();
    if (key !== current) return;
    renderBox(key);
    pack(key);
  }));
  $('#packerReplay').addEventListener('click', async () => { await unpack(); pack(current); });
  renderBox('couples');
  // Pack the box the first time it scrolls into view.
  new IntersectionObserver(([e], obs) => {
    if (e.isIntersecting) { obs.disconnect(); pack(current); }
  }, { threshold: .35 }).observe(packer);
  requestAnimationFrame(() => placePill(btns[0]));
  addEventListener('resize', () => placePill($('.toggle__btn.is-active')));
  document.fonts?.ready.then(() => placePill($('.toggle__btn.is-active')));

  /* ---------------- delivery zone ---------------- */
  const coast = $('#coastline');
  coast.innerHTML = COAST.map((s, i) => `<li data-s="${s.toLowerCase()}" class="${i === 0 || i === COAST.length - 1 ? 'end' : ''}">${s}${i === 0 ? '<span class="tag">north</span>' : ''}${i === COAST.length - 1 ? '<span class="tag">south</span>' : ''}</li>`).join('');
  $('#suburbs').innerHTML = COAST.map(s => `<option value="${s}">`).join('');
  const result = $('#zoneResult');
  $('#zoneForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#zoneInput').value.trim().toLowerCase();
    $$('#coastline li').forEach(li => li.classList.remove('is-hit'));
    if (!q) { result.textContent = ''; return; }
    const match = COAST.find(s => s.toLowerCase() === q) || ALIASES[q] || COAST.find(s => s.toLowerCase().startsWith(q) && q.length > 2);
    if (match) {
      $(`#coastline li[data-s="${match.toLowerCase()}"]`)?.classList.add('is-hit');
      result.className = 'zone__result yes';
      result.textContent = `Yes! We deliver to ${match} on Mondays & Thursdays.`;
    } else {
      result.className = 'zone__result no';
      result.textContent = 'Not on our run yet, but you can always pick up at Coffs Central.';
    }
  });

  /* ---------------- reveal on scroll ---------------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: .12 });
  $$('.reveal').forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    el.style.setProperty('--d', `${Math.min(sibs.indexOf(el), 6) * 0.08}s`);
    io.observe(el);
  });

  /* ---------------- page fades to espresso at Dark Arts ----------------
     Dark while the section fills the middle band of the screen. The CSS transition does the
     fade; the section's own feathered backdrop keeps its text readable either side of it. */
  const darkArts = $('#dark-arts');
  new IntersectionObserver(([e]) => document.body.classList.toggle('is-dark', e.isIntersecting),
    { rootMargin: '-35% 0px -35% 0px' }).observe(darkArts);

  /* ---------------- today's row in holiday hours ---------------- */
  const today = sydneyNow().date;
  const rowDates = { '2026-12-23': 0, '2026-12-24': 1, '2026-12-25': 2, '2026-12-26': 3, '2026-12-27': 4, '2026-12-28': 5, '2026-12-29': 6, '2026-12-30': 6, '2026-12-31': 6, '2027-01-01': 7 };
  if (today in rowDates) $$('#holidayHours tr')[rowDates[today]]?.classList.add('today');

  $('#year').textContent = new Date().getFullYear();

  if (reduceMotion || matchMedia('(hover: none)').matches) return;

  /* ---------------- tilt tiles ---------------- */
  $$('.tilt').forEach(el => {
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
    });
    el.addEventListener('mouseleave', () => { el.style.transform = ''; });
  });

  /* ---------------- magnetic buttons ---------------- */
  $$('.magnetic').forEach(el => {
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`;
    });
    el.addEventListener('mouseleave', () => { el.style.transform = ''; });
  });

  /* ---------------- hero parallax ---------------- */
  const heroArt = $('.hero__art');
  const sun = $('.hero__sun');
  addEventListener('mousemove', e => {
    if (scrollY > innerHeight) return;
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    heroArt.style.transform = `translate(${x * -18}px, ${y * -14}px)`;
    sun.style.translate = `${x * 24}px ${y * 18}px`;
  }, { passive: true });
  addEventListener('scroll', () => {
    if (scrollY < innerHeight) $('.hero__box').style.marginBottom = `${-scrollY * .12}px`;
  }, { passive: true });
})();
