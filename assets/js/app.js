/* 身後事通 — vanilla JS, no build step. All data from data/*.json. */
(function () {
  'use strict';

  var KEY = { checks: 'hkapg.checks', scenario: 'hkapg.scenario', origin: 'hkapg.origin', custom: 'hkapg.customOrigin', theme: 'hkapg.theme', palette: 'hkapg.palette' };
  // Colour palettes: swatch = [light accent, dark accent], tc = theme-color [light, dark]
  var PALETTES = [
    { id: 'a', name: '石板灰藍', sw: ['#46606b', '#9fb8c2'], tc: ['#5b6b73', '#1d2427'] },
    { id: 'b', name: '墨黑素白', sw: ['#333333', '#d0d0d0'], tc: ['#333333', '#1c1c1c'] },
    { id: 'c', name: '檀木暖褐', sw: ['#6b5444', '#d2b8a0'], tc: ['#6b5444', '#241f1b'] },
    { id: 'd', name: '松柏墨綠', sw: ['#3f5a4c', '#a3c2b0'], tc: ['#3f5a4c', '#1d2520'] },
    { id: 'e', name: '鈦金屬', sw: ['#58554f', '#cdc8bf'], tc: ['#58554f', '#0a0a0a'] },
    { id: 'f', name: '午夜', sw: ['#2e3a4b', '#b4c0d3'], tc: ['#2e3a4b', '#0b0d12'] }
  ];
  function findPalette(id) { return PALETTES.filter(function (x) { return x.id === id; })[0] || PALETTES[0]; }
  function applyPalette(id) {
    var pal = findPalette(id), root = document.documentElement;
    if (pal.id === 'a') delete root.dataset.palette; else root.dataset.palette = pal.id;
    var m = document.querySelectorAll('meta[name="theme-color"]');
    if (m.length === 2) { m[0].setAttribute('content', pal.tc[0]); m[1].setAttribute('content', pal.tc[1]); }
  }
  function applyMode(mode) {
    var root = document.documentElement;
    if (mode === 'light' || mode === 'dark') root.dataset.theme = mode; else { delete root.dataset.theme; mode = 'auto'; }
    save(KEY.theme, mode);
  }
  var D = { steps: null, places: null, sources: null };
  var app = document.getElementById('app');

  // ---------- storage (always guarded) ----------
  function load(k, def) { try { var v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode or quota: ignore */ } }

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function copy(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(okMsg || '已複製'); } catch (e) { toast('未能複製，請手動選取'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { toast(okMsg || '已複製'); }, fallback);
    else fallback();
  }
  function fmtTel(n) { return n.length === 8 ? n.slice(0, 4) + ' ' + n.slice(4) : n; }
  function daysSince(iso) { var t = Date.parse(iso + 'T00:00:00+08:00'); return isNaN(t) ? 9999 : Math.floor((Date.now() - t) / 864e5); }

  function sourcesHtml(ids, verifiedAt, heading, bare) {
    if (!ids || !ids.length) return '';
    var li = ids.map(function (id) {
      var s = D.sources[id];
      if (!s) return '<li>來源：待核實</li>';
      var old = daysSince(s.verifiedAt) > 90 ? ' <span class="badge">超過 90 日未核實</span>' : '';
      var label = esc(s.org) + '：' + esc(s.title);
      return '<li>' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + label + '</a>' : label) +
        '<br><span class="small">核實日期：' + esc(s.verifiedAt) + '</span>' + old + '</li>';
    }).join('');
    if (bare) return '<div class="sources bare"><ul>' + li + '</ul></div>';
    return '<div class="sources"><strong>' + (heading || '官方參考') + '</strong>' + (verifiedAt ? '（本項核實日期：' + esc(verifiedAt) + '）' : '') + '<ul>' + li + '</ul></div>';
  }
  // Long FAQ answers keep their figures and sources in a nested fold
  function faqFoldHtml(f) {
    var x = f.fold;
    return '<details class="src-fold"><summary><span class="t">' + esc(x.title) + '<span class="src-n">' + f.sources.length + ' 項來源・核實日期 ' + esc(f.verifiedAt) + '</span></span></summary><div>' +
      x.tables.map(function (t) {
        return '<table class="docs faq-num"><caption>' + esc(t.caption) + '</caption><thead><tr>' + t.head.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          t.rows.map(function (r) { return '<tr>' + r.map(function (c, n) { return n ? '<td>' + esc(c) + '</td>' : '<th scope="row">' + esc(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
      }).join('') +
      '<ul class="faq-notes">' + x.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' + sourcesHtml(f.sources) + '</div></details>';
  }
  function statusBadge(st) {
    if (st === 'pending') return '<span class="badge">待核實</span>';
    if (st === 'community') return '<span class="badge">待核實・坊間說法</span>';
    if (st === 'conflict') return '<span class="badge">說法不一</span>';
    if (st === 'partial') return '<span class="badge">部分待核實</span>';
    return '';
  }

  // ---------- checklist ----------
  var checks = load(KEY.checks, {});
  function allItems() { var a = []; D.steps.phases.forEach(function (p) { p.items.forEach(function (i) { a.push(i); }); }); return a; }
  function visible(item, sc) { return sc === 'all' || !item.scenarios || item.scenarios.indexOf(sc) !== -1; }

  // ---------- views ----------
  function homeNextHtml() {
    var death = deathDate();
    if (!death) return '<a class="card home-next empty" href="#/steps?dl=1"><span>重要日子</span><strong>輸入離世日期，計算各項限期</strong></a>';
    var rows = D.steps.deadlines.items.map(function (x) { return dlCalc(x, death); })
      .filter(function (r) { return r.left >= 0 && !r.x.start; }).sort(function (a, b) { return a.due - b.due; });
    if (!rows.length) return '<a class="card home-next" href="#/steps?dl=1"><span>重要日子</span><strong>列出的限期已全部過去</strong></a>';
    var r = rows[0], y = r.due.getFullYear() !== todayDate().getFullYear();
    return '<a class="card home-next" href="#/steps?dl=1"><span>下一個限期</span>' +
      '<strong>' + md(r.due, y) + '（' + wd(r.due) + '）</strong>' + esc(r.x.label) +
      ' <span class="dl-chip ' + rowClass(r) + '">' + leftText(r) + '</span>' +
      (rows.length > 1 ? '<em>其後還有 ' + (rows.length - 1) + ' 項，查看全部</em>' : '<em>查看全部</em>') + '</a>';
  }
  function viewHome() {
    var sc = D.steps.meta.scenarios;
    var total = allItems().length, done = allItems().filter(function (i) { return checks[i.id]; }).length;
    return '' +
      '<section class="card"><h1>身後事要辦的事，按時間一步步來</h1>' +
      '<p>親人離世後，需要辦理的手續不少。這裏按時間把主要步驟列出，每項附官方參考連結，可逐項剔選，進度只會儲存在這部手機。</p>' +
      '<p class="muted">已完成 ' + done + ' ／ ' + total + ' 項</p>' +
      '<div class="btn-row"><a class="btn" href="#/steps">開始查看步驟</a><a class="btn secondary" href="#/places">地點及交通</a></div></section>' +
      homeNextHtml() +
      '<section><h2>先選擇情況</h2><div class="grid-links">' +
      sc.map(function (s) { return '<a href="#/steps?s=' + s.id + '"><strong>' + esc(s.label) + '</strong><span>只顯示相關步驟</span></a>'; }).join('') +
      '<a href="#/more/docs"><strong>文件總清單</strong><span>要預備的證明書及表格</span></a></div></section>' +
      '<section class="card" style="margin-top:14px"><h2>最重要的三件事</h2><ul>' +
      '<li>自然死亡須在 <strong>14 日內</strong>辦理死亡登記（不是 24 小時）。</li>' +
      '<li>星期日及公眾假期只可到<a href="#/place/immd-gro">金鐘生死登記總處</a>辦理（上午 10:00–12:30）。</li>' +
      '<li>火葬或埋葬必須經由持牌殮葬商承辦。</li></ul>' +
      '<p class="small muted">來源：入境事務處、食物環境衞生署（詳見各步驟）。</p></section>';
  }

  function viewSteps(params) {
    var scId = params.s || load(KEY.scenario, 'all');
    if (params.s) save(KEY.scenario, scId);
    if (params.dl) save(KEY.dlOpen, true);
    var scs = [{ id: 'all', label: '全部情況', short: '全部' }].concat(D.steps.meta.scenarios);
    var html = '<h1>步驟時間線</h1>' + dlCardHtml() + '<p class="scf-h" id="scfH">離世情況</p><div class="scf" role="group" aria-labelledby="scfH">' +
      scs.map(function (s) { return '<button type="button" data-sc="' + s.id + '" aria-pressed="' + (s.id === scId) + '" aria-label="' + esc(s.label) + '">' + esc(s.short || s.label) + '</button>'; }).join('') +
      '</div><div class="btn-row"><button type="button" class="btn secondary" data-act="expand">全部展開</button><button type="button" class="btn secondary" data-act="print">列印</button><button type="button" class="btn secondary" data-act="reset">清除剔選</button></div>' +
      '<ol class="timeline">';
    D.steps.phases.forEach(function (p) {
      var items = p.items.filter(function (i) { return visible(i, scId); });
      if (!items.length) return;
      var d = items.filter(function (i) { return checks[i.id]; }).length;
      html += '<li class="phase" id="phase-' + p.id + '"><div class="phase-head"><h2>' + esc(p.title) + '</h2><span class="phase-window">' + esc(p.window) + '</span></div>' +
        '<div class="progress" role="progressbar" aria-label="' + esc(p.title) + ' 完成進度" aria-valuemin="0" aria-valuemax="' + items.length + '" aria-valuenow="' + d + '"><span style="width:' + (100 * d / items.length) + '%"></span></div>' +
        items.map(itemHtml).join('') + '</li>';
    });
    return html + '</ol>';
  }

  function itemHtml(i) {
    var done = !!checks[i.id];
    var scLabels = (i.scenarios || []).map(function (id) { var s = D.steps.meta.scenarios.filter(function (x) { return x.id === id; })[0]; return s ? '<span class="tag">' + esc(s.label) + '</span>' : ''; }).join('');
    return '<div class="item' + (done ? ' done' : '') + '" id="item-' + i.id + '"><div class="item-row">' +
      '<label class="check"><input type="checkbox" data-check="' + i.id + '"' + (done ? ' checked' : '') + ' aria-label="標示已完成：' + esc(i.title) + '"></label>' +
      '<details><summary><span class="t">' + esc(i.title) + ' ' + statusBadge(i.status) + (dlFor(i.id) ? '<span class="dl-slot" data-dl="' + i.id + '">' + chipHtml(i.id) + '</span>' : '') + '</span></summary><div class="item-body">' +
      (scLabels ? '<div class="tags">' + scLabels + '</div>' : '') +
      '<p>' + esc(i.text) + '</p>' +
      (i.points && i.points.length ? '<ul>' + i.points.map(function (pt) { return '<li>' + esc(pt) + '</li>'; }).join('') + '</ul>' : '') +
      (i.pendingNote ? '<p class="notice small">待核實：' + esc(i.pendingNote) + '</p>' : '') +
      sourcesHtml(i.sources, i.verifiedAt) + '</div></details></div></div>';
  }

  // ---------- deadlines from the date of death (stored on this device only) ----------
  KEY.death = 'hkapg.deathDate'; KEY.dlOpen = 'hkapg.dlOpen';
  var WD = '日一二三四五六';
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseYmd(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 ? d : null;
  }
  function todayDate() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  // Cap 1 s.71: the day of death is excluded; a month is a calendar month (clamped to month end)
  function addPeriod(base, n, unit) {
    if (unit === 'm') {
      var y = base.getFullYear(), m = base.getMonth() + n, last = new Date(y, m + 1, 0).getDate();
      return new Date(y, m, Math.min(base.getDate(), last));
    }
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
  }
  function isHoliday(d) { return d.getDay() === 0 || D.steps.deadlines.holidays.indexOf(ymd(d)) >= 0; }
  function holidayKnown(d) { var v = ymd(d), L = D.steps.deadlines; return v >= L.holidaysFrom && v <= L.holidaysTo; }
  function md(d, withYear) { return (withYear ? d.getFullYear() + '年' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
  function wd(d) { return '星期' + WD[d.getDay()]; }
  // Day stem-branch: unbroken 60-day cycle; 1970-01-01 was 辛巳 (index 17). Checked against GB/T 33661-2017 anchors and a 2026-27 almanac.
  var GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  function dayGanzhi(d) {
    var i = ((Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + 17) % 60 + 60) % 60;
    return GAN.charAt(i % 10) + ZHI.charAt(i % 12);
  }
  function gzText(d) { return d ? md(d, true) + '（' + wd(d) + '）：' + dayGanzhi(d) + '日' : '未輸入'; }
  function gzToolHtml() {
    var death = deathDate();
    return '<div class="gz"><div class="dl-row"><label for="gzDate">離世日期</label>' +
      '<input type="date" id="gzDate" class="date-in" max="' + ymd(todayDate()) + '" value="' + (death ? ymd(death) : '') + '"></div>' +
      '<p class="gz-out" id="gzOut" aria-live="polite">' + esc(gzText(death)) + '</p>' +
      '<p class="small muted">與「步驟」頁的離世日期共用，只存於本機，不會上傳。</p></div>';
  }
  function deathDate() { return parseYmd(load(KEY.death, '')); }
  function dlFor(id) { return D.steps.deadlines.items.filter(function (x) { return x.step === id; })[0]; }
  function dlCalc(x, death) {
    var due = addPeriod(death, x.n, x.unit), ext = null, unknown = false;
    if (x.law) {
      var e = due; while (isHoliday(e)) e = addPeriod(e, 1, 'd');
      if (+e !== +due) ext = e;
      unknown = !holidayKnown(due) || (ext && !holidayKnown(ext));
    }
    return { x: x, due: due, ext: ext, unknown: unknown, left: Math.round((due - todayDate()) / 864e5) };
  }
  function leftText(r) {
    if (r.x.start) return r.left > 0 ? r.left + ' 日後' : r.left === 0 ? '今日開始' : '已開始';
    return r.left > 0 ? '尚餘 ' + r.left + ' 日' : r.left === 0 ? '今日到期' : '已過';
  }
  function rowClass(r) { return r.left < 0 ? 'past' : r.left <= 7 ? 'soon' : ''; }
  function chipHtml(id) {
    var death = deathDate(), x = dlFor(id); if (!death || !x) return '';
    var r = dlCalc(x, death), y = r.due.getFullYear() !== todayDate().getFullYear();
    return '<span class="dl-chip ' + rowClass(r) + '">' + (x.start ? '開始收費 ' : '限期 ') + md(r.due, y) + '（' + wd(r.due) + '）・' + leftText(r) + '</span>';
  }
  function dlRowsHtml(death) {
    var ty = todayDate().getFullYear();
    return '<ul class="dl-list">' + D.steps.deadlines.items.map(function (x) { return dlCalc(x, death); })
      .sort(function (a, b) { return a.due - b.due; }).map(function (r) {
        var x = r.x;
        return '<li class="' + rowClass(r) + '"><details class="dl-it"><summary>' +
          '<span class="dl-d">' + md(r.due) + '<small>' + (r.due.getFullYear() !== ty ? r.due.getFullYear() + '・' : '') + wd(r.due) + '</small></span>' +
          '<span class="dl-t">' + esc(x.label) + '</span><span class="dl-n">' + leftText(r) + '</span></summary>' +
          '<div class="dl-more"><p>' + esc(x.basis) + '</p>' +
          (r.ext ? '<p>最後一天是公眾假日，按法例可順延至 ' + md(r.ext, r.ext.getFullYear() !== ty) + '（' + wd(r.ext) + '）。建議在原定日子前辦妥。</p>' : '') +
          (r.unknown ? '<p>未有該年公眾假期資料，只按星期日計算順延。</p>' : '') +
          (x.law || x.start ? '' : '<p>部門未有說明計法及遇假日的安排，請向有關部門確認。</p>') +
          '<button type="button" class="link-btn" data-goto="' + x.step + '">前往步驟</button></div></details></li>';
      }).join('') + '</ul>';
  }
  function dlSubText(death) {
    if (!death) return '輸入離世日期，計算各項限期';
    var next = D.steps.deadlines.items.map(function (x) { return dlCalc(x, death); })
      .filter(function (r) { return r.left >= 0 && !r.x.start; }).sort(function (a, b) { return a.due - b.due; })[0];
    return next ? '下一個：' + md(next.due) + '（' + wd(next.due) + '）' + next.x.label : '列出的限期已全部過去';
  }
  function dlCardHtml() {
    var death = deathDate(), L = D.steps.deadlines, open = load(KEY.dlOpen, true);
    return '<details class="dl" id="dl"' + (open ? ' open' : '') + '><summary><span class="t">重要日子<span class="dl-sub" id="dlSub">' + esc(dlSubText(death)) + '</span></span></summary>' +
      '<div class="dl-body"><div class="dl-row"><label for="deathDate">離世日期</label>' +
      '<input type="date" id="deathDate" max="' + ymd(todayDate()) + '" value="' + (death ? ymd(death) : '') + '">' +
      '<span class="dl-wd" id="dlWd">' + (death ? wd(death) : '') + '</span>' +
      '<button type="button" class="btn secondary dl-clear" data-act="dlclear"' + (death ? '' : ' hidden') + '>清除</button></div>' +
      '<div id="dlList">' + (death ? dlRowsHtml(death) + icsHtml(death) : '') + '</div>' +
      '<details class="dl-rule"><summary>計法及注意事項</summary><div class="dl-more"><p>' + esc(L.rule) + '</p>' + sourcesHtml(L.sources, L.verifiedAt) + '</div></details>' +
      '<p class="small muted">離世日期只存於本機，不會上傳。日子僅供參考，以有關部門通知為準。</p></div></details>';
  }
  function dlRefresh() {
    var death = deathDate(), g = function (id) { return document.getElementById(id); };
    if (!g('dl')) return;
    g('dlSub').textContent = dlSubText(death);
    g('dlWd').textContent = death ? wd(death) : '';
    g('dlList').innerHTML = death ? dlRowsHtml(death) + icsHtml(death) : '';
    app.querySelector('[data-act="dlclear"]').hidden = !death;
    app.querySelectorAll('.dl-slot').forEach(function (el) { el.innerHTML = chipHtml(el.dataset.dl); });
  }
  // Calendar file (.ics): built on this device only; all-day events with a reminder at 09:00 the day before
  function icsEsc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function icsFold(line) {
    var out = [], cur = '', n = 0, lim = 75;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i], c = ch.charCodeAt(0);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < line.length) { ch += line[++i]; }
      var b = unescape(encodeURIComponent(ch)).length;
      if (n + b > lim) { out.push(cur); cur = ' '; n = 1; lim = 75; }
      cur += ch; n += b;
    }
    out.push(cur); return out.join('\r\n');
  }
  function icsText(death) {
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var base = location.href.split('#')[0];
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//hk-after-passing-guide//key-dates//ZH-HK', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc('身後事通・重要日子')];
    var rows = D.steps.deadlines.items.map(function (x) { return dlCalc(x, death); }).filter(function (r) { return r.left >= 0; });
    rows.forEach(function (r) {
      var x = r.x, d = ymd(r.due).replace(/-/g, ''), e = ymd(addPeriod(r.due, 1, 'd')).replace(/-/g, '');
      var title = (x.start ? '' : '限期：') + x.label;
      var desc = x.basis +
        (r.ext ? ' 最後一天是公眾假日，按法例可順延至 ' + md(r.ext, true) + '（' + wd(r.ext) + '）。建議在原定日子前辦妥。' : '') +
        (x.law || x.start ? '' : ' 部門未有說明計法及遇假日的安排，請向有關部門確認。') +
        (x.start ? '' : ' 計法：離世當日不計。') + ' 日子僅供參考，以有關部門通知為準；資料僅供參考，不構成法律意見。';
      L.push('BEGIN:VEVENT', 'UID:' + x.step + '-' + d + '@hk-after-passing-guide', 'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + e, 'SUMMARY:' + icsEsc(title), 'DESCRIPTION:' + icsEsc(desc),
        'URL:' + base + '#/steps?open=' + x.step, 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(title), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return { text: L.map(icsFold).join('\r\n') + '\r\n', count: rows.length };
  }
  function downloadIcs() {
    var death = deathDate(); if (!death) return;
    var r = icsText(death); if (!r.count) { toast('沒有未過期的限期'); return; }
    var url = URL.createObjectURL(new Blob([r.text], { type: 'text/calendar;charset=utf-8' }));
    var a = document.createElement('a'); a.href = url; a.download = 'key-dates.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('已產生日曆檔（' + r.count + ' 項），請開啟以加入日曆');
  }
  function icsHtml(death) {
    var n = D.steps.deadlines.items.filter(function (x) { return dlCalc(x, death).left >= 0; }).length;
    if (!n) return '';
    return '<div class="dl-ics"><button type="button" class="btn secondary" data-act="ics">加入手機日曆（' + n + ' 項）</button>' +
      '<p class="small muted">下載 .ics 日曆檔，只包括未過期的限期，會在前一日上午 9 時提醒。檔案在本機產生，不經任何伺服器。</p></div>';
  }
  function setDeathDate(v) {
    if (v) save(KEY.death, v); else { try { localStorage.removeItem(KEY.death); } catch (e) { /* ignore */ } }
    dlRefresh();
    var gi = document.getElementById('gzDate'), go = document.getElementById('gzOut'), dd = deathDate();
    if (gi) gi.value = dd ? ymd(dd) : '';
    if (go) go.textContent = gzText(dd);
  }

  function originQuery() {
    var id = load(KEY.origin, 'tmh');
    if (id === 'custom') return load(KEY.custom, '');
    var o = D.places.origins.filter(function (x) { return x.id === id; })[0];
    return o ? o.query : '';
  }
  function originPicker() {
    var cur = load(KEY.origin, 'tmh');
    return '<div class="card"><div class="field"><label for="origin">出發點</label><select id="origin">' +
      D.places.origins.map(function (o) { return '<option value="' + o.id + '"' + (o.id === cur ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') +
      '</select></div><div class="field" id="customWrap"' + (cur === 'custom' ? '' : ' hidden') + '><label for="customOrigin">自選出發點（地址或地點名稱；留空則用目前位置）</label>' +
      '<input type="text" id="customOrigin" value="' + esc(load(KEY.custom, '')) + '" autocomplete="off"></div></div>';
  }
  function dirUrl(dest) {
    var o = originQuery();
    return 'https://www.google.com/maps/dir/?api=1' + (o ? '&origin=' + encodeURIComponent(o) : '') + '&destination=' + encodeURIComponent(dest) + '&travelmode=transit';
  }
  function mapUrl(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }

  function viewPlaces() {
    var html = '<h1>地點及交通</h1>' + originPicker() + '<p class="muted small">' + esc(D.places.notes.bus) + '</p>';
    D.places.groups.forEach(function (g) {
      var ps = D.places.places.filter(function (p) { return p.group === g.id; });
      if (!ps.length) return;
      html += '<h2>' + esc(g.title) + '</h2><ul class="place-list">' + ps.map(function (p) {
        return '<li><a href="#/place/' + p.id + '">' + esc(p.name) + '</a></li>';
      }).join('') + '</ul>';
    });
    return html;
  }

  function viewPlace(id) {
    var p = D.places.places.filter(function (x) { return x.id === id; })[0];
    if (!p) return '<p>找不到此地點。</p><a href="#/places">返回地點列表</a>';
    var t = p.transport || {};
    var tr = [['港鐵', t.mtr], ['輕鐵', t.lrt], ['巴士', t.bus], ['專線小巴', t.minibus]].filter(function (x) { return x[1] && x[1].length; });
    var addrPending = p.addrStatus === 'pending';
    return '<p><a href="#/places">‹ 地點列表</a></p><h1>' + esc(p.name) + '</h1><p class="addr-en" lang="en">' + esc(p.nameEn) + '</p>' +
      originPicker() +
      '<div class="btn-row"><a class="btn" id="dirBtn" href="' + esc(dirUrl(p.mapQuery)) + '" target="_blank" rel="noopener">開啟公共交通路線</a>' +
      '<a class="btn secondary" href="' + esc(mapUrl(p.mapQuery)) + '" target="_blank" rel="noopener">在地圖顯示</a>' +
      '<button type="button" class="btn secondary" data-copy="' + esc(p.addrZh) + '">複製地址</button></div>' +
      '<div class="card"><dl class="kv"><dt>地址' + (addrPending ? ' <span class="badge">待核實</span>' : '') + '</dt><dd>' + esc(p.addrZh) + '</dd>' +
      (p.addrEn ? '<dd class="addr-en" lang="en">' + esc(p.addrEn) + (p.addrEnStatus === 'pending' ? ' <span class="badge">待核實</span>' : '') + '</dd>' : '<dd class="addr-en">英文地址：待核實</dd>') +
      '<dt>辦公／開放時間</dt>' + p.hours.map(function (h) { return '<dd>' + esc(h) + '</dd>'; }).join('') +
      (p.phones.length ? '<dt>電話</dt>' + p.phones.map(function (ph) { return '<dd>' + esc(ph.label) + '：<a class="tel" href="tel:+852' + ph.num + '">' + fmtTel(ph.num) + '</a></dd>'; }).join('') : '') +
      '</dl></div>' +
      '<div class="card"><h2>主要交通方法 ' + (p.transportStatus === 'pending' ? '<span class="badge">待核實</span>' : '') + '</h2>' +
      (tr.length ? '<dl class="kv">' + tr.map(function (x) { return '<dt>' + x[0] + '</dt>' + x[1].map(function (v) { return '<dd>' + esc(v) + '</dd>'; }).join(''); }).join('') + '</dl>' : '<p>請使用上方地圖路線。</p>') +
      '<dl class="kv"><dt>的士</dt><dd class="muted small">' + esc(D.places.notes.taxi) + ' <a href="' + esc(D.sources.td_taxi.url) + '" target="_blank" rel="noopener">運輸署的士收費</a></dd></dl>' +
      '<p class="small muted">交通資料核實日期：' + esc(p.verifiedAt) + '。路線及班次或有更改，請以「開啟公共交通路線」作後備。</p></div>' +
      (p.notes && p.notes.length ? '<div class="card"><h2>備註</h2><ul>' + p.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="card">' + sourcesHtml(p.sources, p.verifiedAt) + '</div>';
  }

  // ---------- search ----------
  var index = null;
  function buildIndex() {
    index = [];
    D.steps.phases.forEach(function (p) { p.items.forEach(function (i) {
      index.push({ kind: '步驟・' + p.title, title: i.title, text: [i.text].concat(i.points || []).join(' '), href: '#/steps?open=' + i.id });
    }); });
    D.steps.faq.forEach(function (f, n) { index.push({ kind: '常見問題', title: f.q, text: f.a, href: '#/more/faq?open=' + n }); });
    D.steps.documents.forEach(function (d) { index.push({ kind: '文件', title: d.name + (d.form ? '（' + d.form + '）' : ''), text: d.issuer, href: '#/more/docs' }); });
    D.places.places.forEach(function (p) { index.push({ kind: '地點', title: p.name, text: [p.addrZh, p.addrEn, p.nameEn].concat(p.hours, p.notes || []).join(' '), href: '#/place/' + p.id }); });
    D.steps.rites.stages.forEach(function (g) { g.items.forEach(function (i) { index.push({ kind: '祭祀・' + g.title, title: i.name, text: i.text, href: '#/more/rites' }); }); });
    D.steps.templates.forEach(function (t) { index.push({ kind: '範本', title: t.title, text: t.body, href: '#/more/templates' }); });
  }
  function hl(s, q) { var e = esc(s); if (!q) return e; var i = s.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return e.length > 120 ? e.slice(0, 120) + '…' : e;
    var a = Math.max(0, i - 40); var part = s.slice(a, i + q.length + 80); var j = part.toLowerCase().indexOf(q.toLowerCase());
    return (a > 0 ? '…' : '') + esc(part.slice(0, j)) + '<mark>' + esc(part.slice(j, j + q.length)) + '</mark>' + esc(part.slice(j + q.length)) + '…'; }
  function runSearch(q) {
    var box = document.getElementById('results'); if (!box) return;
    q = q.trim(); if (!q) { box.innerHTML = '<p class="muted">輸入字詞，例如「死亡證」、「龕位」、「星期日」、「強積金」。</p>'; return; }
    if (!index) buildIndex();
    var terms = q.split(/\s+/);
    var hits = index.filter(function (r) { var hay = (r.title + ' ' + r.text).toLowerCase(); return terms.every(function (t) { return hay.indexOf(t.toLowerCase()) !== -1; }); });
    box.innerHTML = hits.length ? '<p class="muted small">找到 ' + hits.length + ' 項</p>' + hits.map(function (r) {
      return '<a class="result" href="' + r.href + '"><span class="k">' + esc(r.kind) + '</span><br><strong>' + hl(r.title, terms[0]) + '</strong><br><span class="small">' + hl(r.text, terms[0]) + '</span></a>';
    }).join('') : '<p>找不到相關內容。可嘗試其他字詞。</p>';
  }
  function viewSearch(params) {
    return '<h1>站內搜尋</h1><div class="field"><label for="q">搜尋字詞</label><input type="search" id="q" value="' + esc(params.q || '') + '" enterkeyhint="search" autocomplete="off"></div><div id="results"></div>';
  }

  // ---------- more ----------
  function viewMore(sub, params) {
    if (sub === 'faq') {
      return '<p><a href="#/more">‹ 更多</a></p><h1>常見問題</h1>' + D.steps.faq.map(function (f, n) {
        return '<div class="item"><details' + (String(params.open) === String(n) ? ' open' : '') + ' id="faq-' + n + '" style="padding-left:14px"><summary>' + esc(f.q) + '</summary><div class="item-body"><p>' + esc(f.a) + '</p>' + (f.fold ? faqFoldHtml(f) : sourcesHtml(f.sources, f.verifiedAt)) + '</div></details></div>';
      }).join('');
    }
    if (sub === 'docs') {
      return '<p><a href="#/more">‹ 更多</a></p><h1>文件總清單</h1><p class="muted">視乎情況，不一定全部需要。建議把正本與副本分開存放，並多預備幾份死亡證核證副本。</p>' +
        '<div class="card" style="overflow-x:auto"><table class="docs"><thead><tr><th scope="col">文件</th><th scope="col">表格</th><th scope="col">簽發／辦理</th></tr></thead><tbody>' +
        D.steps.documents.map(function (d) { return '<tr><td>' + esc(d.name) + '</td><td>' + esc(d.form || '—') + '</td><td>' + esc(d.issuer) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + '<div class="card">' + sourcesHtml(['fehd_booklet', 'immd_reg', 'immd_rop35a', 'jud_probate', 'gb_step1']) + '</div>';
    }
    if (sub === 'templates') {
      return '<p><a href="#/more">‹ 更多</a></p><h1>通知信範本</h1><p class="muted">［ ］內為需要填寫的資料。範本只作參考，各機構或有指定表格，請先向有關機構查詢。本網站不會儲存你填寫的內容。</p>' +
        D.steps.templates.map(function (t, n) {
          return '<div class="card"><h2>' + esc(t.title) + '</h2><pre class="tpl" id="tpl-' + n + '">' + esc(t.body) + '</pre><div class="btn-row"><button type="button" class="btn" data-copytpl="' + n + '">複製範本</button></div></div>';
        }).join('');
    }
    if (sub === 'sources') {
      var keys = Object.keys(D.sources);
      return '<p><a href="#/more">‹ 更多</a></p><h1>資料來源</h1><p class="muted">本網站所有內容均參考以下官方頁面整理。如發現資料過時，請以官方最新公布為準。</p><div class="card">' + sourcesHtml(keys) + '</div>';
    }
    if (sub === 'rites') {
      var R = D.steps.rites;
      return '<h1>祭祀與習俗</h1><p class="muted">' + esc(R.intro) + '</p>' +
        R.stages.map(function (g) {
          var ids = [], official = true;
          g.items.forEach(function (i) { (i.sources || []).forEach(function (k) { if (ids.indexOf(k) < 0) ids.push(k); if (!/^(gia|fehd|twghs|fsd|ha)_/.test(k)) official = false; }); });
          return '<section class="card rite" id="rite-' + g.id + '"><h2>' + esc(g.title) + '</h2>' + (g.note ? '<p class="muted small">' + esc(g.note) + '</p>' : '') +
            '<ul class="rite-list">' + g.items.map(function (i) {
              return '<li><strong>' + esc(i.name) + '</strong>' + (i.status !== 'verified' ? ' ' + statusBadge(i.status) : '') + '<p>' + esc(i.text) + '</p>' + (i.tool === 'ganzhi' ? gzToolHtml() : '') + '</li>';
            }).join('') + '</ul>' + '<details class="src-fold"><summary><span class="t">' + (official ? '官方及機構參考' : '參考來源（部分非官方）') +
              '<span class="src-n">' + ids.length + ' 項・核實日期 ' + esc(R.verifiedAt) + '</span></span></summary>' + sourcesHtml(ids, null, null, true) + '</details></section>';
        }).join('');
    }
    if (sub === 'about') {
      return '<p><a href="#/more">‹ 更多</a></p><h1>關於本網站</h1><div class="card">' +
        '<p>「身後事通」（香港身後事辦理指南）整理香港親人離世後的主要手續，供家屬在醫院或殯儀館等場合於手機快速查閱。</p>' +
        '<p><strong>資料僅供參考，不構成法律意見，以官方最新公布為準。</strong>每項內容均附官方來源及核實日期。</p>' +
        '<p>標示「待核實」的內容未能以官方來源確認；標示「部分待核實」的內容只有部分能夠確認。使用前請先向有關部門查詢。</p>' +
        '<p>私隱：本網站不設登入、不收集或上傳任何個人資料。清單進度、出發點及顯示設定只儲存在你裝置的瀏覽器內（localStorage），可隨時在「步驟」頁清除。</p>' +
        '<p>離線使用：首次開啟後，網站內容會儲存在裝置，訊號不佳時仍可閱讀；外部官方連結及地圖則需要網絡。</p></div>';
    }
    return '<h1>更多</h1><div class="grid-links">' +
      '<a href="#/more/faq"><strong>常見問題</strong><span>時限、費用、龕位</span></a>' +
      '<a href="#/more/docs"><strong>文件總清單</strong><span>證明書及表格</span></a>' +
      '<a href="#/more/templates"><strong>通知信範本</strong><span>銀行、保險公司</span></a>' +
      '<a href="#/more/sources"><strong>資料來源</strong><span>官方連結及核實日期</span></a>' +
      '<a href="#/more/about"><strong>關於及私隱</strong><span>免責聲明</span></a>' +
      '<a href="#/steps"><strong>步驟時間線</strong><span>可勾選清單</span></a></div>' +
      settingsHtml() +
      '<div class="card" style="margin-top:14px"><h2>需要傾訴</h2><p>社會福利署熱線：<a class="tel" href="tel:+85223432255">2343 2255</a></p>' + sourcesHtml(['swd_home']) + '</div>';
  }

  function settingsHtml() {
    var mode = load(KEY.theme, 'auto'), pal = findPalette(load(KEY.palette, 'a')).id;
    if (mode !== 'light' && mode !== 'dark') mode = 'auto';
    var modes = [['auto', '跟隨系統'], ['light', '淺色'], ['dark', '深色']];
    return '<section class="card settings" style="margin-top:14px"><h2>顯示設定</h2>' +
      '<fieldset><legend>外觀</legend><div class="seg">' + modes.map(function (m) {
        return '<label><input type="radio" name="mode" value="' + m[0] + '"' + (m[0] === mode ? ' checked' : '') + '><span>' + m[1] + '</span></label>';
      }).join('') + '</div></fieldset>' +
      '<fieldset><legend>色調</legend><div class="palettes">' + PALETTES.map(function (p) {
        return '<label><input type="radio" name="palette" value="' + p.id + '"' + (p.id === pal ? ' checked' : '') + '><span class="pal"><span class="pal-sw" style="--a:' + p.sw[0] + ';--b:' + p.sw[1] + '" aria-hidden="true"></span>' + p.name + '</span></label>';
      }).join('') + '</div></fieldset>' +
      '<p class="muted" style="margin:0;font-size:.85rem">設定只儲存在此裝置。</p></section>';
  }

  // ---------- router ----------
  function parse() {
    var h = location.hash.replace(/^#/, '') || '/';
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, params = {};
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); params[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    return { parts: path.split('/').filter(Boolean), params: params };
  }
  function render() {
    var r = parse(), a = r.parts[0] || 'home', html, tab = a;
    if (a === 'home') html = viewHome();
    else if (a === 'steps') html = viewSteps(r.params);
    else if (a === 'places') html = viewPlaces();
    else if (a === 'place') { html = viewPlace(r.parts[1]); tab = 'places'; }
    else if (a === 'search') html = viewSearch(r.params);
    else if (a === 'more') { html = viewMore(r.parts[1], r.params); if (r.parts[1] === 'rites') tab = 'rites'; }
    else html = viewHome();
    app.innerHTML = html;
    renderRail();
    var tabIdx = -1;
    document.querySelectorAll('.tabbar a').forEach(function (el, i) { if (el.dataset.tab === tab) { el.setAttribute('aria-current', 'page'); tabIdx = i; } else el.removeAttribute('aria-current'); });
    var sb = document.getElementById('searchBtn'); if (sb) { if (tab === 'search') sb.setAttribute('aria-current', 'page'); else sb.removeAttribute('aria-current'); }
    tabbar.style.setProperty('--ti', Math.max(tabIdx, 0)); tabbar.classList.toggle('no-lens', tabIdx < 0); tabbar.classList.remove('mini'); syncTop(0);
    var titles = { home: '首頁', steps: '步驟', places: '地點', search: '搜尋', more: '更多' };
    document.title = (titles[tab] ? titles[tab] + '｜' : '') + '身後事通｜香港身後事辦理指南';
    if (a === 'search') { var q = document.getElementById('q'); runSearch(q.value); }
    if (r.params.open) {
      var el = document.getElementById('item-' + r.params.open) || document.getElementById('faq-' + r.params.open);
      if (el) { var det = el.tagName === 'DETAILS' ? el : el.querySelector('details'); if (det) det.open = true; el.scrollIntoView({ block: 'center' }); }
    } else window.scrollTo(0, 0);
  }

  // ---------- events (delegated) ----------
  // Smooth open/close for <details>: animate height (interruptible) and fade the body
  var reduceMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };
  var EASE = 'cubic-bezier(.32, .72, 0, 1)';
  function stopAnim(d) {
    if (d._anim) { d._anim.cancel(); d._anim = null; }
    if (d._fade) { d._fade.cancel(); d._fade = null; }
  }
  function reveal(d, h) {
    var r = d.getBoundingClientRect(), tb = tabbar.getBoundingClientRect();
    var bottom = tb.top > innerHeight / 2 ? tb.top - 12 : innerHeight - 12;
    var over = r.top + h - bottom, room = r.top - 88;
    if (over > 4 && room > 4) window.scrollBy({ top: Math.min(over, room), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }
  function toggleDetails(d) {
    // An ancestor still animating would clip this one: let it finish first
    var anc = d.parentElement && d.parentElement.closest('details');
    if (anc && anc._anim) anc._anim.finish();
    var closing = d.classList.contains('closing'), opening = !d.open || closing;
    var start = d.getBoundingClientRect().height;
    stopAnim(d);
    d.classList.toggle('closing', !opening);
    if (opening) d.open = true;
    var sum = d.querySelector('summary'), body = sum.nextElementSibling;
    var end = opening ? d.getBoundingClientRect().height : sum.getBoundingClientRect().height;
    var dur = Math.round(Math.min(420, Math.max(220, 180 + Math.abs(end - start) * 0.35)));
    d.style.overflow = 'hidden'; d.style.willChange = 'height';
    if (body) body.style.willChange = 'opacity, transform';
    var anim = d._anim = d.animate({ height: [start + 'px', end + 'px'] }, { duration: dur, easing: EASE });
    if (body) d._fade = body.animate(opening
      ? { opacity: [0, 1], transform: ['translateY(-6px)', 'none'] }
      : { opacity: [1, 0], transform: ['none', 'translateY(-6px)'] },
      { duration: opening ? dur : Math.round(dur * 0.6), easing: EASE, fill: 'forwards' });
    var cleanup = function () {
      d.style.overflow = ''; d.style.willChange = ''; if (body) body.style.willChange = '';
    };
    anim.oncancel = cleanup;
    anim.onfinish = function () {
      if (!opening) { d.open = false; d.classList.remove('closing'); }
      if (d._fade) { d._fade.cancel(); d._fade = null; }
      cleanup(); d._anim = null;
    };
    // Bring newly opened content into view, without pushing its heading under the top bar.
    // Near the page end the scroll is capped by the current page height, so check again when done.
    if (opening) { reveal(d, end); anim.addEventListener('finish', function () { reveal(d, d.getBoundingClientRect().height); }); }
  }
  app.addEventListener('click', function (e) {
    var sum = e.target.closest('summary');
    if (!sum || reduceMotion.matches || !sum.parentElement.animate) return;
    e.preventDefault();
    toggleDetails(sum.parentElement);
  });
  app.addEventListener('toggle', function (e) { if (e.target.id === 'dl') save(KEY.dlOpen, e.target.open); }, true);
  app.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.check) {
      if (t.checked) checks[t.dataset.check] = new Date().toISOString().slice(0, 10); else delete checks[t.dataset.check];
      save(KEY.checks, checks);
      var it = document.getElementById('item-' + t.dataset.check); if (it) it.classList.toggle('done', t.checked);
      updateProgress();
    } else if (t.name === 'mode') {
      applyMode(t.value); toast(t.value === 'dark' ? '深色模式' : t.value === 'light' ? '淺色模式' : '跟隨系統');
    } else if (t.name === 'palette') {
      applyPalette(t.value); save(KEY.palette, t.value); toast('色調：' + findPalette(t.value).name);
    } else if (t.id === 'deathDate' || t.id === 'gzDate') {
      var dv = parseYmd(t.value);
      if (t.value && (!dv || dv > todayDate())) { toast('離世日期不能遲於今日'); t.value = deathDate() ? ymd(deathDate()) : ''; return; }
      setDeathDate(dv ? ymd(dv) : '');
    } else if (t.id === 'origin') {
      save(KEY.origin, t.value);
      var w = document.getElementById('customWrap'); if (w) w.hidden = t.value !== 'custom';
      refreshDir();
    }
  });
  app.addEventListener('input', function (e) {
    if (e.target.id === 'q') runSearch(e.target.value);
    if (e.target.id === 'customOrigin') { save(KEY.custom, e.target.value); refreshDir(); }
  });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sc) { save(KEY.scenario, b.dataset.sc); location.hash = '#/steps'; render(); }
    else if (b.dataset.copy) copy(b.dataset.copy, '已複製地址');
    else if (b.dataset.copytpl) copy(D.steps.templates[+b.dataset.copytpl].body, '已複製範本');
    else if (b.dataset.act === 'expand') { var ds = app.querySelectorAll('.timeline details'), open = !ds[0] || !ds[0].open; ds.forEach(function (d) { if (d._anim) { d._anim.cancel(); d._anim = null; } if (d._fade) { d._fade.cancel(); d._fade = null; } d.classList.remove('closing'); d.style.overflow = ''; d.open = open; }); b.textContent = open ? '全部收起' : '全部展開'; }
    else if (b.dataset.act === 'print') window.print();
    else if (b.dataset.act === 'ics') downloadIcs();
    else if (b.dataset.act === 'dlclear') { var di = document.getElementById('deathDate'); if (di) di.value = ''; setDeathDate(''); toast('已清除離世日期'); }
    else if (b.dataset.goto) {
      var it = document.getElementById('item-' + b.dataset.goto);
      if (!it) { save(KEY.scenario, 'all'); location.hash = '#/steps?s=all&open=' + b.dataset.goto; return; }
      var idt = it.querySelector('details'); if (idt && !idt.open) idt.open = true;
      it.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    }
    else if (b.dataset.act === 'reset') { if (window.confirm('確定清除所有剔選？')) { checks = {}; save(KEY.checks, checks); render(); toast('已清除'); } }
  });
  function refreshDir() {
    var r = parse(); if (r.parts[0] !== 'place') return;
    var p = D.places.places.filter(function (x) { return x.id === r.parts[1]; })[0];
    var a = document.getElementById('dirBtn'); if (p && a) a.href = dirUrl(p.mapQuery);
  }
  function updateProgress() {
    var sc = load(KEY.scenario, 'all');
    D.steps.phases.forEach(function (p) {
      var el = document.getElementById('phase-' + p.id); if (!el) return;
      var items = p.items.filter(function (i) { return visible(i, sc); }), d = items.filter(function (i) { return checks[i.id]; }).length;
      var bar = el.querySelector('.progress'); bar.setAttribute('aria-valuenow', d); bar.firstChild.style.width = (100 * d / items.length) + '%';
    });
    renderRail();
  }

  // ---------- desktop side rail (shown at >= 1280px): page contents + help ----------
  var rail = document.getElementById('rail');
  function renderRail() {
    if (!rail) return;
    var heads = [].slice.call(app.querySelectorAll('h2')), rows = '';
    heads.forEach(function (h, n) {
      if (!h.id) h.id = 'sec-' + n;
      var ph = h.closest('.phase'), cnt = '';
      if (ph) { var pr = ph.querySelector('.progress'); if (pr) cnt = '<span class="rail-cnt">' + pr.getAttribute('aria-valuenow') + '／' + pr.getAttribute('aria-valuemax') + '</span>'; }
      rows += '<li><button type="button" data-jump="' + h.id + '"><span>' + esc(h.textContent) + '</span>' + cnt + '</button></li>';
    });
    rail.innerHTML = (heads.length >= 2 ? '<h2 class="rail-h">本頁目錄</h2><ol class="rail-toc">' + rows + '</ol>' : '') +
      '<div class="card rail-help"><h2 class="rail-h">需要傾訴</h2><p>社會福利署熱線<br><a class="tel" href="tel:+85223432255">2343 2255</a></p></div>' +
      '<p class="small muted">資料僅供參考，不構成法律意見，以官方最新公布為準。</p>';
  }
  if (rail) rail.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-jump]'); if (!b) return;
    var t = document.getElementById(b.dataset.jump); if (!t) return;
    t.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
  });

  // ---------- share sheet with QR code ----------
  var qrLib = null;
  function loadQr() {
    if (qrLib) return qrLib;
    qrLib = new Promise(function (ok, fail) {
      var sc = document.createElement('script'); sc.src = 'assets/js/qrcode.min.js';
      sc.onload = function () { window.qrcode ? ok(window.qrcode) : fail(); };
      sc.onerror = function () { qrLib = null; fail(); };
      document.head.appendChild(sc);
    });
    return qrLib;
  }
  function qrSvg(qrcode, text) {
    var q = qrcode(0, 'M'); q.addData(text); q.make();
    var n = q.getModuleCount(), m = 4, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    var size = n + 2 * m;
    return '<svg viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" role="img" aria-label="此頁連結的二維碼"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  var sheet = document.getElementById('shareSheet');
  document.getElementById('shareBtn').addEventListener('click', function () {
    var url = location.href, box = document.getElementById('qrBox');
    document.getElementById('shareUrl').textContent = url;
    document.getElementById('sheetNative').hidden = !navigator.share;
    document.getElementById('sheetCopy').textContent = '複製連結';
    box.innerHTML = '<p class="muted">正在產生二維碼…</p>';
    loadQr().then(function (lib) { box.innerHTML = qrSvg(lib, url); }).catch(function () { box.innerHTML = '<p class="muted">未能產生二維碼，請改用複製連結。</p>'; });
    if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', '');
  });
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet) { sheet.close(); return; } // tap on backdrop
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'sheetClose') sheet.close();
    else if (b.id === 'sheetNative') navigator.share({ title: document.title, text: '香港身後事辦理指南（資料僅供參考，以官方公布為準）', url: location.href }).catch(function () {});
    else if (b.id === 'sheetCopy') {
      var done = function () { b.textContent = '已複製'; };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(location.href).then(done, function () { copy(location.href, '已複製連結'); });
      else { copy(location.href, '已複製連結'); done(); }
    }
  });
  document.getElementById('themeBtn').addEventListener('click', function () {
    var root = document.documentElement, cur = root.dataset.theme;
    var sysDark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    var next = (cur ? cur === 'dark' : sysDark) ? 'light' : 'dark';
    applyMode(next); toast(next === 'dark' ? '深色模式' : '淺色模式');
    var r = app.querySelector('input[name="mode"][value="' + next + '"]'); if (r) r.checked = true;
  });
  // ---------- large title / tab bar on scroll ----------
  var tabbar = document.getElementById('tabbar'), topbar = document.getElementById('topbar'), largeTitle = document.getElementById('largeTitle');
  var collapsed = false, lastY = window.scrollY, ticking = false;
  function onScroll() {
    ticking = false;
    var y = Math.max(0, window.scrollY);
    // Hysteresis (collapse >28px, expand <16px) avoids flicker around the threshold
    var next = collapsed ? y > 16 : y > 28;
    if (next !== collapsed) { collapsed = next; topbar.classList.toggle('collapsed', collapsed); largeTitle.classList.toggle('collapsed', collapsed); }
    var d = y - lastY;
    if (Math.abs(d) >= 6) { tabbar.classList.toggle('mini', d > 0 && y > 120); lastY = y; }
    syncTop(y);
  }
  // Back-to-top: on phones it appears beside the tab bar while the bar is shrunk (scrolling down);
  // on desktop (side navigation) whenever the page is scrolled past about one screen.
  var toTop = document.getElementById('toTop'), topShown = false;
  var deskMq = window.matchMedia ? matchMedia('(min-width: 1024px)') : { matches: false };
  function syncTop(y) {
    if (!toTop) return;
    var show = y > innerHeight * 0.8 && (deskMq.matches || tabbar.classList.contains('mini'));
    if (show === topShown) return;
    topShown = show;
    toTop.classList.toggle('show', show); tabbar.classList.toggle('has-top', show);
    toTop.tabIndex = show ? 0 : -1; toTop.setAttribute('aria-hidden', show ? 'false' : 'true');
  }
  toTop.addEventListener('click', function () {
    toTop.blur();
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  var printOpen = [];
  window.addEventListener('beforeprint', function () { printOpen = []; app.querySelectorAll('details:not([open])').forEach(function (d) { d.open = true; printOpen.push(d); }); });
  window.addEventListener('afterprint', function () { printOpen.forEach(function (d) { d.open = false; }); });

  // ---------- boot ----------
  applyPalette(load(KEY.palette, 'a'));
  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  Promise.all([getJSON('data/steps.json'), getJSON('data/places.json'), getJSON('data/sources.json')]).then(function (res) {
    D.steps = res[0]; D.places = res[1]; D.sources = res[2];
    document.getElementById('lastVerified').textContent = D.steps.meta.lastVerified;
    document.querySelectorAll('.lv').forEach(function (el) { el.textContent = D.steps.meta.lastVerified; });
    window.addEventListener('hashchange', render);
    render();
  }).catch(function () {
    app.innerHTML = '<div class="notice">未能載入資料。請檢查網絡後重新整理；如曾開啟過本網站，離線版本應可使用。</div>';
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
