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

  /* ---------------- fruit box toggle ---------------- */
  const pill = $('.toggle__pill');
  const btns = $$('.toggle__btn');
  const art = $('.boxes__art');
  const placePill = btn => { pill.style.width = btn.offsetWidth + 'px'; pill.style.transform = `translateX(${btn.offsetLeft - 6}px)`; };
  const renderBox = key => {
    const b = BOXES[key];
    $('#boxName').textContent = b.name;
    $('#boxCount').textContent = b.items.length;
    $('#boxPrice').textContent = b.price;
    const link = $('#boxLink'); link.href = b.url; link.textContent = `Order the ${b.name.toLowerCase()}`;
    const badge = $('#boxBadge'); badge.src = b.badge; badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop');
    art.classList.toggle('is-family', key === 'family');
    $('#boxItems').innerHTML = b.items.map((t, i) =>
      `<li class="${/ or /i.test(t) || /,.* or /i.test(t) ? 'is-or' : ''}" style="animation-delay:${i * 28}ms">${t}</li>`).join('');
  };
  btns.forEach(btn => btn.addEventListener('click', () => {
    btns.forEach(b => { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-selected', b === btn); });
    placePill(btn); renderBox(btn.dataset.box);
  }));
  renderBox('couples');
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
