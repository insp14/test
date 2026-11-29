/* ============================================================
   JUST REMEMBER — ДЕНЬ 2 «ИМЯ» (v8)
   Подключается <script src="day2.js"> после day1.js.
   Рендерится в #puzzle-screen через реестр window.JR_DAYS.
   ------------------------------------------------------------
   v8 — изменения:
     1) после давящего вопроса «Что здесь на самом деле происходит?
        Что вы скрываете?» кнопка «Завершить допрос» теперь реально
        видна: причина была в том, что список вопросов скрывался
        (qWrap.style.display='none') и этот контейнер не
        возвращался к видимому состоянию в ветке конца разговора;
     2) особый вечерний текст, если врач отпущен без единого
        вопроса (NIGHT_TEXT_NO_ASK); в остальных случаях —
        обычный текст вечера. Выбор запоминается в сейве
        автоматически (массив asked), перезапуск страницы
        показывает правильный вариант;
     3) фикс опечатки I++ -> i++ в печати утра.
   v7 — приветствие врача ровно один раз (greetShown), фото без
        плашки, слоты вечера/сна/утра заполнены, слот пробуждения
        вырезан.
   v6 — конец разговора выводит ровно одну реплику (EXIT_LINE /
        LEAVE_LINE), конечная реплика запоминается.
   v5 — топбар как в основной игре, кнопка досье ВСЕГДА в шапке,
        кнопки в стиле .btn-control / #menu-btn, заголовок 36px.
   Контракт сохранён: вопрос «Сколько я здесь нахожусь?» вырезан;
   «Перечитать досье» вырезано; досье без начислений.
   Максимум дня 2: 2 очка. FULL_MAX = 11 (сумма дней 1–3).
   ============================================================ */

(function () {
  'use strict';

  var STORAGE_KEY = 'jr_puzzle_state';
  var TYPE_INTERVAL = 30; // мс между символами

  /* ---------- Тексты ---------- */
  var MORNING_TEXTS = [
    'Утро следующего дня, да и в целом как и весь день, проходило довольно обычно: гигиенические процедуры, завтрак и ожидание обхода врача.',
    'Вы много размышляли по поводу вчерашнего дня и по поводу того, сколько странных событий произошло. Тайная передача досье от Энн, нереальные, по вашему мнению, даты поступления в больницу, отсутствующие страницы – все это вводило Вас в заблуждение. И недолго думая, Вы решаетесь на то, чтобы по приходу врача устроить ему небольшой допрос.'
  ];

  var DOCTOR_GREETING = 'Спустя десять минут он входит в палату. Вы здороваетесь, врач спрашивает про Ваше самочувствие и про то, как прошел очередной сон. Однако, то, что Вы слышали во сне не стали ему говорить. Спросив у врача, может ли он ответить на несколько вопросов – тот согласился.';
  var DOCTOR_STAGE_LINES = [
    'Сверяется с медицинской картой, вносит показания в лист наблюдений',
    '- Есть ли еще вопросы?'
  ];

  var QUESTIONS = [
    {
      id: 'q_feel',
      text: '- Как я себя чувствую? Вы говорили о быстром восстановлении.',
      reply: [
        '- По данным ежедневных обследований, можно лишь сделать вывод о стабильности вашего самочувствия, все показатели нормализовались, никаких опасных симптомов не наблюдается, Вы полностью здоровы, но еще необходимо пара дней для оставшихся обследований. Да, как я и говорил, Ваше восстановление действительно проходит быстрее, чем у остальных. Не скажу, что это первый подобный случай, но это происходит довольно редко.'
      ],
      fact: null, pts: 0
    },
    {
      id: 'q_room',
      text: '- Эта палата… она давно пустовала до меня?',
      reply: [
        '- Как Вам уже известно, масштабы нашей больницы довольно обширные. Под огромное количество пациентов необходимо выделять соответствующее количество больничных палат. За последние несколько лет, как возможно Вам уже рассказывал мистер Бакхэм, случилось много событий, в том числе и кризис здравоохранительного бизнеса. В связи с этим закупка оборудования под обустройство каждой палаты стала менее рентабельной и часть палат была закрыта.'
      ],
      fact: 'room', pts: 1
    },
    {
      id: 'q_history',
      text: '- Мне вернут мою историю болезни? Я хочу знать, что со мной делали.',
      reply: [
        '- В Вашем досье, которое Вы получили вчера, есть данные по всем Вашим обследованиям с момента поступления. Да, там есть далеко не вся информация. В связи с вашей ситуацией, некоторые более важные документы до сих пор находятся на изучении у ведущих врачей. По поводу того, когда их вернут – данной информацией, к сожалению, я не владею.'
      ],
      fact: 'history', pts: 1
    },
    {
      id: 'q_epikriz',
      gate: 'epikriz_missing',
      text: '- В досье нет выписного эпикриза. Почему?',
      reply: [
        '- Уважаемый, выписной эпикриз составляется на момент выписки пациента, обычно либо за день-два до выписки, либо, непосредственно, в сам день выписки, в зависимости о срочности. Ничего такого в этом нет, по срокам, его уже должны начать составлять.'
      ],
      fact: null, pts: 0
    },
    {
      id: 'q_dates',
      gate: 'dates_matched',
      text: '- Дата поступления в досье — пятнадцать лет назад. Это ошибка?',
      reply: [
        '- Нет, то, что Вы считаете ошибкой, сэр, является тем самым уникальным случаем, который произошел с Вами. Говорить, что именно с Вами произошло мне нельзя, так как основные документы, где прописана Ваша история болезни находится еще на экспертизе. Как попадет ко мне, я Вам сообщу, либо ознакомитесь сами.'
      ],
      fact: null, pts: 0
    },
    {
      id: 'q_press',
      stop: true,
      text: '- Что здесь на самом деле происходит? Что вы скрываете?',
      reply: [
        'У меня таких полномочий, чтобы рассказывать Вам о внутренних делах больницы. Все нужные записи я сделал, не забудьте сделать принять таблетки перед сном. Хорошего дня, послезавтра у Вас день выписки, не забудьте об этом.'
      ],
      fact: null, pts: 0
    }
  ];

  var LEAVE_LINE = '- У меня таких полномочий, чтобы рассказывать Вам о внутренних делах больницы. Все нужные записи я сделал, не забудьте сделать принять таблетки перед сном. Хорошего дня, послезавтра у Вас день выписки, не забудьте об этом.';
  var EXIT_LINE = 'Немного подумав, Вы поняли, что вопросов у Вас нет и отпускаете врача. Перед уходом он делает еще несколько записей и напоминает про вечернее принятие таблеток.';

  var FILE_LINES = [
    ['Имя', 'Сайлас Хаклоу'],
    ['Дата рождения', '03.09.1989'],
    ['Документы', 'направление бригады скорой помощи; регистрационная карта пациента; согласие на госпитализацию (подписи не читаются)'],
    ['Обследование', 'КТ черепа — 19.11.2011; ЭЭГ — 19.11.2011, 23.11.2011; ежедневный общий осмотр с 18.11.2011'],
    ['Дата поступления', '18.11.2011']
  ];

  var PHOTO_NOTE_EXAMINED = 'Личность на фотографии… Вроде бы Вы, а вроде бы и нет. Человек, изображенный на ней, действительно похож на Вас, но лишь общими чертами. Из отличительных особенностей — длинная прическа, борода и серьга в ухе, которых нет у Вас, но была у человека на фото. Внимание также упало на шрамы, которые Вы обнаружили у себя на лице после пробуждения, но не видите на фотографии.';
  var PHOTO_SLOT = 'Фотография, приложенная к личному делу, вызывает странное чувство: Вы словно смотрели на нее вчера, но не разглядывали. Детали ускользают — прическа, борода, что-то еще в чертах человека на снимке. Что-то не так, но что именно — Вы не можете понять. Возможно, стоит вернуться к этому снимку позже, когда голова станет яснее.';

  var MED_LINES = [
    ['Обследование №1', 'КТ черепа, 19.11.2011: органических повреждений не выявлено.'],
    ['Обследование №2', 'ЭЭГ, 19.11.2011 и 23.11.2011: выраженных отклонений не зафиксировано.'],
    ['История болезни', 'поступление 18.11.2011 по направлению скорой помощи; диагноз: «длительное расстройство сознания неясной этиологии»; терапия: противосудорожные, седативные; динамика стабильная.']
  ];
  var EPIKRIZ_EMPTY_NOTE = 'Страница пуста. Не «испорчена» — именно пуста, будто туда никогда ничего не вписывали.';
  var MED_SLOT = 'Записи в медицинских документах выглядят упорядоченно: обследования следуют одно за другим, показатели стабильны. И все же в голове не дает покоя смутное ощущение, что где-то здесь есть нестыковка — что-то в датах или сроках, что не сходится.';

  /* Вечер: обычный текст и особый — если врач отпущен без единого вопроса */
  var NIGHT_TEXT = 'После сегодняшнего допроса, ситуация более менее прояснилась, но понять на сто процентов, что тут происходит не представляется возможным. Оставшаяся часть дня прошла также спокойно, без происшествий. Перед сном Вы приняли прописанную врачом дозу таблеток и быстро уснули.';
  var NIGHT_TEXT_NO_ASK = 'Что-то внутри Вас решило не устраивать допрос: желание узнать все самостоятельно? желание не беспокоить врача или что-то другое, ответить сейчас было тяжело. Однако, оставшаяся часть дня прошла также спокойно, без происшествий. Перед сном Вы приняли прописанную врачом дозу таблеток и быстро уснули.';
  var DREAM_TEXTS = [
    'Благодаря таблеткам, спали Вы крепко, а во сне... кто-то снова называл уже три буквы - "А", "Л", "И". В холодном поту, Вы просыпаетесь и не понимаете, что это было - действие таблеток или побочный эффект после длительного сна?'
  ];
  var DREAM_LETTERS = ['А', 'Л', 'И'];
  var MORNING3_TEXT = 'Начало третьего дня, остается все меньше времени до выписки - последний шанс, чтобы понять, кто же все-таки такой и что с вами произошло?';

  /* ---------- Факты дня 2 ---------- */
  var FACTS = {
    room:    { text: 'Врач оговорился: палата была закрыта много лет.', pts: 1, flag: 'room_spoken' },
    history: { text: 'История болезни «начата не сейчас» — заведена при поступлении, как говорит врач.', pts: 1, flag: 'history_spoken' }
  };

  var DAY2_MAX = 2;
  var SLOTS_TOTAL = 8;
  var FULL_MAX = 11; // суммарная полнота дней 1–3 (4 + 2 + 5)

  /* ---------- Хранилище прогресса ---------- */
  function readState() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch (e) { s = {}; }
    if (typeof s !== 'object' || s === null) s = {};
    // день 1 не трогаем и не сбрасываем — только гарантируем наличие объекта
    if (!s.day1 || typeof s.day1 !== 'object') s.day1 = { score: 0, letters: [], facts: [], flags: [] };
    if (!s.day2 || typeof s.day2 !== 'object') s.day2 = {};
    if (typeof s.day2.score !== 'number') s.day2.score = 0;
    if (!Array.isArray(s.day2.letters)) s.day2.letters = [];
    if (!Array.isArray(s.day2.facts)) s.day2.facts = [];
    if (!Array.isArray(s.day2.flags)) s.day2.flags = [];
    if (!Array.isArray(s.day2.asked)) s.day2.asked = [];
    if (typeof s.day2.doctorLocked !== 'boolean') s.day2.doctorLocked = false;
    if (s.day2.endLine !== 'leave') s.day2.endLine = 'exit';
    if (typeof s.day2.greetShown !== 'boolean') s.day2.greetShown = false;
    if (typeof s.day2.step !== 'string') s.day2.step = 'morning';
    if (typeof s.day2.shown !== 'number') s.day2.shown = 0;
    if (typeof s.day2.dreamDone !== 'boolean') s.day2.dreamDone = false;
    if (!s.day3 || typeof s.day3 !== 'object') s.day3 = { score: 0, letters: [], facts: [] };
    return s;
  }

  function writeState(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* приватный режим — молча */ }
  }

  function day1HasFlag(state, flag) {
    return Array.isArray(state.day1.flags) && state.day1.flags.indexOf(flag) !== -1;
  }

  /* ---------- Громкость из настроек каркаса ---------- */
  function readVolumeFromSettings() {
    var v = 0.5;
    try {
      var s = JSON.parse(localStorage.getItem('jr_settings') || 'null');
      if (s && typeof s.volume === 'number') v = s.volume;
    } catch (e) {}
    return v;
  }

  /* ---------- Звук печати ---------- */
  function makeTypeSound() {
    var audio = null;
    try {
      audio = new Audio('type.mp3');
      audio.volume = readVolumeFromSettings() * 0.5;
    } catch (e) { audio = null; }
    return {
      play: function () {
        if (!audio) return;
        try {
          audio.currentTime = 0;
          var p = audio.play();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {}
      },
      stop: function () {
        if (!audio) return;
        try { audio.pause(); } catch (e) {}
      }
    };
  }

  /* ---------- Стили дня (единое пространство имён jr-d2-*) ---------- */
  function injectStyles() {
    if (document.getElementById('jr-day2-styles')) return;
    var st = document.createElement('style');
    st.id = 'jr-day2-styles';
    st.textContent = [
      '#puzzle-screen{display:flex;justify-content:center;align-items:flex-start;overflow-y:auto;}',
      '.jr-d2-root{width:100%;max-width:760px;margin:0 auto;padding:10px 20px 80px;}',

      /* Топбар — точь-в-точь как #topbar основной игры */
      '.jr-d2-strip{position:fixed;top:0;left:0;width:100%;background-color:var(--topbar-bg,rgba(255,255,255,.8));border-bottom:1px solid var(--topbar-border,rgba(0,0,0,.3));padding:12px 24px;display:flex;justify-content:flex-end;align-items:center;gap:10px;z-index:1100;backdrop-filter:blur(4px);transition:background-color .3s,border-color .3s;}',
      '.jr-d2-stripbtn{background:transparent;border:1px solid var(--border-color,#000);color:var(--text-color,#000);padding:6px 18px;font-family:inherit;font-size:14px;cursor:pointer;transition:background-color .2s,color .2s;}',
      '.jr-d2-stripbtn:hover{background:var(--text-color,#000);color:var(--bg-color,#fff);}',

      /* Кнопки дня — стиль .btn-control основной игры */
      '.jr-d2-btn{display:inline-block;background:transparent;border:1px solid var(--border-color,#000);color:var(--text-color,#000);font-family:inherit;font-size:14px;padding:8px 16px;cursor:pointer;transition:background-color .2s,color .2s;margin:4px;}',
      '.jr-d2-btn:hover:not(:disabled){background:var(--text-color,#000);color:var(--bg-color,#fff);}',
      '.jr-d2-btn:disabled{opacity:.4;cursor:default;}',
      '.jr-d2-btn:disabled:hover{background:transparent;color:var(--text-color,#000);}',
      '.jr-d2-center{text-align:center;margin:12px 0;}',

      /* Заголовок дня — как #title-block основной игры */
      '.jr-d2-header{text-align:center;margin-bottom:50px;}',
      '.jr-d2-header .jr-d2-title-line{border:none;border-top:2px solid var(--border-color,#000);margin:20px auto;width:80%;}',
      '.jr-d2-header .jr-d2-title{font-size:36px;font-weight:bold;letter-spacing:4px;color:var(--text-color,#000);}',

      '.jr-d2-topbar{display:flex;gap:12px;margin-bottom:16px;align-items:stretch;flex-wrap:wrap;}',
      '.jr-d2-frame{border:1px solid rgba(128,128,128,.45);padding:12px 14px;}',
      '.jr-d2-nbframe{flex:1;display:flex;align-items:center;}',
      '.jr-d2-notebook{display:flex;gap:6px;flex-wrap:wrap;}',
      '.jr-d2-slot{width:34px;height:42px;border:1px solid rgba(128,128,128,.6);display:flex;align-items:center;justify-content:center;font-size:20px;}',
      '.jr-d2-slot.filled{background:var(--text-color,#e8e8e8);color:var(--bg-color,#111);font-weight:bold;animation:jrD2Pop .35s;}',
      '@keyframes jrD2Pop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}',
      '.jr-d2-counter{min-width:180px;display:flex;flex-direction:column;justify-content:center;font-size:13px;line-height:1.6;}',
      '.jr-d2-facts{width:100%;margin-bottom:16px;}',
      '.jr-d2-facts h2{font-size:13px;letter-spacing:2px;font-weight:normal;margin:0 0 8px;opacity:.8;}',
      '.jr-d2-facts ul{list-style:none;margin:0;padding:0;}',
      '.jr-d2-facts li{padding:6px 8px;border-bottom:1px dashed rgba(128,128,128,.3);font-size:14px;animation:jrD2Fade .5s;}',
      '@keyframes jrD2Fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',

      '.jr-d2-panel{display:none;}',
      '.jr-d2-panel.active{display:block;animation:jrD2Fade .4s;}',
      '.jr-d2-para{margin:0 0 22px;line-height:1.65;font-size:20px;text-align:justify;}',
      '.jr-d2-caret{display:inline-block;width:9px;height:18px;background:currentColor;margin-left:2px;vertical-align:-3px;animation:jrD2Blink 1s steps(1) infinite;}',
      '@keyframes jrD2Blink{50%{opacity:0}}',

      '.jr-d2-speaker{font-size:13px;letter-spacing:2px;opacity:.55;margin:14px 0 6px;}',
      '.jr-d2-dialog-para{margin:0 0 16px;line-height:1.6;font-size:18px;text-align:justify;animation:jrD2Fade .4s;}',

      '.jr-d2-qwrap{margin-top:20px;}',
      '.jr-d2-qlabel{font-size:13px;letter-spacing:2px;opacity:.6;margin-bottom:10px;}',
      '.jr-d2-qlist{display:flex;flex-direction:column;gap:8px;}',
      '.jr-d2-qbtn{background:transparent;border:1px solid var(--border-color,#000);color:var(--text-color,#000);font-family:inherit;font-size:14px;padding:8px 16px;cursor:pointer;text-align:left;transition:background-color .2s,color .2s;letter-spacing:.5px;}',
      '.jr-d2-qbtn:hover{background:var(--text-color,#000);color:var(--bg-color,#fff);}',
      '.jr-d2-qbtn.gated{border-style:dashed;}',
      '.jr-d2-qempty{font-size:13px;opacity:.5;font-style:italic;}',

      '.jr-d2-tabs{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;}',
      '.jr-d2-tab{background:transparent;border:1px solid var(--border-color,#000);color:var(--text-color,#000);font-family:inherit;font-size:14px;padding:8px 16px;cursor:pointer;letter-spacing:1px;transition:background-color .2s,color .2s;}',
      '.jr-d2-tab.active{background:var(--text-color,#000);color:var(--bg-color,#fff);}',
      '.jr-d2-doc{border:1px solid rgba(128,128,128,.35);padding:16px;margin-bottom:12px;}',
      '.jr-d2-doc h3{font-size:14px;letter-spacing:2px;font-weight:normal;opacity:.8;margin:0 0 10px;}',
      '.jr-d2-line{border-bottom:1px dotted rgba(128,128,128,.3);padding:7px 2px;font-size:14px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;}',
      '.jr-d2-line .k{opacity:.55;flex-shrink:0;}',
      '.jr-d2-line .val{text-align:right;}',
      '.jr-d2-note{opacity:.75;font-size:14px;line-height:1.6;margin:10px 0;}',
      '.jr-d2-pre{white-space:pre-wrap;text-align:right;}',

      '.jr-d2-photo{width:200px;height:260px;border:1px solid var(--text-color,#e8e8e8);display:flex;align-items:center;justify-content:center;cursor:default;margin:0 auto;background:url("photo.jpeg") center/cover no-repeat;}',

      '.jr-d2-footer{margin-top:26px;font-size:12px;opacity:.4;text-align:center;}',
      '.jr-d2-toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);border:1px solid var(--text-color,#e8e8e8);background:var(--bg-color,#111);color:var(--text-color,#e8e8e8);padding:10px 20px;font-size:14px;opacity:0;transition:.4s;pointer-events:none;z-index:1200;}',
      '.jr-d2-toast.show{opacity:1;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- Интеграция с меню каркаса ---------- */
  function getMenuOverlay() { return document.getElementById('overlay'); }

  function openMenuFromDay() {
    var ov = getMenuOverlay();
    if (!ov) return false;
    var rb = document.getElementById('rollback-btn');
    if (rb) rb.disabled = true;
    ov.classList.add('active');
    return true;
  }

  function restoreRollbackBtn() {
    var rb = document.getElementById('rollback-btn');
    if (!rb) return;
    var used = false;
    try {
      var s = JSON.parse(localStorage.getItem('jr_save') || 'null');
      if (s && typeof s.rollbackUsed === 'boolean') used = s.rollbackUsed;
    } catch (e) { used = false; }
    rb.disabled = used;
  }

  /* ---------- Навигация: обращаемся к функциям каркаса ---------- */
  function callHook(pathList, arg) {
    for (var i = 0; i < pathList.length; i++) {
      var parts = pathList[i].split('.');
      var obj = window, ok = true;
      for (var j = 0; j < parts.length - 1; j++) {
        if (obj && typeof obj[parts[j]] !== 'undefined') obj = obj[parts[j]];
        else { ok = false; break; }
      }
      if (ok && obj && typeof obj[parts[parts.length - 1]] === 'function') {
        try { obj[parts[parts.length - 1]](arg); } catch (e) {}
        return true;
      }
    }
    return false;
  }

  function exitToStory(api) {
    if (api && typeof api.exitToStory === 'function') { api.exitToStory(); return; }
    if (!callHook(['JR_API.exitToStory', 'JR_exitPuzzleDay', 'exitPuzzleDay'])) {
      console.warn('[day2] не найдена функция возврата к сюжету');
    }
  }

  function exitToMenu(api) {
    if (openMenuFromDay()) return;
    if (api && typeof api.exitToMenu === 'function') { api.exitToMenu(); return; }
    if (!callHook(['JR_API.exitToMenu', 'JR_exitPuzzleToMenu', 'JR_API.openMenu', 'JR_showMenu', 'showMainMenu'])) {
      console.warn('[day2] не удалось открыть игровое меню');
    }
  }

  /* ---------- Рендер дня ---------- */
  var lastRoot = null;
  var lastApi = null;
  var exited = false;

  function render(root, api) {
    if (typeof day2._cleanup === 'function') { try { day2._cleanup(); } catch (e) {} }

    lastRoot = root;
    lastApi = api;
    exited = false;

    injectStyles();
    var snd = makeTypeSound();
    var state = readState();
    var typing = null;
    var dreamTimers = [];

    /* Куда возвращаться при закрытии досье */
    var dossierReturnStep = 'morning';

    root.innerHTML = '';

    /* ---------- Топбар дня — как #topbar основной игры ---------- */
    var strip = document.createElement('div');
    strip.className = 'jr-d2-strip';

    var btnStory = document.createElement('button');
    btnStory.className = 'jr-d2-stripbtn';
    btnStory.textContent = 'К сюжету';
    btnStory.addEventListener('click', function (e) {
      e.stopPropagation();
      leave(function () { exitToStory(api); });
    });

    var headerBtn = document.createElement('button');
    headerBtn.className = 'jr-d2-stripbtn';
    headerBtn.id = 'jr-d2-headerDossier';
    headerBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (state.day2.step === 'dossier') {
        closeDossier();
      } else {
        openDossier();
      }
    });

    var btnMenu = document.createElement('button');
    btnMenu.className = 'jr-d2-stripbtn';
    btnMenu.textContent = 'Меню';
    btnMenu.addEventListener('click', function (e) {
      e.stopPropagation();
      exitToMenu(api);
    });

    strip.appendChild(btnStory);
    strip.appendChild(headerBtn);
    strip.appendChild(btnMenu);
    root.appendChild(strip);

    var wrap = document.createElement('div');
    wrap.className = 'jr-d2-root';
    root.appendChild(wrap);

    /* Заголовок дня — как #title-block основной игры */
    var header = document.createElement('div');
    header.className = 'jr-d2-header';
    header.innerHTML =
      '<hr class="jr-d2-title-line">' +
      '<div class="jr-d2-title">JUST REMEMBER</div>' +
      '<hr class="jr-d2-title-line">';
    wrap.appendChild(header);

    /* Блокнот + счётчики */
    var topbar = document.createElement('div');
    topbar.className = 'jr-d2-topbar';
    var nbFrame = document.createElement('div');
    nbFrame.className = 'jr-d2-frame jr-d2-nbframe';
    var nb = document.createElement('div');
    nb.className = 'jr-d2-notebook';
    nbFrame.appendChild(nb);
    var counterFrame = document.createElement('div');
    counterFrame.className = 'jr-d2-frame jr-d2-counter';
    counterFrame.innerHTML =
      '<div>Полнота: <span class="jr-d2-scoreNow">0</span> / <span class="jr-d2-scoreMax">11</span></div>' +
      '<div>Сегодня: <span class="jr-d2-scoreDay">0</span> / 2</div>';
    topbar.appendChild(nbFrame);
    topbar.appendChild(counterFrame);
    wrap.appendChild(topbar);

    /* Доска фактов */
    var factsFrame = document.createElement('div');
    factsFrame.className = 'jr-d2-frame jr-d2-facts';
    factsFrame.innerHTML = '<h2>ДОСКА ФАКТОВ</h2>';
    var factsList = document.createElement('ul');
    factsFrame.appendChild(factsList);
    wrap.appendChild(factsFrame);

    /* Тост */
    var toastEl = document.createElement('div');
    toastEl.className = 'jr-d2-toast';
    root.appendChild(toastEl);
    var toastTimer;
    function toast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
    }

    /* Панели */
    var panels = {};
    ['morning', 'doctor', 'dossier', 'night', 'dream', 'results'].forEach(function (name) {
      var p = document.createElement('div');
      p.className = 'jr-d2-panel';
      panels[name] = p;
      wrap.appendChild(p);
    });

    /* ---------- Отрисовка блокнота, счётчика, доски ---------- */
    function allLetters() {
      var a1 = Array.isArray(state.day1.letters) ? state.day1.letters : [];
      var a2 = Array.isArray(state.day2.letters) ? state.day2.letters : [];
      var a3 = state.day3 && Array.isArray(state.day3.letters) ? state.day3.letters : [];
      return [].concat(a1, a2, a3);
    }
    function allScore() {
      return (state.day1.score || 0) + (state.day2.score || 0) + ((state.day3 && state.day3.score) || 0);
    }
    function day2FactsCount() { return state.day2.facts.length; }

    function renderNotebook() {
      var letters = allLetters();
      nb.innerHTML = '';
      for (var i = 0; i < SLOTS_TOTAL; i++) {
        var cell = document.createElement('div');
        cell.className = 'jr-d2-slot' + (letters[i] ? ' filled' : '');
        cell.textContent = letters[i] || '';
        nb.appendChild(cell);
      }
    }
    function renderCounter() {
      counterFrame.querySelector('.jr-d2-scoreNow').textContent = allScore();
      counterFrame.querySelector('.jr-d2-scoreMax').textContent = FULL_MAX;
      counterFrame.querySelector('.jr-d2-scoreDay').textContent = state.day2.score;
    }
    function renderFacts() {
      var all = [].concat(
        Array.isArray(state.day1.facts) ? state.day1.facts : [],
        Array.isArray(state.day2.facts) ? state.day2.facts : [],
        (state.day3 && state.day3.facts) || []
      );
      factsList.innerHTML = '';
      if (!all.length) {
        var li = document.createElement('li');
        li.textContent = 'Пока пусто. Внимательность — единственный инструмент.';
        factsList.appendChild(li);
        return;
      }
      all.forEach(function (f) {
        var li = document.createElement('li');
        li.textContent = f.text + (f.pts ? '  +' + f.pts : '');
        factsList.appendChild(li);
      });
    }
    function refresh() {
      renderNotebook();
      renderCounter();
      renderFacts();
    }

    function addFact(key) {
      var f = FACTS[key];
      if (!f || state.day2.flags.indexOf(f.flag) !== -1) return;
      state.day2.flags.push(f.flag);
      state.day2.facts.push({ text: f.text, pts: f.pts });
      state.day2.score += f.pts;
      writeState(state);
      refresh();
      toast('Новый факт на доску (+' + f.pts + ')');
    }

    function addLetter(L) {
      if (state.day2.letters.indexOf(L) !== -1) return;
      state.day2.letters.push(L);
      writeState(state);
      refresh();
      toast('Новая буква в блокноте: ' + L);
    }

    /* Кнопка досье в топбаре: всегда видна, текст зависит от шага */
    function updateHeaderBtn() {
      headerBtn.textContent = (state.day2.step === 'dossier') ? 'Закрыть досье' : 'Открыть досье';
    }

    function goto(step) {
      state.day2.step = step;
      writeState(state);
      Object.keys(panels).forEach(function (k) {
        panels[k].classList.toggle('active', k === step);
      });
      updateHeaderBtn();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function openDossier() {
      if (state.day2.step !== 'dossier') dossierReturnStep = state.day2.step;
      goto('dossier');
    }

    function closeDossier() {
      var back = dossierReturnStep || 'morning';
      goto(back);
      if (back === 'doctor') {
        if (state.day2.doctorLocked) showConversationEnd();
        else if (state.day2.asked.length > 0) endConversationRestore();
        else startDoctor();
      }
    }

    /* ---------- Диалог: строка «ВЫ»/«ВРАЧ» под предыдущей ---------- */
    function addDialogLine(area, speaker, text) {
      var sp = document.createElement('div');
      sp.className = 'jr-d2-speaker';
      sp.textContent = speaker;
      area.appendChild(sp);
      var p = document.createElement('div');
      p.className = 'jr-d2-dialog-para';
      p.textContent = text;
      area.appendChild(p);
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }

    /* Конечная реплика разговора: одна, с маркером — повторный показ
       убирает предыдущую конечную строку, дублей не появляется */
    function showEndLine(text) {
      Array.prototype.forEach.call(dialogArea.querySelectorAll('[data-jr2-end]'), function (el) {
        if (el.parentNode) el.parentNode.removeChild(el);
      });
      var sp = document.createElement('div');
      sp.className = 'jr-d2-speaker';
      sp.textContent = 'ВРАЧ';
      sp.setAttribute('data-jr2-end', '1');
      var p = document.createElement('div');
      p.className = 'jr-d2-dialog-para';
      p.textContent = text;
      p.setAttribute('data-jr2-end', '1');
      dialogArea.appendChild(sp);
      dialogArea.appendChild(p);
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }

    /* ---------- ЭКРАН: УТРО (печатная машинка) ---------- */
    var morningAdd = null;

    function buildMorning() {
      var p = panels.morning;
      var area = document.createElement('div');
      p.appendChild(area);

      var btnWrap = document.createElement('div');
      btnWrap.className = 'jr-d2-center';
      var btnWait = document.createElement('button');
      btnWait.className = 'jr-d2-btn';
      btnWait.textContent = 'Дождаться врача';
      btnWait.style.display = 'none';
      btnWait.addEventListener('click', function (e) {
        e.stopPropagation();
        goto('doctor');
        startDoctor();
      });
      btnWrap.appendChild(btnWait);
      p.appendChild(btnWrap);

      function addParagraph(text, instant) {
        var para = document.createElement('p');
        para.className = 'jr-d2-para';
        var span = document.createElement('span');
        span.className = 'jr-d2-txt';
        var caret = document.createElement('span');
        caret.className = 'jr-d2-caret';
        para.appendChild(span);
        para.appendChild(caret);
        area.appendChild(para);

        if (instant) {
          span.textContent = text;
          caret.style.display = 'none';
          return;
        }

        var i = 0;
        var timer = setInterval(function () {
          i++;
          span.textContent = text.slice(0, i);
          if (i % 2 === 0) snd.play();
          if (i >= text.length) {
            clearInterval(timer);
            caret.style.display = 'none';
            typing = null;
            snd.stop();
            paragraphDone();
          }
        }, TYPE_INTERVAL);

        typing = {
          finish: function () {
            clearInterval(timer);
            span.textContent = text;
            caret.style.display = 'none';
            snd.stop();
            typing = null;
            paragraphDone();
          },
          abort: function () {
            clearInterval(timer);
            if (caret.parentNode) caret.parentNode.removeChild(caret);
            snd.stop();
          }
        };
      }

      function paragraphDone() {
        state.day2.shown++;
        if (state.day2.shown >= MORNING_TEXTS.length) btnWait.style.display = '';
        writeState(state);
      }

      morningAdd = function () {
        if (state.day2.shown < MORNING_TEXTS.length) {
          addParagraph(MORNING_TEXTS[state.day2.shown], false);
        }
      };

      for (var k = 0; k < Math.min(state.day2.shown, MORNING_TEXTS.length); k++) {
        addParagraph(MORNING_TEXTS[k], true);
      }
      if (state.day2.shown >= MORNING_TEXTS.length) btnWait.style.display = '';
    }

    /* ---------- ЭКРАН: ДОКТОР (допрос) ---------- */
    var dialogArea = null;
    var qWrap = null;

    function buildDoctor() {
      var p = panels.doctor;
      dialogArea = document.createElement('div');
      p.appendChild(dialogArea);
      qWrap = document.createElement('div');
      qWrap.className = 'jr-d2-qwrap';
      p.appendChild(qWrap);
    }

    function startDoctor() {
      if (state.day2.doctorLocked) { showConversationEnd(); return; }
      if (state.day2.asked.length > 0) { endConversationRestore(); return; }
      // Приветствие врача выводится РОВНО ОДИН раз за игру (флаг greetShown
      // в сейве): повторный вход в диалог до первого вопроса показывает
      // только список вопросов, текст не накапливается
      if (!state.day2.greetShown) {
        state.day2.greetShown = true;
        writeState(state);
        addDialogLine(dialogArea, 'ВРАЧ', DOCTOR_GREETING);
      }
      renderQuestions();
    }

    function endConversationRestore() {
      // Восстановление после возврата в день: разговор уже шёл
      if (state.day2.doctorLocked) { showConversationEnd(); return; }
      renderQuestions();
    }

    function askedCount() { return state.day2.asked.length; }
    function wasAsked(id) { return state.day2.asked.indexOf(id) !== -1; }
    function markAsked(id) {
      if (!wasAsked(id)) {
        state.day2.asked.push(id);
        writeState(state);
      }
    }

    function renderQuestions() {
      qWrap.innerHTML = '';

      var label = document.createElement('div');
      label.className = 'jr-d2-qlabel';
      label.textContent = 'Что спросить:';
      qWrap.appendChild(label);

      var list = document.createElement('div');
      list.className = 'jr-d2-qlist';

      var shown = 0;
      QUESTIONS.forEach(function (q) {
        if (wasAsked(q.id)) return;
        if (q.gate && !day1HasFlag(state, q.gate)) return;
        if (q.stop && day2FactsCount() < 2) return; // давить можно только накопив материал
        shown++;
        var b = document.createElement('button');
        b.className = 'jr-d2-qbtn' + (q.gate ? ' gated' : '');
        b.textContent = q.text;
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          askQuestion(q);
        });
        list.appendChild(b);
      });

      if (shown === 0) {
        var empty = document.createElement('div');
        empty.className = 'jr-d2-qempty';
        empty.textContent = 'Вопросов больше нет.';
        list.appendChild(empty);
      }

      // Кнопка «Отпустить врача» — в КАЖДОМ списке, пока врач не замкнулся
      var leaveBtn = document.createElement('button');
      leaveBtn.className = 'jr-d2-qbtn';
      leaveBtn.textContent = '«Больше не спрашивать» — отпустить врача';
      leaveBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        endConversation(EXIT_LINE, 'exit');
      });
      list.appendChild(leaveBtn);

      qWrap.appendChild(list);
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }

    function askQuestion(q) {
      markAsked(q.id);
      qWrap.style.display = 'none'; // список временно скрыт: ответ идёт ниже вопроса
      addDialogLine(dialogArea, 'ВЫ', q.text);

      if (q.stop) {
        // Давящий вопрос: врач отвечает LEAVE_LINE — и это единственная
        // конечная реплика, больше ничего не добавляется
        state.day2.doctorLocked = true;
        writeState(state);
        setTimeout(function () {
          endConversation(q.reply[0], 'leave');
        }, 600);
      } else {
        q.reply.forEach(function (r) {
          addDialogLine(dialogArea, 'ВРАЧ', r);
        });
        if (q.fact) addFact(q.fact);

        // После ответа — очередная реплика врача и НОВЫЙ список ниже
        var stageIdx = Math.min(askedCount(), DOCTOR_STAGE_LINES.length) - 1;
        setTimeout(function () {
          if (stageIdx >= 0) addDialogLine(dialogArea, 'ВРАЧ', DOCTOR_STAGE_LINES[stageIdx]);
          qWrap.style.display = '';
          renderQuestions();
        }, 600);
      }
    }

    /* Конец разговора: ОДНА конечная реплика и кнопки после разговора.
       ВАЖНО: список вопросов мог быть временно скрыт (qWrap.style.display
       = 'none' в askQuestion) — возвращаем видимость, иначе кнопка
       «Завершить допрос» добавляется в невидимый контейнер. */
    function endConversation(endText, endKind) {
      qWrap.style.display = '';
      qWrap.innerHTML = '';
      state.day2.endLine = endKind || 'exit';
      writeState(state);
      if (endText) showEndLine(endText);
      showAfterTalkButtons();
    }

    /* Восстановление конца разговора (повторный вход / закрытие досье) */
    function showConversationEnd() {
      qWrap.style.display = '';
      qWrap.innerHTML = '';
      showEndLine(state.day2.endLine === 'leave' ? LEAVE_LINE : EXIT_LINE);
      showAfterTalkButtons();
    }

    function showAfterTalkButtons() {
      qWrap.innerHTML = '';
      var wrapBtns = document.createElement('div');
      wrapBtns.className = 'jr-d2-center';
      var bNight = document.createElement('button');
      bNight.className = 'jr-d2-btn';
      bNight.textContent = 'Завершить допрос';
      bNight.addEventListener('click', function (e) {
        e.stopPropagation();
        goto('night');
        buildNight();
      });
      wrapBtns.appendChild(bNight);
      qWrap.appendChild(wrapBtns);
    }

    /* ---------- ЭКРАН: ДОСЬЕ (просмотр, без начислений) ---------- */
    function buildDossier() {
      var p = panels.dossier;

      var photoExamined = day1HasFlag(state, 'photo_examined');
      var epikrizMissing = day1HasFlag(state, 'epikriz_missing');
      var datesMatched = day1HasFlag(state, 'dates_matched');

      var fileLinesHtml = FILE_LINES.map(function (pair) {
        return '<div class="jr-d2-line"><span class="k">' + pair[0] + '</span><span class="val">' + pair[1] + '</span></div>';
      }).join('');
      var medLinesHtml = MED_LINES.map(function (pair) {
        return '<div class="jr-d2-line"><span class="k">' + pair[0] + '</span><span class="val">' + pair[1] + '</span></div>';
      }).join('');

      p.innerHTML =
        '<div class="jr-d2-tabs">' +
        '<button class="jr-d2-tab active" data-tab="file">ЛИЧНОЕ ДЕЛО</button>' +
        '<button class="jr-d2-tab" data-tab="photo">ФОТОГРАФИЯ</button>' +
        '<button class="jr-d2-tab" data-tab="med">МЕДЗАПИСИ</button>' +
        '</div>' +
        '<div class="jr-d2-tabpane" data-pane="file">' +
        '<div class="jr-d2-doc"><h3>ЛИЧНОЕ ДЕЛО</h3>' +
        fileLinesHtml +
        '</div>' +
        '</div>' +
        '<div class="jr-d2-tabpane" data-pane="photo" style="display:none">' +
        '<div class="jr-d2-doc"><h3>ФОТОГРАФИЯ</h3>' +
        '<div class="jr-d2-center"><div class="jr-d2-photo"></div></div>' +
        '<div class="jr-d2-note">' + (photoExamined ? PHOTO_NOTE_EXAMINED : PHOTO_SLOT) + '</div>' +
        '</div>' +
        '</div>' +
        '<div class="jr-d2-tabpane" data-pane="med" style="display:none">' +
        '<div class="jr-d2-doc"><h3>МЕДЗАПИСИ</h3>' +
        medLinesHtml +
        '<div class="jr-d2-line"><span class="k">Выписной эпикриз</span><span class="val">' +
        (epikrizMissing ? 'Страница отсутствует' : 'В графе значится: «составляется при выписке».') +
        '</span></div>' +
        (epikrizMissing ? '<div class="jr-d2-note">' + EPIKRIZ_EMPTY_NOTE + '</div>' : '') +
        (datesMatched ? '<div class="jr-d2-note">Дата поступления — пятнадцать лет назад. Помнишь, как сравнивал даты вчера.</div>' : MED_SLOT) +
        '</div>' +
        '</div>';

      var tabs = p.querySelectorAll('.jr-d2-tab');
      Array.prototype.forEach.call(tabs, function (t) {
        t.addEventListener('click', function (e) {
          e.stopPropagation();
          var name = t.getAttribute('data-tab');
          Array.prototype.forEach.call(tabs, function (t2) {
            t2.classList.toggle('active', t2.getAttribute('data-tab') === name);
          });
          Array.prototype.forEach.call(p.querySelectorAll('.jr-d2-tabpane'), function (pane) {
            pane.style.display = (pane.getAttribute('data-pane') === name ? '' : 'none');
          });
        });
      });
    }

    /* ---------- ЭКРАН: НОЧЬ ----------
       Особый текст — если врач отпущен без единого вопроса
       (asked пуст). Выбор уже в сейве, перезапуск показывает
       правильный вариант. */
    function buildNight() {
      var p = panels.night;
      var nightText = (state.day2.asked.length === 0) ? NIGHT_TEXT_NO_ASK : NIGHT_TEXT;
      p.innerHTML =
        '<p class="jr-d2-para">' + nightText + '</p>' +
        '<div class="jr-d2-center"><button class="jr-d2-btn" id="jr-d2-btnSleep">Лечь и закрыть глаза</button></div>';
      p.querySelector('#jr-d2-btnSleep').addEventListener('click', function (e) {
        e.stopPropagation();
        enterDream();
      });
    }

    /* ---------- ЭКРАН: СОН — буквы ТОЛЬКО по нажатию «Лечь и закрыть глаза» ---------- */
    var dreamStarted = false;

    function buildDream() {
      // Каркас сна без логики: всё содержимое запускает startDream()
      var p = panels.dream;
      var area = document.createElement('div');
      area.className = 'jr-d2-dream-area';
      p.appendChild(area);
      var btnWrap = document.createElement('div');
      btnWrap.className = 'jr-d2-center';
      var btnResults = document.createElement('button');
      btnResults.className = 'jr-d2-btn';
      btnResults.textContent = 'Итоги дня';
      btnResults.style.display = 'none';
      btnResults.addEventListener('click', function (e) {
        e.stopPropagation();
        finishDay2();
      });
      btnWrap.appendChild(btnResults);
      p.appendChild(btnWrap);
    }

    function enterDream() {
      goto('dream');
      startDream();
    }

    function startDream() {
      if (dreamStarted) return; // защита от повторного запуска в этой сессии
      dreamStarted = true;

      var area = panels.dream.querySelector('.jr-d2-dream-area');

      function addDreamPara(text) {
        var para = document.createElement('p');
        para.className = 'jr-d2-para';
        para.textContent = text;
        area.appendChild(para);
      }

      function afterLetters() {
        addDreamPara(MORNING3_TEXT);
        var b = panels.dream.querySelector('.jr-d2-btn');
        if (b) b.style.display = '';
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      }

      if (state.day2.dreamDone) {
        // Сон уже был: восстанавливаем сразу, буквы дозаявятся с дедупликацией
        DREAM_TEXTS.forEach(addDreamPara);
        DREAM_LETTERS.forEach(addLetter);
        afterLetters();
        return;
      }

      DREAM_TEXTS.forEach(addDreamPara);

      // Буквы появляются по одной, только во сне
      DREAM_LETTERS.forEach(function (L, i) {
        var t = setTimeout(function () {
          addLetter(L);
        }, 900 * (i + 1));
        dreamTimers.push(t);
      });
      var tDone = setTimeout(function () {
        state.day2.dreamDone = true;
        writeState(state);
        afterLetters();
      }, 900 * (DREAM_LETTERS.length + 1));
      dreamTimers.push(tDone);
    }

    /* ---------- ЭКРАН: ИТОГИ ---------- */
    function buildResults() {
      var p = panels.results;
      var got = state.day2.facts.length
        ? state.day2.facts.map(function (f) { return '• ' + f.text; }).join('\n')
        : '—';
      var day3Available = !!(window.JR_DAYS && window.JR_DAYS[3] &&
        typeof window.JR_DAYS[3].render === 'function');

      p.innerHTML =
        '<div class="jr-d2-doc"><h3>ИТОГИ ДНЯ 2</h3>' +
        '<div class="jr-d2-line"><span class="k">Очки дня</span><span class="val">' + state.day2.score + ' / ' + DAY2_MAX + '</span></div>' +
        '<div class="jr-d2-line"><span class="k">Полнота общая</span><span class="val">' + allScore() + ' / ' + FULL_MAX + '</span></div>' +
        '<div class="jr-d2-line"><span class="k">Факты</span><span class="val jr-d2-pre">' + got + '</span></div>' +
        '<div class="jr-d2-line"><span class="k">Блокнот</span><span class="val">' + (allLetters().join(' ') || '—') + '</span></div>' +
        (state.day2.doctorLocked ? '<div class="jr-d2-note">Врач замкнулся — дорога через него закрыта. Всё, что он знал, он уже отдал — оговорками.</div>' : '') +
        '</div>' +
        '<div class="jr-d2-center"><button class="jr-d2-btn" id="jr-d2-btnDay3"' + (day3Available ? '' : ' disabled') + '>' +
        (day3Available ? 'Перейти к дню 3' : 'День 3 — скоро') +
        '</button></div>';
    }

    function finishDay2() {
      buildResults();
      goto('results');
    }

    /* ---------- Управление: клик и пробел ---------- */
    function advance() {
      if (state.day2.step !== 'morning') return;
      if (typing) { typing.finish(); return; }
      if (morningAdd) morningAdd();
    }

    function onClick(e) {
      if (e.target && e.target.closest && e.target.closest('.jr-d2-stripbtn, .jr-d2-btn, .jr-d2-tab, .jr-d2-qbtn')) return;
      advance();
    }

    function onKey(e) {
      var isInputFocused = document.activeElement &&
        (document.activeElement.tagName === 'INPUT' ||
         document.activeElement.tagName === 'TEXTAREA');
      if (isInputFocused) return;

      var ov = getMenuOverlay();
      var overlayActive = !!(ov && ov.classList.contains('active'));

      if (e.code === 'KeyM') {
        if (overlayActive) ov.classList.remove('active');
        else openMenuFromDay();
        return;
      }

      if (e.code === 'Space') {
        if (overlayActive) return;
        e.preventDefault();
        advance();
      }
    }

    function onExitSaveCapture(e) {
      if (exited) return;
      var t = e.target;
      if (!(t && t.closest && t.closest('#exit-save-btn'))) return;
      leave(function () {
        if (!callHook(['JR_exitPuzzleToMenu'])) {
          var c = document.getElementById('game-container');
          if (c) c.classList.remove('puzzle-hidden');
        }
      });
    }

    root.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onExitSaveCapture, true);

    function cleanupTyping() {
      if (typing) {
        var t = typing;
        typing = null;
        if (t.abort) t.abort();
      }
      snd.stop();
      dreamTimers.forEach(function (t) { clearTimeout(t); });
      dreamTimers = [];
    }

    /* Само-восстановление: если каркас очистил #puzzle-screen — перерисовываем день */
    var healTimer = setInterval(function () {
      if (exited) return;
      var screen = document.getElementById('puzzle-screen');
      if (!screen) return;
      if (!screen.contains(wrap)) {
        clearInterval(healTimer);
        try { day2.render(lastRoot, lastApi); } catch (e) {}
      }
    }, 500);

    function stopHeal() {
      if (healTimer) { clearInterval(healTimer); healTimer = null; }
    }

    function cleanup() {
      stopHeal();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onExitSaveCapture, true);
      root.removeEventListener('click', onClick);
      cleanupTyping();
    }
    day2._cleanup = cleanup;

    function leave(afterExit) {
      exited = true;
      cleanup();
      restoreRollbackBtn();
      if (afterExit) afterExit();
    }

    /* ---------- Сборка и запуск ---------- */
    buildMorning();
    buildDoctor();
    buildDossier();
    buildNight();
    buildDream();
    buildResults();

    if (state.day2.step && panels[state.day2.step]) {
      goto(state.day2.step);
      if (state.day2.step === 'doctor') {
        if (state.day2.doctorLocked) showConversationEnd();
        else if (state.day2.asked.length > 0) endConversationRestore();
        else startDoctor();
      }
      // Если вернулись в день посреди сна — довоспроизводим содержимое,
      // но буквы НЕ запускаем заново: недостающие добавит дедупликация
      if (state.day2.step === 'dream' && !state.day2.dreamDone && !dreamStarted) {
        dreamStarted = true;
        var dreamArea = panels.dream.querySelector('.jr-d2-dream-area');
        DREAM_TEXTS.forEach(function (t) {
          var para = document.createElement('p');
          para.className = 'jr-d2-para';
          para.textContent = t;
          dreamArea.appendChild(para);
        });
        DREAM_LETTERS.forEach(addLetter);
        var para3 = document.createElement('p');
        para3.className = 'jr-d2-para';
        para3.textContent = MORNING3_TEXT;
        dreamArea.appendChild(para3);
        var b = panels.dream.querySelector('.jr-d2-btn');
        if (b) b.style.display = '';
      }
    } else {
      goto('morning');
    }
    refresh();
    updateHeaderBtn();

    /* первый непоказанный абзац печатается сразу при входе */
    if (state.day2.step === 'morning' && state.day2.shown < MORNING_TEXTS.length) {
      morningAdd();
    }
  }

  /* ---------- Регистрация дня в каркасе ---------- */
  var day2 = {
    id: 2,
    title: 'ДЕНЬ 2',
    render: function (root, api) { return render(root, api); },
    reinit: function (root, api) {
      render(root || lastRoot || document.getElementById('puzzle-screen'), api || lastApi);
    }
  };

  window.JR_DAYS = window.JR_DAYS || {};
  window.JR_DAYS[2] = day2;
})();
