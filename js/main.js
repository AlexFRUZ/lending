/* Покладіть слухавку: інтерактив сторінки */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DATA = JSON.parse($('#data').textContent);

  /* 1. Телефон на першому екрані: 16 кадрів від піднятої до покладеної слухавки */
  const cv = $('#phone'), cx = cv.getContext('2d'), N = 16, fr = [];
  let pos = 0;
  const draw = () => {
    const im = fr[Math.round(pos)];
    if (im && im.complete && im.naturalWidth) { cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height); }
  };
  for (let i = 0; i < N; i++) { fr[i] = new Image(); fr[i].onload = draw; fr[i].src = `images/phone/${String(i).padStart(2, '0')}.webp`; }
  const hang = $('#hang');
  let down = false;
  hang.addEventListener('click', () => {
    down = !down;
    hang.textContent = down ? 'Підняти слухавку' : DATA.btn;
    $('#after').textContent = down ? DATA.done : '';
    const to = down ? N - 1 : 0;
    if (calm) { pos = to; return draw(); }
    const from = pos, t0 = performance.now();
    const step = t => {
      const k = Math.max(0, Math.min(1, (t - t0) / 650));
      pos = from + (to - from) * (down ? k * k : 1 - (1 - k) * (1 - k)); draw();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  /* 2. Номер банку: вибір у довіднику та у фінальному блоці синхронізовано */
  const sel = $('#bank');
  function pick(i) {
    const [name, num] = DATA.banks[i];
    $$('.banks button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    $('#bank-out').innerHTML = `<p class="mb-1">${name}</p><a class="num" href="tel:${num.replace(/\s/g, '')}">${num}</a><p class="mt-3 mb-0">Звірте з номером на звороті картки. Зберегти його в контакти можна <a href="#next">наприкінці сторінки</a>.</p>`;
    sel.value = i;
  }
  $$('.banks button').forEach((b, i) => b.addEventListener('click', () => pick(i)));
  sel.addEventListener('change', () => { if (sel.value !== '') { pick(+sel.value); $('#save-msg').textContent = ''; } });
  $('#save').addEventListener('click', () => {
    const msg = $('#save-msg');
    if (sel.value === '') { msg.textContent = 'Спочатку оберіть свій банк.'; sel.focus(); return; }
    const [name, num] = DATA.banks[+sel.value];
    const v = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${name}: гаряча лінія`, `N:${name}: гаряча лінія;;;;`, `ORG:${name}`, `TEL;TYPE=VOICE:${num.replace(/\s/g, '')}`, 'NOTE:Звірте з номером на звороті картки', 'END:VCARD', ''].join('\r\n');
    save(new Blob([v], { type: 'text/vcard;charset=utf-8' }), 'bank.vcf');
    msg.textContent = `Файл контакту «${name}» завантажено. Відкрийте його, щоб додати номер у телефон.`;
  });
  function save(blob, file) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* 3. Мінітест */
  const quiz = $('#quiz');
  let q = 0, score = 0;
  function ask() {
    if (q === DATA.quiz.length) {
      const t = score === q ? 'Вас складно обдурити. Навчіть цього ще одну людину.' : score >= 3 ? 'Добре. Перечитайте пояснення до помилок і спробуйте ще раз.' : 'Краще помилитися тут, ніж у справжній розмові. Спробуйте ще раз.';
      quiz.innerHTML = `<p class="say" tabindex="-1">Правильно ${score} з ${q}. ${t}</p><button class="btn btn-ink" type="button">Пройти ще раз</button>`;
      $('button', quiz).onclick = () => { q = score = 0; ask(); focusSay(quiz); };
      return;
    }
    quiz.innerHTML = `<p class="prog">Ситуація ${q + 1} з ${DATA.quiz.length}</p><p class="say" tabindex="-1">${DATA.quiz[q][0]}</p><div class="choices"><button class="btn btn-ink" type="button">Можна продовжувати</button><button class="btn btn-stop" type="button">Кладу слухавку</button></div>`;
    $$('button', quiz).forEach((b, i) => { b.onclick = () => {
      const right = (i === 0) === !!DATA.quiz[q][1]; if (right) score++;
      $('.choices', quiz).outerHTML = `<p role="status"><b>${right ? 'Правильно.' : 'Ні.'}</b> ${DATA.quiz[q][2]}</p><button class="btn btn-ink" type="button">${q + 1 < DATA.quiz.length ? 'Наступна ситуація' : 'Показати результат'}</button>`;
      const n = $('button', quiz); n.onclick = () => { q++; ask(); focusSay(quiz); }; n.focus({ preventScroll: true });
    }; });
  }
  const focusSay = r => $('.say', r)?.focus({ preventScroll: true });
  ask();

  /* 4. Сценарій розмови */
  const TREE = {
    start: ['«Добрий день, служба безпеки банку. З вашої картки просто зараз намагаються зняти гроші».', [['Слухати далі', 'code', 0], ['Покласти слухавку', 'win', 1]]],
    code: ['«Щоб зупинити переказ, назвіть код, який щойно надійшов в SMS. У вас дві хвилини».', [['Назвати код', 'told', 0], ['Сказати, що передзвоню сам(а)', 'push', 0], ['Покласти слухавку', 'win', 1]]],
    push: ['«Якщо покладете слухавку, гроші зникнуть, і банк їх не поверне!»', [['Злякатися й назвати код', 'told', 0], ['Покласти слухавку', 'win', 1]]],
    told: ['Голос дякує й просить не заходити в застосунок пів години. Шахраї вже мають код.', [['Чекати, як просили', 'lose', 0], ['Подзвонити в банк і заблокувати картку', 'saved', 1]]],
    win: ['Ви поклали слухавку й самі набрали банк. Оператор підтвердив: ніхто нічого не знімав. Втрати: 0 грн.', null],
    saved: ['Банк заблокував картку. Частину грошей могли встигнути списати, але наступні операції зупинено. Тепер подайте звернення до кіберполіції.', null],
    lose: ['Пів години тиші потрібні були шахраям, щоб перевести гроші. Блокуйте картку негайно, навіть якщо минув час: це зупинить нові списання.', null]
  };
  const call = $('#call');
  function go(k, focus) {
    const [text, opts] = TREE[k];
    call.innerHTML = `<p class="say" tabindex="-1">${text}</p><div class="choices"></div>`;
    (opts || [['Почати спочатку', 'start', 0]]).forEach(([t, to, stop]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (stop ? 'btn-stop' : 'btn-ink'); b.textContent = t;
      b.onclick = () => go(to, true); $('.choices', call).append(b);
    });
    if (focus) focusSay(call);
  }
  go('start');

  /* 5. Поділитися карткою: системне меню, а де його немає, завантаження картинки */
  $('#share').addEventListener('click', async () => {
    const msg = $('#share-msg'), blob = await fetch('images/kartka.png').then(r => r.blob()).catch(() => null);
    const file = blob && new File([blob], 'pokladit-slukhavku.png', { type: 'image/png' });
    const url = location.href.split('#')[0];
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: 'Дзвонять із банку? Покладіть слухавку. ' + url }); } catch { /* людина закрила меню */ }
      return;
    }
    if (blob) save(blob, 'pokladit-slukhavku.png'); else { location.href = 'images/kartka.png'; return; }
    msg.textContent = 'Картку завантажено. Прикріпіть її до повідомлення в чаті.';
  });
})();
