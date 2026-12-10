'use strict';

/* ============================================================
   Arch GUI Installer — клиентская логика
   ============================================================ */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const STEP_META = [
  { label: 'Начало', title: 'Добро пожаловать', sub: 'Установщик Night Linux с графическим интерфейсом. Выберите параметры — система сделает всё сама.' },
  { label: 'Сеть', title: 'Подключение к сети', sub: 'Пакеты скачиваются из интернета, поэтому на этом шаге нужно обеспечить подключение.' },
  { label: 'Диск', title: 'Диск и файловая система', sub: 'Выберите, куда установить систему. Автоматическая разметка полностью сотрёт выбранный диск.' },
  { label: 'Система', title: 'Пользователь и система', sub: 'Имя компьютера, учётная запись, язык, время и раскладка клавиатуры.' },
  { label: 'Рабочий стол', title: 'Рабочий стол и ядро', sub: 'Выберите графическое окружение и ядро. Можно установить минимальную систему без графики.' },
  { label: 'Дополнительно', title: 'Дополнительные программы', sub: 'Steam, Flatpak, Roblox (Sober) и любые пакеты из репозиториев Arch Linux.' },
  { label: 'Проверка', title: 'Проверьте настройки', sub: 'После запуска установки изменить параметры будет нельзя. Убедитесь, что всё верно.' },
  { label: 'Установка', title: 'Идёт установка', sub: 'Не выключайте компьютер и не закрывайте крышку ноутбука. Процесс может занять 10–40 минут.' },
];

const DESKTOPS = {
  plasma: { name: 'KDE Plasma', tag: 'plasma-meta', desc: 'Привычный, гибкий и красивый. Подходит большинству.', mono: 'K' },
  gnome: { name: 'GNOME', tag: 'gnome', desc: 'Современный и минималистичный, с жестами.', mono: 'G' },
  xfce: { name: 'Xfce', tag: 'xfce4', desc: 'Лёгкий и быстрый — хорош для слабых машин.', mono: 'X' },
  none: { name: 'Без рабочего стола', tag: 'base', desc: 'Только консоль. Для серверов и энтузиастов.', mono: '›_' },
};

const KERNELS = {
  linux: { name: 'Linux', desc: 'Стабильное ядро', mono: 'L' },
  'linux-lts': { name: 'Linux LTS', desc: 'Долгая поддержка', mono: 'LTS' },
  'linux-zen': { name: 'Linux Zen', desc: 'Оптимизация для десктопа', mono: 'Z' },
  'linux-hardened': { name: 'Linux Hardened', desc: 'Усиленная безопасность', mono: 'H' },
};

const FILESYSTEMS = {
  ext4: { name: 'ext4', desc: 'Надёжная классика', mono: 'e4' },
  btrfs: { name: 'Btrfs', desc: 'Снапшоты и сжатие', mono: 'b' },
  xfs: { name: 'XFS', desc: 'Для больших файлов', mono: 'x' },
};

const BROWSERS = {
  none: { name: 'Без браузера', desc: 'Можно установить позже', mono: '—' },
  chromium: { name: 'Chromium', desc: 'Быстрый браузер на движке Chrome', mono: 'C' },
  firefox: { name: 'Firefox', desc: 'Независимый браузер Mozilla', mono: 'F' },
};

const LOCALES = [
  ['ru_RU.UTF-8', 'Русский (ru_RU.UTF-8)'],
  ['en_US.UTF-8', 'English (en_US.UTF-8)'],
  ['uk_UA.UTF-8', 'Українська (uk_UA.UTF-8)'],
  ['de_DE.UTF-8', 'Deutsch (de_DE.UTF-8)'],
  ['fr_FR.UTF-8', 'Français (fr_FR.UTF-8)'],
  ['es_ES.UTF-8', 'Español (es_ES.UTF-8)'],
  ['tr_TR.UTF-8', 'Türkçe (tr_TR.UTF-8)'],
];

const INSTALL_ORDER = ['prepare', 'partition', 'format', 'mount', 'bootstrap', 'configure', 'done'];
const INSTALL_LABELS = {
  prepare: 'Подготовка',
  partition: 'Разметка',
  format: 'Форматирование',
  mount: 'Монтирование',
  bootstrap: 'Копирование',
  configure: 'Настройка',
  done: 'Готово',
};
const INSTALL_PCT = { prepare: 4, partition: 12, format: 22, mount: 30, bootstrap: 48, configure: 78, done: 100 };
const INSTALL_STATUS = {
  prepare: ['Подготовка…', 'Проверяю параметры и запускаю установку'],
  partition: ['Разметка диска…', 'Создаю таблицу разделов'],
  format: ['Форматирование…', 'Создаю файловые системы'],
  mount: ['Монтирование…', 'Подключаю разделы к /mnt'],
  bootstrap: ['Копирование системы…', 'Скачиваю и устанавливаю пакеты — это самый долгий этап'],
  configure: ['Настройка системы…', 'Пользователи, локаль, загрузчик и initramfs'],
  done: ['Установка завершена', 'Система готова к первой загрузке'],
};

const S = {
  step: 0,
  system: null,
  disks: [],
  network: null,
  wifi: [],
  wifiLoaded: false,
  wifiLoading: false,
  confirmed: false,
  diskEditorSeen: false,
  logOffset: 0,
  logCount: 0,
  timer: null,
  polling: false,
  cfg: {
    disk: '',
    mode: 'auto',
    filesystem: 'ext4',
    encrypt: false,
    luks_password: '',
    luks_password2: '',
    boot_part: '',
    root_part: '',
    hostname: 'nightlinux',
    username: '',
    password: '',
    password2: '',
    root_password: '',
    timezone: 'Europe/Moscow',
    keymap: 'us',
    locale: 'ru_RU.UTF-8',
    desktop: 'plasma',
    kernel: 'linux',
    bootloader: 'systemd-boot',
    steam: false,
    flatpak: false,
    sober: false,
    browser: 'chromium',
    extra_packages: [],
  },
};

/* ------------------------------------------------------------
   Утилиты
   ------------------------------------------------------------ */

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    ...opts,
  });
  let data = {};
  try { data = await res.json(); } catch (_) { /* пустой ответ */ }
  if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`);
  return data;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function fmtSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1e12) return (n / 1e12).toFixed(2) + ' ТБ';
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e11 ? 0 : 1) + ' ГБ';
  if (n >= 1e6) return Math.round(n / 1e6) + ' МБ';
  if (n >= 1e3) return Math.round(n / 1e3) + ' КБ';
  return n + ' Б';
}

function activeConnection() {
  const list = (S.network && S.network.connections) || [];
  return list.find((c) => String(c.state).toLowerCase().startsWith('connected') && c.type !== 'loopback' && c.type !== 'bridge') || null;
}

function selectedDisk() {
  return S.disks.find((d) => d.path === S.cfg.disk) || null;
}

function toast(message, kind = '') {
  const box = $('#toasts');
  if (!box) return;
  const node = document.createElement('div');
  node.className = 'toast' + (kind ? ' ' + kind : '');
  node.textContent = message;
  box.appendChild(node);
  setTimeout(() => {
    node.classList.add('out');
    setTimeout(() => node.remove(), 220);
  }, kind === 'err' ? 6500 : 4000);
}

/* ------------------------------------------------------------
   Модальное окно
   ------------------------------------------------------------ */

function openModal({ title, body, actions = [] }) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = body;
  const wrap = $('#modal-actions');
  wrap.innerHTML = '';
  actions.forEach((a) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn ' + (a.kind || 'ghost');
    btn.textContent = a.label;
    btn.addEventListener('click', async () => {
      if (a.close) { closeModal(); return; }
      if (!a.action) { closeModal(); return; }
      btn.disabled = true;
      try {
        const result = await a.action(btn);
        if (result !== false) closeModal();
      } finally {
        btn.disabled = false;
      }
    });
    wrap.appendChild(btn);
  });
  $('#modal-backdrop').classList.remove('hidden');
  const input = $('#modal-body input');
  if (input) setTimeout(() => input.focus(), 60);
}

function closeModal() {
  $('#modal-backdrop').classList.add('hidden');
}

/* ------------------------------------------------------------
   Шапка и левая колонка
   ------------------------------------------------------------ */

function renderChips() {
  const chip = $('#chip-net');
  if (chip) {
    const conn = activeConnection();
    const label = conn
      ? 'Сеть: ' + (conn.connection || conn.device)
      : (S.network ? 'Нет сети' : 'проверка сети…');
    chip.innerHTML = `<span class="dot ${conn ? 'ok' : ''}"></span><span>${esc(label)}</span>`;
  }
  const fw = $('#chip-fw');
  if (fw) fw.textContent = S.system ? (S.system.uefi ? 'UEFI' : 'BIOS · legacy') : '…';
}

function renderRail() {
  const rail = $('#rail');
  if (!rail) return;
  rail.innerHTML = STEP_META.map((meta, i) => {
    const state = i === S.step ? 'active' : (i < S.step ? 'done' : '');
    const num = i < S.step ? '✓' : String(i + 1);
    const disabled = i >= S.step || S.step === 7;
    return `<li><button type="button" class="rail-item ${state}" data-step="${i}" ${disabled ? 'disabled' : ''}>
      <span class="num">${num}</span><span class="lbl">${meta.label}</span>
    </button></li>`;
  }).join('');
  $$('.rail-item', rail).forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.step);
      if (i < S.step && S.step !== 7) go(i);
    });
  });
}

/* ------------------------------------------------------------
   Навигация
   ------------------------------------------------------------ */

function go(step) {
  S.step = step;
  if (step === 6) S.confirmed = false;
  renderRail();
  renderStage();
  renderChips();
  updateNav();
  const body = $('.stage-body');
  if (body) body.scrollTop = 0;
}

function updateNav() {
  const foot = $('#stage-foot');
  const back = $('#back');
  const next = $('#next');
  const note = $('#note');
  if (!foot) return;

  if (S.step === 7) {
    foot.classList.add('hidden');
    return;
  }
  foot.classList.remove('hidden');
  back.style.visibility = S.step === 0 ? 'hidden' : 'visible';
  back.disabled = false;
  next.textContent = S.step === 0 ? 'Начать' : (S.step === 6 ? 'Установить' : 'Далее');
  next.disabled = S.step === 6 && !S.confirmed;
  note.textContent = `Шаг ${S.step + 1} из ${STEP_META.length}`;
}

function validateStep(step) {
  const c = S.cfg;
  if (step === 2) {
    if (!c.disk) return 'Выберите диск для установки.';
    const disk = selectedDisk();
    if (!disk) return 'Диск не найден. Обновите список.';
    if (disk.live) return 'Нельзя устанавливать на носитель, с которого загружен установщик.';
    if (c.mode === 'manual') {
      if (!c.boot_part || !c.root_part) return 'Укажите загрузочный и корневой разделы.';
      if (c.boot_part === c.root_part) return 'Загрузочный и корневой разделы должны различаться.';
      const paths = disk.partitions.map((p) => p.path);
      if (!paths.includes(c.boot_part) || !paths.includes(c.root_part)) {
        return 'Выбранные разделы не принадлежат этому диску.';
      }
    } else if (disk.size < 8 * 1024 ** 3) {
      return 'Для автоматической установки нужен диск не меньше 8 ГБ.';
    }
    if (c.encrypt) {
      if ((c.luks_password || '').length < 8) return 'Пароль шифрования должен быть не короче 8 символов.';
      if (c.luks_password !== c.luks_password2) return 'Пароли шифрования не совпадают.';
    }
  }

  if (step === 3) {
    if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(c.hostname || '')) {
      return 'Имя компьютера: латиница, цифры и дефис, начинается с буквы или цифры.';
    }
    if (!/^[a-z_][a-z0-9_-]*$/.test(c.username || '') || c.username === 'root') {
      return 'Имя пользователя: строчная латиница, цифры, «_» и «-», не root.';
    }
    if ((c.password || '').length < 4) return 'Пароль пользователя должен быть не короче 4 символов.';
    if (c.password !== c.password2) return 'Пароли пользователя не совпадают.';
    if (c.root_password && c.root_password.length < 4) return 'Пароль root слишком короткий.';
    if (!c.timezone) return 'Укажите часовой пояс.';
    if (S.system && Array.isArray(S.system.timezones) && !S.system.timezones.includes(c.timezone)) {
      return 'Неизвестный часовой пояс. Выберите значение из списка.';
    }
    if (S.system && Array.isArray(S.system.keymaps) && !S.system.keymaps.includes(c.keymap)) {
      return 'Неизвестная раскладка клавиатуры. Выберите значение из списка.';
    }
    if (!LOCALES.some(([code]) => code === c.locale)) return 'Некорректная локаль.';
  }

  return null;
}

function onNext() {
  if (S.step === 7) return;
  if (S.step === 6) {
    if (!S.confirmed) {
      toast('Подтвердите, что понимаете: данные на диске будут удалены.', 'err');
      return;
    }
    startInstall();
    return;
  }
  const error = validateStep(S.step);
  if (error) {
    toast(error, 'err');
    return;
  }
  go(S.step + 1);
}

/* ------------------------------------------------------------
   Шаг 0 — приветствие
   ------------------------------------------------------------ */

function renderWelcome() {
  const mem = S.system ? (S.system.memory_kb / 1024 / 1024) : 0;
  const disks = S.disks.filter((d) => !d.live).length;
  return `
    <div class="hero">
      <span class="hero-badge">Night Linux · установка</span>
      <h2>Ваша система.<br>Ваши правила.</h2>
      <p class="lead">Night Linux на базе Arch, выбранный вами рабочий стол и программы. Без лишнего: установщик сам разметит диск, скачает пакеты и настроит загрузку.</p>
      <div class="hero-points">
        <span class="point"><span class="tick-mini">✓</span> Автоматическая или ручная разметка</span>
        <span class="point"><span class="tick-mini">✓</span> Шифрование LUKS2</span>
        <span class="point"><span class="tick-mini">✓</span> Steam, Flatpak и Roblox</span>
        <span class="point"><span class="tick-mini">✓</span> Окно можно двигать и растягивать</span>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat"><span>Режим загрузки</span><strong>${S.system ? (S.system.uefi ? 'UEFI' : 'BIOS · legacy') : '…'}</strong></div>
      <div class="stat"><span>Оперативная память</span><strong>${mem ? mem.toFixed(1) + ' ГБ' : '…'}</strong></div>
      <div class="stat"><span>Доступные диски</span><strong>${disks || '…'}</strong></div>
    </div>
    <div class="notice warn">
      <div><b>Все данные на выбранном диске будут удалены.</b><span>Сохраните важные файлы на внешний носитель до начала установки.</span></div>
    </div>`;
}

/* ------------------------------------------------------------
   Шаг 1 — сеть
   ------------------------------------------------------------ */

function signalBars(signal) {
  const level = Math.max(0, Math.min(4, Math.ceil((Number(signal) || 0) / 25)));
  return `<span class="signal">${[1, 2, 3, 4].map((i) => `<i class="${i <= level ? 'on' : ''}"></i>`).join('')}</span>`;
}

function securityLabel(sec) {
  const value = String(sec || '');
  if (!value || value === '--') return 'открытая';
  if (value.includes('WPA3')) return 'WPA3';
  if (value.includes('WPA2')) return 'WPA2';
  if (value.includes('WPA')) return 'WPA';
  if (value.includes('WEP')) return 'WEP';
  return value;
}

function renderNetwork() {
  const conns = (S.network && S.network.connections) || [];
  const active = activeConnection();
  const devices = conns.map((c) => {
    const isUp = String(c.state).toLowerCase().startsWith('connected');
    const type = c.type === 'wifi' ? 'Wi-Fi' : (c.type === 'ethernet' ? 'Ethernet' : c.type);
    return `<span class="dev ${isUp ? 'connected' : ''}">${esc(c.device)} · ${esc(type)} · ${esc(c.state)}${c.connection ? ' · ' + esc(c.connection) : ''}</span>`;
  }).join('');

  let wifi;
  if (!S.wifiLoaded || S.wifiLoading) {
    wifi = `<div class="empty">Сканирую доступные Wi-Fi сети…</div>`;
  } else if (!S.wifi.length) {
    wifi = `<div class="empty">Сети не найдены. Подключите Ethernet-кабель или нажмите «Сканировать».</div>`;
  } else {
    wifi = S.wifi.map((n) => `
      <button type="button" class="wifi" data-ssid="${esc(n.ssid)}" data-security="${esc(n.security)}">
        <span class="wifi-ic">${n.security && n.security !== '--'
          ? '<svg viewBox="0 0 24 24"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h1Zm2 0h6V8a3 3 0 1 0-6 0v2Zm3 3a1.5 1.5 0 0 1 .8 2.8v1.7h-1.6v-1.7A1.5 1.5 0 0 1 12 13Z"/></svg>'
          : '<svg viewBox="0 0 24 24"><path d="M12 18.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Zm0-5.2c1.9 0 3.6.7 4.9 1.9l-1.7 1.8a4.9 4.9 0 0 0-6.4 0l-1.7-1.8a7.3 7.3 0 0 1 4.9-1.9Zm0-5.1c3.3 0 6.3 1.3 8.5 3.4l-1.7 1.8a9.8 9.8 0 0 0-13.6 0L3.5 11.6A12.3 12.3 0 0 1 12 8.2Z"/></svg>'}
        </span>
        <span class="wifi-name">${esc(n.ssid)}</span>
        <span class="wifi-sec">${esc(securityLabel(n.security))}</span>
        ${signalBars(n.signal)}
      </button>`).join('');
  }

  return `
    <div class="net-banner ${active ? 'ok' : 'bad'}">
      <span class="pulse"></span>
      <div class="net-info">
        <strong>${active ? 'Подключение активно' : 'Нет подключения'}</strong>
        <span>${active ? 'Можно продолжать: пакеты будут скачаны из интернета.' : 'Подключите Ethernet-кабель или Wi-Fi. Без сети установка не сможет скачать пакеты.'}</span>
      </div>
      <button type="button" class="btn small ghost" id="net-refresh">Обновить</button>
    </div>
    ${devices ? `<div class="net-devices">${devices}</div>` : ''}
    <div class="section-head">
      <h3>Wi-Fi сети</h3>
      <button type="button" class="btn tiny ghost" id="wifi-rescan">Сканировать</button>
    </div>
    <div class="wifi-list">${wifi}</div>
    <div class="notice info">
      <div><b>Совет.</b><span>Ethernet обычно определяется автоматически. Если Wi-Fi сеть скрытая, подключитесь к ней через NetworkManager не получится — используйте кабель.</span></div>
    </div>`;
}

async function refreshNetwork({ notify = false, rerender = false } = {}) {
  try {
    S.network = await api('/api/network');
    renderChips();
    if (rerender && S.step === 1) renderStage();
    if (notify) toast('Статус сети обновлён', 'ok');
  } catch (err) {
    if (notify) toast(err.message, 'err');
  }
}

async function refreshWifi({ notify = false } = {}) {
  if (S.wifiLoading) return;
  S.wifiLoading = true;
  if (S.step === 1) renderStage();
  try {
    const data = await api('/api/wifi');
    S.wifi = data.networks || [];
    S.wifiLoaded = true;
    if (notify) toast(`Найдено сетей: ${S.wifi.length}`, 'ok');
  } catch (err) {
    S.wifiLoaded = true;
    if (notify) toast(err.message, 'err');
  } finally {
    S.wifiLoading = false;
    if (S.step === 1) renderStage();
  }
}

async function connectWifi(ssid, password, btn) {
  try {
    if (btn) btn.disabled = true;
    await api('/api/wifi/connect', { method: 'POST', body: JSON.stringify({ ssid, password }) });
    toast(`Подключение к «${ssid}»…`, 'ok');
    await sleep(1800);
    await refreshNetwork({ rerender: true });
    await refreshWifi();
    const conn = activeConnection();
    if (conn) toast(`Готово: ${conn.connection || conn.device}`, 'ok');
    return true;
  } catch (err) {
    toast(err.message, 'err');
    return false;
  } finally {
    if (btn) btn.disabled = false;
  }
}

function openWifi(ssid, security) {
  const isOpen = !security || security === '--';
  if (isOpen) { connectWifi(ssid, '', null); return; }
  openModal({
    title: 'Подключение к Wi-Fi',
    body: `<p><b>${esc(ssid)}</b></p>
      <label class="field"><span>Пароль сети</span>
        <input id="wifi-pass" type="password" placeholder="Введите пароль" autocomplete="new-password" spellcheck="false" data-1p-ignore data-lpignore="true">
      </label>`,
    actions: [
      { label: 'Отмена', kind: 'ghost', close: true },
      {
        label: 'Подключиться', kind: 'primary',
        action: async (btn) => {
          const pass = ($('#wifi-pass') || {}).value || '';
          if (!pass) { toast('Введите пароль сети.', 'err'); return false; }
          return connectWifi(ssid, pass, btn);
        },
      },
    ],
  });
}

/* ------------------------------------------------------------
   Шаг 2 — диск
   ------------------------------------------------------------ */

function pickPartitions() {
  const disk = selectedDisk();
  if (!disk) return;
  const parts = disk.partitions || [];
  const exists = (path) => parts.some((p) => p.path === path);
  if (!exists(S.cfg.boot_part)) {
    let boot = null;
    if (S.system && S.system.uefi) {
      boot = parts.find((p) => /vfat|fat/i.test(p.fstype)) || parts.find((p) => p.size >= 200 * 1024 ** 2);
    } else {
      boot = parts.find((p) => p.size >= 200 * 1024 ** 2);
    }
    S.cfg.boot_part = boot ? boot.path : '';
  }
  if (!exists(S.cfg.root_part) || S.cfg.root_part === S.cfg.boot_part) {
    const candidates = parts.filter((p) => p.path !== S.cfg.boot_part).sort((a, b) => b.size - a.size);
    S.cfg.root_part = candidates.length ? candidates[0].path : '';
  }
}

function partitionOptions(selected) {
  const disk = selectedDisk();
  const parts = (disk && disk.partitions) || [];
  if (!parts.length) return `<option value="">— нет разделов, откройте cfdisk —</option>`;
  return `<option value="">— выберите раздел —</option>` + parts.map((p) => {
    const fs = p.fstype ? p.fstype : 'без ФС';
    const mnt = (p.mountpoints || []).length ? ' · ' + p.mountpoints.join(', ') : '';
    return `<option value="${esc(p.path)}" ${p.path === selected ? 'selected' : ''}>${esc(p.path)} · ${fmtSize(p.size)} · ${esc(fs)}${esc(mnt)}</option>`;
  }).join('');
}

function renderDisk() {
  const c = S.cfg;
  const disk = selectedDisk();
  const isUefi = S.system ? S.system.uefi : true;

  const disks = S.disks.map((d) => {
    const parts = (d.partitions || []).map((p) => `<span class="part">${esc(p.name)} · ${fmtSize(p.size)}${p.fstype ? ' · ' + esc(p.fstype) : ''}</span>`).join('');
    const selected = d.path === c.disk;
    return `<button type="button" class="disk ${selected ? 'sel' : ''} ${d.live ? 'disabled' : ''}" data-disk="${esc(d.path)}" ${d.live ? 'disabled' : ''}>
      <span class="disk-ic"><svg viewBox="0 0 24 24"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11ZM6.5 6a.5.5 0 0 0-.5.5v11a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5v-11a.5.5 0 0 0-.5-.5h-11Zm2 8.5h7v1.5h-7v-1.5Zm0-4h7V12h-7v-1.5Z"/></svg></span>
      <span class="disk-main">
        <strong>${esc(d.model || 'Диск')}</strong>
        <span>${esc(d.path)} · ${fmtSize(d.size)} · ${d.rota ? 'HDD' : 'SSD'}${d.tran ? ' · ' + esc(d.tran.toUpperCase()) : ''}</span>
        <span class="disk-parts">${parts || '<span class="part">нет разделов</span>'}</span>
      </span>
      ${d.live
        ? '<span class="badge danger">носитель установщика</span>'
        : (selected ? '<span class="check-mark">✓</span>' : '<span class="badge">выбрать</span>')}
    </button>`;
  }).join('');

  const manual = c.mode === 'manual' ? `
    <div class="card" style="margin-top:10px">
      <div class="row-between">
        <div class="stack">
          <strong>Разметка вручную</strong>
          <span>Создайте разделы в cfdisk, затем выберите их ниже. cfdisk откроется на весь экран.</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn small ghost" id="refresh-disks">Обновить</button>
          <button type="button" class="btn small primary" id="edit-parts">Открыть cfdisk</button>
        </div>
      </div>
      <div class="form-grid two" style="margin-top:14px">
        <label class="field"><span>Загрузочный раздел · EFI / /boot</span>
          <select id="boot-part">${partitionOptions(c.boot_part)}</select>
        </label>
        <label class="field"><span>Корневой раздел · /</span>
          <select id="root-part">${partitionOptions(c.root_part)}</select>
        </label>
      </div>
      <div class="notice info" style="margin-top:12px">
        <div><b>${isUefi ? 'UEFI: загрузочный раздел должен быть FAT32 (EFI System).' : 'BIOS: нужен раздел BIOS boot размером 1 МБ.'}</b>
        <span>${isUefi ? 'Обычно это раздел на 512 МБ–1 ГБ.' : 'Без него GRUB не сможет установиться. Создайте его в cfdisk с типом «BIOS boot».'}</span></div>
      </div>
    </div>` : `
    <div class="notice info" style="margin-top:10px">
      <div><b>Автоматическая разметка.</b>
      <span>${isUefi
        ? 'Будут созданы раздел EFI (512 МБ) и корневой раздел на всё оставшееся место.'
        : 'Будут созданы BIOS boot (2 МБ), загрузочный раздел (512 МБ) и корневой раздел на всё оставшееся место.'}</span></div>
    </div>`;

  const fsCards = Object.entries(FILESYSTEMS).map(([key, fs]) => `
    <button type="button" class="opt ${c.filesystem === key ? 'sel' : ''}" data-fs="${key}">
      <span class="opt-monogram">${fs.mono}</span>
      <strong>${fs.name}</strong>
      <span>${fs.desc}</span>
      <em>${key}</em>
    </button>`).join('');

  return `
    <div class="section-head" style="margin-top:0"><h3>Способ разметки</h3></div>
    <div class="seg" id="mode-seg">
      <button type="button" data-mode="auto" class="${c.mode === 'auto' ? 'on' : ''}">
        <strong>Автоматически</strong><span>Стереть диск и создать разделы</span>
      </button>
      <button type="button" data-mode="manual" class="${c.mode === 'manual' ? 'on' : ''}">
        <strong>Вручную</strong><span>Свои разделы через cfdisk</span>
      </button>
    </div>

    <div class="section-head"><h3>Целевой диск</h3><span class="side">${S.disks.length} найдено</span></div>
    <div class="disk-list">${disks || '<div class="empty">Диски не найдены.</div>'}</div>
    ${manual}

    <div class="section-head"><h3>Файловая система</h3></div>
    <div class="opt-grid" id="fs-grid">${fsCards}</div>

    <div class="card" style="margin-top:10px">
      <div class="row-between">
        <div class="stack">
          <strong>Шифрование диска · LUKS2</strong>
          <span>Пароль будет запрашиваться при каждой загрузке. Забытый пароль восстановить невозможно.</span>
        </div>
        <label class="toggle-card" style="padding:0;border:0;background:none;grid-template-columns:46px">
          <input type="checkbox" id="enc" ${c.encrypt ? 'checked' : ''}>
          <span class="tick"></span>
        </label>
      </div>
      ${c.encrypt ? `
        <div class="form-grid two" style="margin-top:14px">
          <label class="field"><span>Пароль шифрования</span><input id="luks" type="password" autocomplete="new-password"></label>
          <label class="field"><span>Повторите пароль</span><input id="luks2" type="password" autocomplete="new-password"></label>
        </div>` : ''}
    </div>

    <div class="notice warn">
      <div><b>${c.mode === 'manual' ? 'Выбранные разделы будут отформатированы.' : 'Диск будет полностью очищен.'}</b>
      <span>${disk ? `Цель: ${esc(disk.path)} · ${fmtSize(disk.size)}${disk.model ? ' · ' + esc(disk.model) : ''}` : 'Диск не выбран.'}</span></div>
    </div>`;
}

async function refreshDisks() {
  try {
    const data = await api('/api/disks');
    S.disks = data.disks || [];
    if (!S.disks.some((d) => d.path === S.cfg.disk && !d.live)) {
      const first = S.disks.find((d) => !d.live);
      S.cfg.disk = first ? first.path : '';
      S.cfg.boot_part = '';
      S.cfg.root_part = '';
    }
    if (S.cfg.mode === 'manual') pickPartitions();
    if (S.step === 2) renderStage();
  } catch (err) {
    toast(err.message, 'err');
  }
}

async function openPartitionEditor() {
  const disk = selectedDisk();
  if (!disk) { toast('Сначала выберите диск.', 'err'); return; }
  try {
    await api('/api/partition/editor', { method: 'POST', body: JSON.stringify({ disk: disk.path }) });
    toast('Редактор разделов открыт. Закройте cfdisk, чтобы вернуться.', 'ok');
    S.diskEditorSeen = false;
    let ticks = 0;
    const timer = setInterval(async () => {
      ticks += 1;
      try {
        const status = await api('/api/partition/status');
        if (status.running) S.diskEditorSeen = true;
        if ((S.diskEditorSeen && !status.running) || ticks > 900) {
          clearInterval(timer);
          await refreshDisks();
          toast('Список разделов обновлён.', 'ok');
        }
      } catch (_) {
        if (ticks > 6) clearInterval(timer);
      }
    }, 1000);
  } catch (err) {
    toast(err.message, 'err');
  }
}

/* ------------------------------------------------------------
   Шаг 3 — система
   ------------------------------------------------------------ */

function renderSystem() {
  const c = S.cfg;
  const tz = ((S.system && S.system.timezones) || []);
  const keymaps = ((S.system && S.system.keymaps) || []);
  return `
    <div class="card">
      <div class="form-grid two">
        <label class="field"><span>Имя компьютера</span>
          <input id="hostname" spellcheck="false" autocomplete="off" placeholder="nightlinux">
        </label>
        <label class="field"><span>Часовой пояс</span>
          <input id="timezone" list="tz-list" spellcheck="false" autocomplete="off" placeholder="Europe/Moscow">
          <datalist id="tz-list">${tz.map((z) => `<option value="${esc(z)}"></option>`).join('')}</datalist>
        </label>
        <label class="field"><span>Имя пользователя</span>
          <input id="username" spellcheck="false" autocomplete="off" placeholder="user">
        </label>
        <label class="field"><span>Раскладка клавиатуры</span>
          <input id="keymap" list="km-list" spellcheck="false" autocomplete="off" placeholder="us">
          <datalist id="km-list">${keymaps.map((k) => `<option value="${esc(k)}"></option>`).join('')}</datalist>
        </label>
        <label class="field"><span>Пароль пользователя</span>
          <input id="password" type="password" autocomplete="new-password">
        </label>
        <label class="field"><span>Повторите пароль</span>
          <input id="password2" type="password" autocomplete="new-password">
        </label>
        <label class="field"><span>Пароль root <em>(необязательно)</em></span>
          <input id="root_password" type="password" autocomplete="new-password">
        </label>
        <label class="field"><span>Язык системы</span>
          <select id="locale">${LOCALES.map(([code, label]) => `<option value="${code}">${label}</option>`).join('')}</select>
        </label>
      </div>
    </div>
    <div class="notice info">
      <div><b>Пользователь будет добавлен в группу wheel.</b>
      <span>Он сможет выполнять команды через sudo. Если оставить пароль root пустым, он будет совпадать с паролем пользователя.</span></div>
    </div>
    <div class="notice warn">
      <div><b>Пароль шифрования не хранится в системе.</b>
      <span>Запишите его. При утере доступ к данным будет невозможен.</span></div>
    </div>`;
}

/* ------------------------------------------------------------
   Шаг 4 — рабочий стол
   ------------------------------------------------------------ */

function renderDesktop() {
  const c = S.cfg;
  const isUefi = S.system ? S.system.uefi : true;
  const desks = Object.entries(DESKTOPS).map(([key, d]) => `
    <button type="button" class="opt ${c.desktop === key ? 'sel' : ''}" data-desktop="${key}">
      <span class="opt-monogram">${d.mono}</span>
      <strong>${d.name}</strong>
      <span>${d.desc}</span>
      <em>${d.tag}</em>
    </button>`).join('');
  const kernels = Object.entries(KERNELS).map(([key, k]) => `
    <button type="button" class="opt ${c.kernel === key ? 'sel' : ''}" data-kernel="${key}">
      <span class="opt-monogram">${k.mono}</span>
      <strong>${k.name}</strong>
      <span>${k.desc}</span>
      <em>${key}</em>
    </button>`).join('');
  return `
    <div class="section-head" style="margin-top:0"><h3>Рабочий стол</h3><span class="side">можно изменить позже</span></div>
    <div class="opt-grid" id="desk-grid">${desks}</div>

    <div class="section-head"><h3>Ядро</h3></div>
    <div class="opt-grid" id="kernel-grid">${kernels}</div>

    <div class="section-head"><h3>Загрузчик</h3></div>
    <div class="opt-grid" id="boot-grid">
      <button type="button" class="opt ${c.bootloader === 'systemd-boot' ? 'sel' : ''} ${isUefi ? '' : 'disabled'}" data-boot="systemd-boot" ${isUefi ? '' : 'disabled'}>
        <span class="opt-monogram">sd</span>
        <strong>systemd-boot</strong>
        <span>Простой загрузчик для UEFI. Рекомендуется.</span>
        <em>${isUefi ? 'UEFI' : 'только UEFI'}</em>
      </button>
      <button type="button" class="opt ${c.bootloader === 'grub' ? 'sel' : ''}" data-boot="grub">
        <span class="opt-monogram">gr</span>
        <strong>GRUB</strong>
        <span>Работает и на UEFI, и на BIOS. Больше возможностей.</span>
        <em>UEFI + BIOS</em>
      </button>
    </div>
    ${isUefi ? '' : `<div class="notice info"><div><b>Система загружена в режиме BIOS.</b><span>Будет использован GRUB. systemd-boot требует UEFI.</span></div></div>`}
    <div class="notice info">
      <div><b>Размер установки.</b><span>KDE Plasma или GNOME — около 2–4 ГБ, Xfce — меньше. Точный размер зависит от дополнительных программ.</span></div>
    </div>`;
}

/* ------------------------------------------------------------
   Шаг 5 — дополнительно
   ------------------------------------------------------------ */

function renderExtras() {
  const c = S.cfg;
  const extra = (c.extra_packages || []).join(' ');
  const browsers = Object.entries(BROWSERS).map(([key, b]) => `
    <button type="button" class="opt ${c.browser === key ? 'sel' : ''}" data-browser="${key}">
      <span class="opt-monogram">${b.mono}</span>
      <strong>${b.name}</strong>
      <span>${b.desc}</span>
      <em>${key === 'none' ? 'без пакета' : key}</em>
    </button>`).join('');
  return `
    <div class="toggle-list">
      <label class="toggle-card">
        <input type="checkbox" id="opt-steam" ${c.steam ? 'checked' : ''}>
        <span class="tick"></span>
        <span class="toggle-text"><strong>Steam</strong><span>Игры, Proton и библиотека Steam. Автоматически включает репозиторий multilib.</span></span>
      </label>
      <label class="toggle-card">
        <input type="checkbox" id="opt-flatpak" ${c.flatpak ? 'checked' : ''}>
        <span class="tick"></span>
        <span class="toggle-text"><strong>Flatpak + Flathub</strong><span>Удобный способ ставить приложения из песочницы. Нужен для Sober.</span></span>
      </label>
      <label class="toggle-card">
        <input type="checkbox" id="opt-sober" ${c.sober ? 'checked' : ''}>
        <span class="tick"></span>
        <span class="toggle-text"><strong>Roblox · Sober</strong><span>Неофициальный клиент Roblox через Flatpak. Скачивается при установке (~1 ГБ).</span></span>
      </label>
    </div>

    <div class="section-head"><h3>Браузер</h3><span class="side">для интернета и документов</span></div>
    <div class="opt-grid" id="browser-grid">${browsers}</div>

    <div class="section-head"><h3>Пакеты из репозиториев Arch</h3><span class="side">через пробел или запятую</span></div>
    <label class="field">
      <span>Дополнительные пакеты <em>(необязательно)</em></span>
      <input id="extra-packages" spellcheck="false" autocomplete="off" placeholder="firefox htop git neofetch" value="${esc(extra)}">
    </label>
    <div class="notice info">
      <div><b>Всё можно установить позже.</b>
      <span>Например: <span class="mono">firefox</span>, <span class="mono">htop</span>, <span class="mono">git</span>, <span class="mono">vlc</span>, <span class="mono">telegram-desktop</span>.</span></div>
    </div>
    <div class="notice warn">
      <div><b>Время установки.</b><span>Steam и Sober заметно увеличивают загрузку. На медленном интернете это может занять больше часа.</span></div>
    </div>`;
}

/* ------------------------------------------------------------
   Шаг 6 — проверка
   ------------------------------------------------------------ */

function summaryRows() {
  const c = S.cfg;
  const disk = selectedDisk();
  const extras = [
    c.steam ? 'Steam' : '',
    c.flatpak ? 'Flatpak' : '',
    c.sober ? 'Sober (Roblox)' : '',
    c.browser && c.browser !== 'none' ? BROWSERS[c.browser].name : '',
    ...(c.extra_packages || []),
  ].filter(Boolean).join(', ') || 'нет';

  return [
    ['Диск', disk ? `${disk.path}${disk.model ? ' · ' + disk.model : ''}` : '—'],
    ['Разметка', c.mode === 'manual' ? `вручную · boot ${c.boot_part || '—'} · root ${c.root_part || '—'}` : 'автоматическая · весь диск'],
    ['Файловая система', FILESYSTEMS[c.filesystem].name],
    ['Шифрование', c.encrypt ? 'LUKS2' : 'нет'],
    ['Компьютер', c.hostname],
    ['Пользователь', c.username ? `${c.username} (wheel)` : '—'],
    ['Язык и раскладка', `${c.locale} · ${c.keymap}`],
    ['Часовой пояс', c.timezone],
    ['Рабочий стол', DESKTOPS[c.desktop].name],
    ['Ядро', KERNELS[c.kernel].name + ' · ' + c.kernel],
    ['Загрузчик', c.bootloader],
    ['Программы', extras],
  ];
}

function renderSummary() {
  const rows = summaryRows().map(([k, v]) => `
    <div class="kv"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('');
  return `
    <div class="summary-grid">${rows}</div>
    <label class="confirm-row">
      <input type="checkbox" id="confirm-wipe" ${S.confirmed ? 'checked' : ''}>
      <span><b>Я понимаю, что все данные на выбранном диске будут удалены без возможности восстановления.</b><br>Проверьте, что выбрали правильный диск и сохранили важные файлы.</span>
    </label>
    <div class="notice info">
      <div><b>Что произойдёт дальше.</b>
      <span>Установщик разметит диск, скачает пакеты, настроит пользователей, загрузчик и перезагрузит компьютер.</span></div>
    </div>`;
}

/* ------------------------------------------------------------
   Шаг 7 — установка
   ------------------------------------------------------------ */

function buildPayload() {
  const c = S.cfg;
  return {
    disk: c.disk,
    mode: c.mode,
    filesystem: c.filesystem,
    desktop: c.desktop,
    kernel: c.kernel,
    bootloader: c.bootloader,
    hostname: c.hostname,
    username: c.username,
    password: c.password,
    root_password: c.root_password || c.password,
    timezone: c.timezone,
    keymap: c.keymap,
    locale: c.locale,
    encrypt: c.encrypt,
    luks_password: c.encrypt ? c.luks_password : '',
    root_part: c.mode === 'manual' ? c.root_part : '',
    boot_part: c.mode === 'manual' ? c.boot_part : '',
    gaming: c.steam,
    steam: c.steam,
    flatpak: c.flatpak,
    sober: c.sober,
    browser: c.browser === 'none' ? '' : c.browser,
    extra_packages: c.extra_packages || [],
  };
}

function renderInstall() {
  const stages = INSTALL_ORDER.map((key, i) => `
    <span class="stage-pill ${i === 0 ? 'active' : ''}" data-stage="${key}"><span class="pd"></span>${INSTALL_LABELS[key]}</span>`).join('');
  return `
    <div class="install-head">
      <span class="spinner lg" id="install-spinner"></span>
      <div class="stack">
        <strong id="install-status">Подготовка…</strong>
        <span id="install-sub">Проверяю параметры и запускаю установку</span>
      </div>
    </div>
    <div class="progress"><div class="bar" id="install-bar"></div></div>
    <div class="stages" id="install-stages">${stages}</div>
    <div class="log-card" id="log-card">
      <div class="log-head"><span>Журнал установки</span><button type="button" class="btn tiny ghost" id="log-toggle">Свернуть</button></div>
      <pre id="log"></pre>
    </div>
    <div id="install-result"></div>`;
}

function appendLog(lines) {
  const pre = $('#log');
  if (!pre || !lines || !lines.length) return;
  const frag = document.createDocumentFragment();
  lines.forEach((line) => {
    const row = document.createElement('div');
    row.textContent = line;
    frag.appendChild(row);
  });
  pre.appendChild(frag);
  S.logCount += lines.length;
  while (pre.childElementCount > 5000) pre.removeChild(pre.firstChild);
  pre.scrollTop = pre.scrollHeight;
}

function setInstallProgress(step) {
  const pct = INSTALL_PCT[step] ?? 4;
  const bar = $('#install-bar');
  if (bar) bar.style.width = pct + '%';
  const idx = Math.max(0, INSTALL_ORDER.indexOf(step));
  $$('#install-stages .stage-pill').forEach((pill, i) => {
    pill.classList.toggle('done', i < idx || step === 'done');
    pill.classList.toggle('active', i === idx && step !== 'done');
  });
  const meta = INSTALL_STATUS[step] || INSTALL_STATUS.prepare;
  const status = $('#install-status');
  const sub = $('#install-sub');
  if (status) status.textContent = meta[0];
  if (sub) sub.textContent = meta[1];
}

function showInstallResult(kind, title, text, actions) {
  const box = $('#install-result');
  if (!box) return;
  const icon = kind === 'success' ? '✓' : '!';
  box.innerHTML = `
    <div class="result ${kind}">
      <div class="result-top">
        <span class="result-icon">${icon}</span>
        <div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>
      </div>
      <div class="result-actions" id="result-actions"></div>
    </div>`;
  const wrap = $('#result-actions');
  actions.forEach((a) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn ' + (a.kind || 'ghost');
    btn.textContent = a.label;
    btn.addEventListener('click', a.onClick);
    wrap.appendChild(btn);
  });
}

async function startInstall() {
  if (!S.confirmed) {
    toast('Подтвердите удаление данных на диске.', 'err');
    return;
  }
  const payload = buildPayload();
  S.logOffset = 0;
  S.logCount = 0;
  S.confirmed = false;
  go(7);
  if (S.timer) { clearInterval(S.timer); S.timer = null; }

  try {
    await api('/api/install', { method: 'POST', body: JSON.stringify(payload) });
    S.timer = setInterval(pollInstall, 900);
    pollInstall();
  } catch (err) {
    const spinner = $('#install-spinner');
    if (spinner) spinner.style.display = 'none';
    showInstallResult('error', 'Не удалось запустить установку', err.message, [
      { label: 'Вернуться к настройкам', kind: 'ghost', onClick: () => go(6) },
    ]);
  }
}

async function pollInstall() {
  if (S.polling) return;
  S.polling = true;
  try {
    const data = await api('/api/install/log?offset=' + S.logOffset);
    if (data.lines && data.lines.length) {
      appendLog(data.lines);
      S.logOffset = data.offset;
    }
    const step = data.step || 'prepare';
    setInstallProgress(step);

    if (data.error) {
      if (S.timer) { clearInterval(S.timer); S.timer = null; }
      const spinner = $('#install-spinner');
      if (spinner) spinner.style.display = 'none';
      const status = $('#install-status');
      if (status) status.textContent = 'Установка прервана';
      const sub = $('#install-sub');
      if (sub) sub.textContent = 'Исправьте проблему и попробуйте снова';
      const bar = $('#install-bar');
      if (bar) bar.style.width = '100%';
      if (!$('#install-result').childElementCount) {
        showInstallResult('error', 'Ошибка установки', data.error, [
          { label: 'Вернуться к настройкам', kind: 'ghost', onClick: () => go(6) },
        ]);
      }
      return;
    }

    if (data.done || (!data.running && step === 'done')) {
      if (S.timer) { clearInterval(S.timer); S.timer = null; }
      const spinner = $('#install-spinner');
      if (spinner) spinner.style.display = 'none';
      setInstallProgress('done');
      if (!$('#install-result').childElementCount) {
        showInstallResult('success', 'Night Linux установлена', 'Можно перезагрузить компьютер и войти в систему.', [
          { label: 'Перезагрузить', kind: 'primary', onClick: reboot },
          { label: 'Выключить', kind: 'ghost', onClick: poweroff },
        ]);
      }
    }
  } catch (_) {
    /* временная ошибка сети/сервера — продолжаем опрос */
  } finally {
    S.polling = false;
  }
}

async function reboot() {
  try {
    await api('/api/reboot', { method: 'POST' });
    toast('Перезагрузка…', 'ok');
  } catch (err) {
    toast(err.message, 'err');
  }
}

async function poweroff() {
  try {
    await api('/api/poweroff', { method: 'POST' });
    toast('Выключение…', 'ok');
  } catch (err) {
    toast(err.message, 'err');
  }
}

/* ------------------------------------------------------------
   Рендер и привязка событий
   ------------------------------------------------------------ */

const RENDER = [renderWelcome, renderNetwork, renderDisk, renderSystem, renderDesktop, renderExtras, renderSummary, renderInstall];

function bindValue(id, key, { trim = true } = {}) {
  const node = document.getElementById(id);
  if (!node) return;
  node.value = S.cfg[key] ?? '';
  const handler = () => {
    S.cfg[key] = trim ? node.value.trim() : node.value;
  };
  node.addEventListener('input', handler);
  node.addEventListener('change', handler);
}

function afterWelcome() {}

function afterNetwork() {
  const refresh = $('#net-refresh');
  if (refresh) refresh.addEventListener('click', () => refreshNetwork({ notify: true, rerender: true }));
  const rescan = $('#wifi-rescan');
  if (rescan) rescan.addEventListener('click', () => {
    S.wifiLoaded = false;
    refreshWifi({ notify: true });
  });
  $$('.wifi').forEach((btn) => {
    btn.addEventListener('click', () => openWifi(btn.dataset.ssid, btn.dataset.security));
  });
  if (!S.wifiLoaded && !S.wifiLoading) {
    setTimeout(() => refreshWifi(), 120);
  }
}

function afterDisk() {
  $$('#mode-seg button').forEach((btn) => {
    btn.addEventListener('click', () => {
      S.cfg.mode = btn.dataset.mode;
      if (S.cfg.mode === 'manual') pickPartitions();
      renderStage();
    });
  });

  $$('.disk[data-disk]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      S.cfg.disk = btn.dataset.disk;
      S.cfg.boot_part = '';
      S.cfg.root_part = '';
      if (S.cfg.mode === 'manual') pickPartitions();
      renderStage();
    });
  });

  $$('#fs-grid [data-fs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      S.cfg.filesystem = btn.dataset.fs;
      renderStage();
    });
  });

  const enc = $('#enc');
  if (enc) enc.addEventListener('change', () => {
    S.cfg.encrypt = enc.checked;
    renderStage();
  });

  bindValue('luks', 'luks_password', { trim: false });
  bindValue('luks2', 'luks_password2', { trim: false });

  const boot = $('#boot-part');
  if (boot) boot.addEventListener('change', () => { S.cfg.boot_part = boot.value; });
  const root = $('#root-part');
  if (root) root.addEventListener('change', () => { S.cfg.root_part = root.value; });

  const edit = $('#edit-parts');
  if (edit) edit.addEventListener('click', openPartitionEditor);
  const refresh = $('#refresh-disks');
  if (refresh) refresh.addEventListener('click', refreshDisks);
}

function afterSystem() {
  bindValue('hostname', 'hostname');
  bindValue('timezone', 'timezone');
  bindValue('username', 'username');
  bindValue('keymap', 'keymap');
  bindValue('password', 'password', { trim: false });
  bindValue('password2', 'password2', { trim: false });
  bindValue('root_password', 'root_password', { trim: false });

  const locale = $('#locale');
  if (locale) {
    locale.value = S.cfg.locale;
    locale.addEventListener('change', () => { S.cfg.locale = locale.value; });
  }
}

function afterDesktop() {
  $$('#desk-grid [data-desktop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      S.cfg.desktop = btn.dataset.desktop;
      renderStage();
    });
  });
  $$('#kernel-grid [data-kernel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      S.cfg.kernel = btn.dataset.kernel;
      renderStage();
    });
  });
  $$('#boot-grid [data-boot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      S.cfg.bootloader = btn.dataset.boot;
      renderStage();
    });
  });
}

function afterExtras() {
  $$('#browser-grid [data-browser]').forEach((btn) => {
    btn.addEventListener('click', () => {
      S.cfg.browser = btn.dataset.browser;
      renderStage();
    });
  });
  const steam = $('#opt-steam');
  if (steam) steam.addEventListener('change', () => { S.cfg.steam = steam.checked; });
  const flatpak = $('#opt-flatpak');
  if (flatpak) flatpak.addEventListener('change', () => { S.cfg.flatpak = flatpak.checked; });
  const sober = $('#opt-sober');
  if (sober) sober.addEventListener('change', () => {
    S.cfg.sober = sober.checked;
    if (sober.checked && !S.cfg.flatpak) {
      S.cfg.flatpak = true;
      const fp = $('#opt-flatpak');
      if (fp) fp.checked = true;
    }
  });
  const extra = $('#extra-packages');
  if (extra) {
    extra.value = (S.cfg.extra_packages || []).join(' ');
    extra.addEventListener('input', () => {
      S.cfg.extra_packages = extra.value.split(/[\s,]+/).map((p) => p.trim()).filter(Boolean).slice(0, 100);
    });
  }
}

function afterSummary() {
  const check = $('#confirm-wipe');
  if (check) {
    check.checked = S.confirmed;
    check.addEventListener('change', () => {
      S.confirmed = check.checked;
      const next = $('#next');
      if (next) next.disabled = !S.confirmed;
    });
  }
}

function afterInstall() {
  const toggle = $('#log-toggle');
  if (toggle) toggle.addEventListener('click', () => {
    const card = $('#log-card');
    if (!card) return;
    card.classList.toggle('collapsed');
    toggle.textContent = card.classList.contains('collapsed') ? 'Развернуть' : 'Свернуть';
  });
}

const AFTER = [afterWelcome, afterNetwork, afterDisk, afterSystem, afterDesktop, afterExtras, afterSummary, afterInstall];

function renderStage() {
  const meta = STEP_META[S.step];
  $('#eyebrow').textContent = `Шаг ${S.step + 1} из ${STEP_META.length}`;
  $('#title').textContent = meta.title;
  $('#subtitle').textContent = meta.sub;
  const screen = $('#screen');
  screen.innerHTML = RENDER[S.step]();
  if (AFTER[S.step]) AFTER[S.step]();
}

/* ------------------------------------------------------------
   Запуск
   ------------------------------------------------------------ */

async function boot() {
  $('#back').addEventListener('click', () => {
    if (S.step > 0 && S.step < 7) go(S.step - 1);
  });
  $('#next').addEventListener('click', onNext);
  $('#modal-backdrop').addEventListener('click', (e) => {
    if (e.target === $('#modal-backdrop')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  renderRail();
  renderChips();

  try {
    const [system, disks, network] = await Promise.all([
      api('/api/system'),
      api('/api/disks'),
      api('/api/network'),
    ]);
    S.system = system;
    S.disks = disks.disks || [];
    S.network = network;

    S.cfg.bootloader = system.uefi ? 'systemd-boot' : 'grub';
    const first = S.disks.find((d) => !d.live);
    if (first) S.cfg.disk = first.path;
    if (system.timezone) S.cfg.timezone = system.timezone;

    renderChips();
    go(0);

    setInterval(() => refreshNetwork(), 15000);
  } catch (err) {
    $('#eyebrow').textContent = 'Ошибка';
    $('#title').textContent = 'Установщик недоступен';
    $('#subtitle').textContent = 'Не удалось связаться с внутренним сервисом установщика.';
    $('#screen').innerHTML = `
      <div class="notice danger">
        <div><b>Нет связи с archgui-server.</b><span>${esc(err.message)}</span></div>
      </div>
      <div style="margin-top:16px">
        <button type="button" class="btn primary" id="retry-boot">Повторить</button>
      </div>`;
    const retry = $('#retry-boot');
    if (retry) retry.addEventListener('click', () => location.reload());
    $('#stage-foot').classList.add('hidden');
  }
}

boot();
