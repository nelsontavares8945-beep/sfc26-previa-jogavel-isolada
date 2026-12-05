/* SFC 26 isolated charts adapter. No game/save writes. Chart.js 2.9.4 must load first. */
(function (root) {
  'use strict';
  if (!root || root.SFCChartInsights) return;

  var active = [], observer = null, mounted = null, styleAdded = false;
  var MIN = Number.MIN_SAFE_INTEGER, MAX = Number.MAX_SAFE_INTEGER;
  function finiteInt(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x && x >= MIN && x <= MAX; }
  function text(x) { return typeof x === 'string' && x.trim().length > 0; }
  function standingsData(s) {
    if (!s || !Array.isArray(s.table) || !text(s.club)) return null;
    var rows = s.table.filter(function (r) {
      return r && text(r.name) && finiteInt(r.pts) && finiteInt(r.gf) && finiteInt(r.ga);
    }).map(function (r) { return { name: r.name, pts: r.pts, gf: r.gf, ga: r.ga }; });
    if (!rows.length) return null;
    rows.sort(function (a, b) { return b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.name.localeCompare(b.name); });
    var selected = rows.slice(0, 8);
    if (!selected.some(function (r) { return r.name === s.club; })) {
      var mine = rows.find(function (r) { return r.name === s.club; });
      if (mine) selected.push(mine);
    }
    return { labels: selected.map(function (r) { return r.name; }), points: selected.map(function (r) { return r.pts; }), goalsFor: selected.map(function (r) { return r.gf; }), goalsAgainst: selected.map(function (r) { return r.ga; }), club: s.club };
  }
  function progressData(s) {
    if (!s || !Array.isArray(s.fixtures) || !text(s.club)) return null;
    var labels = [], points = [], cumulative = 0;
    s.fixtures.forEach(function (round, ri) {
      if (!round || !Array.isArray(round.games) || !Array.isArray(round.results) || round.results.length !== round.games.length) return;
      var ownIndex = -1, home = false;
      for (var gi = 0; gi < round.games.length; gi++) {
        var game = round.games[gi], score = round.results[gi];
        if (!Array.isArray(game) || game.length < 2 || !Array.isArray(score) || score.length < 2 || !finiteInt(score[0]) || !finiteInt(score[1]) || score[0] < 0 || score[1] < 0) continue;
        if (game[0] === s.club || game[1] === s.club) { ownIndex = gi; home = game[0] === s.club; break; }
      }
      if (ownIndex < 0) return;
      var game = round.games[ownIndex], score = round.results[ownIndex];
      var gf = home ? score[0] : score[1], ga = home ? score[1] : score[0];
      cumulative += gf > ga ? 3 : (gf === ga ? 1 : 0);
      labels.push('Rodada ' + (ri + 1)); points.push(cumulative);
    });
    return labels.length ? { labels: labels, points: points } : null;
  }
  function derive(s) { return { standings: standingsData(s), progress: progressData(s) }; }
  function destroyCharts() {
    active.forEach(function (chart) { try { if (chart && typeof chart.destroy === 'function') chart.destroy(); } catch (_) {} });
    active = [];
  }
  function addStyle() {
    if (styleAdded || !root.document) return;
    var style = root.document.createElement('style');
    style.id = 'sfc-chart-insights-style';
    style.textContent = '#sfc-chart-insights{margin:14px 0 4px;padding:14px;background:#102a40;border:1px solid #31506a;border-radius:14px;color:#f1f8fc}#sfc-chart-insights h2{font-size:20px;margin:0 0 4px}#sfc-chart-insights .sfc-chart-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:12px}#sfc-chart-insights .sfc-chart-card{min-width:0;padding:12px;border:1px solid #31506a;border-radius:10px;background:#0b2034}#sfc-chart-insights .sfc-chart-card h3{font-size:14px;margin:0 0 8px}#sfc-chart-insights .sfc-chart-canvas{height:220px;position:relative}#sfc-chart-insights .sfc-chart-note{font-size:12px;color:#a8c5d3;margin:6px 0 0}@media(max-width:520px){#sfc-chart-insights .sfc-chart-canvas{height:190px}}';
    (root.document.head || root.document.documentElement).appendChild(style); styleAdded = true;
  }
  function chartOptions(yLabel) {
    return { responsive: true, maintainAspectRatio: false, animation: { duration: 0 }, legend: { labels: { fontColor: '#d9edf7', boxWidth: 12 } }, tooltips: { mode: 'index', intersect: false }, scales: { xAxes: [{ ticks: { fontColor: '#a8c5d3', autoSkip: true, maxRotation: 35, minRotation: 0 }, gridLines: { color: 'rgba(168,197,211,.12)' } }], yAxes: [{ ticks: { beginAtZero: true, precision: 0, fontColor: '#a8c5d3' }, scaleLabel: { display: true, labelString: yLabel, fontColor: '#a8c5d3' }, gridLines: { color: 'rgba(168,197,211,.12)' } }] } };
  }
  function newChart(canvas, config) {
    if (!root.Chart || typeof root.Chart !== 'function') throw new Error('Chart.js local não foi carregado antes do adaptador.');
    var chart = new root.Chart(canvas.getContext('2d'), config); active.push(chart); return chart;
  }
  function card(doc, title, note) {
    var box = doc.createElement('section'); box.className = 'sfc-chart-card';
    var h = doc.createElement('h3'); h.textContent = title; box.appendChild(h);
    var frame = doc.createElement('div'); frame.className = 'sfc-chart-canvas';
    var canvas = doc.createElement('canvas'); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', title); frame.appendChild(canvas); box.appendChild(frame);
    if (note) { var p = doc.createElement('p'); p.className = 'sfc-chart-note'; p.textContent = note; box.appendChild(p); }
    return { box: box, canvas: canvas };
  }
  function mount(container, state) {
    destroyCharts(); mounted = null;
    if (!container || !root.document) return { rendered: false, reason: 'container ausente' };
    addStyle();
    var data = derive(state), doc = root.document, panel = doc.createElement('section');
    panel.id = 'sfc-chart-insights'; panel.setAttribute('aria-label', 'Gráficos da carreira');
    var title = doc.createElement('h2'); title.textContent = 'Análise da carreira'; panel.appendChild(title);
    var intro = doc.createElement('p'); intro.className = 'sfc-chart-note'; intro.textContent = 'Somente resultados e classificação já registrados nesta carreira; os gráficos não alteram o save.'; panel.appendChild(intro);
    var grid = doc.createElement('div'); grid.className = 'sfc-chart-grid'; panel.appendChild(grid);
    container.appendChild(panel); mounted = panel;
    var count = 0;
    try {
    if (data.standings) {
      var rank = card(doc, 'Pontos e gols da liga', 'Classificação atual; clubes ordenados pelos pontos reais do campeonato.'); grid.appendChild(rank.box);
      newChart(rank.canvas, { type: 'bar', data: { labels: data.standings.labels, datasets: [
        { label: 'Pontos', data: data.standings.points, backgroundColor: '#4dd897', borderColor: '#4dd897', borderWidth: 1 },
        { label: 'Gols pró', data: data.standings.goalsFor, backgroundColor: '#258dcb', borderColor: '#258dcb', borderWidth: 1 },
        { label: 'Gols contra', data: data.standings.goalsAgainst, backgroundColor: '#f0a35e', borderColor: '#f0a35e', borderWidth: 1 }
      ] }, options: Object.assign(chartOptions('Total'), { scales: Object.assign(chartOptions('Total').scales, { xAxes: [Object.assign(chartOptions('Total').scales.xAxes[0], { stacked: false })] }) }) }); count++;
    }
    if (data.progress) {
      var trend = card(doc, 'Pontos acumulados', 'Pontos recalculados apenas dos placares reais já salvos para o seu clube.'); grid.appendChild(trend.box);
      newChart(trend.canvas, { type: 'line', data: { labels: data.progress.labels, datasets: [{ label: 'Pontos', data: data.progress.points, borderColor: '#4dd897', backgroundColor: 'rgba(77,216,151,.15)', pointBackgroundColor: '#4dd897', fill: true, lineTension: 0, borderWidth: 2 }] }, options: chartOptions('Pontos') }); count++;
    }
    if (!count) { var empty = doc.createElement('p'); empty.className = 'sfc-chart-note'; empty.textContent = 'Ainda não há classificação ou placares completos suficientes para montar gráficos.'; grid.appendChild(empty); }
    return { rendered: count > 0, chartCount: count, panel: panel, data: data };
    } catch (error) {
      destroyCharts();
      if (panel.parentNode) panel.parentNode.removeChild(panel);
      mounted = null;
      return { rendered: false, reason: 'falha ao criar gráficos', error: error };
    }
  }
  function clear() { destroyCharts(); if (mounted && mounted.parentNode) mounted.parentNode.removeChild(mounted); mounted = null; }
  function sync() {
    var screen = root.document && root.document.documentElement && root.document.documentElement.dataset.screen;
    var app = root.document && root.document.getElementById('app');
    if (screen !== 'dashboard' || !app) { clear(); return; }
    if (mounted && mounted.parentNode === app.querySelector('main.wrap')) return;
    clear();
    var state = root.SFCMotorV2 && typeof root.SFCMotorV2.getState === 'function' ? root.SFCMotorV2.getState() : null;
    var container = app.querySelector('main.wrap');
    if (container && state) mount(container, state);
  }
  function start() {
    if (!root.document) return false;
    addStyle();
    var app = root.document.getElementById('app'); if (!app) return false;
    if (observer) observer.disconnect();
    observer = new root.MutationObserver(function () { sync(); });
    observer.observe(app, { childList: true });
    sync(); return true;
  }
  function stop() { if (observer) observer.disconnect(); observer = null; clear(); }
  root.SFCChartInsights = Object.freeze({ version: '1.0.0', derive: derive, mount: mount, destroy: clear, start: start, stop: stop });
  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }
})(typeof window !== 'undefined' ? window : this);