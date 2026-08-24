(function () {
  const vscode = acquireVsCodeApi();

  const I18N = {
    zh: {
      duration: '时长', distance: '距离', avgSpeed: '平均速度', maxSpeed: '最大速度',
      avgHr: '平均心率', maxHr: '最大心率', avgCad: '平均踏频', maxCad: '最大踏频',
      avgPower: '平均功率', maxPower: '最大功率',
      ascent: '累计爬升', descent: '累计下降', calories: '卡路里', temp: '温度',
      speed: '速度', heartRate: '心率', power: '功率', altitude: '海拔',
      map: '轨迹地图', deviceInfo: '设备信息',
      manufacturer: '制造商', product: '产品号', productName: '设备名',
      save: '保存修改', exportGpx: '导出 GPX', exportCsv: '导出 CSV',
      noData: '文件不包含活动数据', noGps: '无 GPS 数据', editOk: '修改成功，已备份原文件为 .fit.bak',
      nameTooLong: '设备名过长', start: '开始',
      cycling: '骑行', running: '跑步', activity: '活动',
      lightMap: '浅色底图', darkMap: '深色底图', amap: '高德地图',
      laps: '圈速', lapTime: '圈时', axisDistance: '距离', axisTime: '时间', axisIndex: '序号',
      compare: '与当前活动对比', compareClear: '清除对比',
    },
    en: {
      duration: 'Duration', distance: 'Distance', avgSpeed: 'Avg Speed', maxSpeed: 'Max Speed',
      avgHr: 'Avg HR', maxHr: 'Max HR', avgCad: 'Avg Cadence', maxCad: 'Max Cadence',
      avgPower: 'Avg Power', maxPower: 'Max Power',
      ascent: 'Ascent', descent: 'Descent', calories: 'Calories', temp: 'Temp',
      speed: 'Speed', heartRate: 'Heart Rate', power: 'Power', altitude: 'Altitude',
      map: 'Track Map', deviceInfo: 'Device Info',
      manufacturer: 'Manufacturer', product: 'Product', productName: 'Device Name',
      save: 'Save Changes', exportGpx: 'Export GPX', exportCsv: 'Export CSV',
      noData: 'File contains no activity data', noGps: 'No GPS data', editOk: 'Saved. Original backed up to .fit.bak',
      nameTooLong: 'Device name too long', start: 'Start',
      cycling: 'Cycling', running: 'Running', activity: 'Activity',
      lightMap: 'Light map', darkMap: 'Dark map', amap: 'AMap',
      laps: 'Laps', lapTime: 'Lap Time', axisDistance: 'Distance', axisTime: 'Time', axisIndex: 'Index',
      compare: 'Compare with current', compareClear: 'Clear compare',
    },
  };

  const MANUFACTURERS = [
    { id: 1, label: 'garmin' },
    { id: 32, label: 'wahoo_fitness' },
    { id: 107, label: 'magene' },
    { id: 115, label: 'igpsport' },
  ];

  const ICONS = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18c0-6 3.5-9.5 9.5-9.5"/>',
    gauge: '<path d="M4.5 15a8 8 0 1 1 15 0"/><path d="M12 15l3.6-4.2"/><circle cx="12" cy="15" r="1.4"/>',
    heart: '<path d="M12 20.5s-7.5-4.7-9.3-9.4C1.4 8.4 3 5 6.6 5c2.1 0 3.8 1.1 5.4 2.9C13.6 6.1 15.3 5 17.4 5c3.6 0 5.2 3.4 3.9 6.1-1.8 4.7-9.3 9.4-9.3 9.4z"/>',
    bolt: '<path d="M13 2L4.5 14H11l-1 8 8.5-12H12l1-8z"/>',
    mountain: '<path d="M3 19.5L9.5 8l3.8 6.6 2.9-3.9 4.8 8.8H3z"/>',
    flame: '<path d="M12 3c1.2 3.2-3.2 4.2-3.2 8.2a3.2 3.2 0 0 0 6.4 0c0-1.2-.5-2.2-1.2-2.9C14.8 12.2 16.5 11.2 16.5 9c3.2.8 4.5 3.1 4.5 6.2A9 9 0 0 1 12 22a9 9 0 0 1-9-9c0-4 2.5-8 9-10z"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    thermometer: '<path d="M10 4a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0V4z"/>',
    download: '<path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5"/><path d="M4 17v3h16v-3"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M9.5 9.5V20"/>',
    pin: '<path d="M12 21.5s-6.5-6-6.5-11.5a6.5 6.5 0 1 1 13 0C18.5 15.5 12 21.5 12 21.5z"/><circle cx="12" cy="10" r="2.2"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    edit: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17l-1 3z"/>',
  };

  const METRIC_META = {
    speed: { color: '#4da3ff', unit: 'km/h' },
    heartRate: { color: '#ff5f6d', unit: 'bpm' },
    power: { color: '#ffab40', unit: 'W' },
    altitude: { color: '#2ec27e', unit: 'm' },
  };

  const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
  const DARK_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
  const LIGHT_TILES = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
  const LIGHT_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
  const AMAP_TILES = 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}';
  const AMAP_ATTR = '&copy; <a href="https://www.amap.com/">高德地图 AMap</a>';

  const PROVIDERS = ['carto-dark', 'carto-light', 'amap'];

  function providerTileUrl(provider) {
    if (provider === 'amap') return AMAP_TILES;
    return provider === 'carto-light' ? LIGHT_TILES : DARK_TILES;
  }

  function providerAttr(provider) {
    if (provider === 'amap') return AMAP_ATTR;
    return provider === 'carto-light' ? LIGHT_ATTR : DARK_ATTR;
  }

  function providerLabel(provider) {
    if (provider === 'amap') return state.t.amap;
    return provider === 'carto-light' ? state.t.darkMap : state.t.lightMap;
  }

  // WGS-84 → GCJ-02 (for AMap tiles)
  const GCJ_A = 6378245.0, GCJ_EE = 0.00669342162296594323;

  function gcjOutOfChina(lat, lon) {
    return lon < 72.004 || lon > 137.8347 || lat < 0.8293 || lat > 55.8271;
  }

  function gcjTransformLat(x, y) {
    let r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    r += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    r += (20 * Math.sin(y * Math.PI) + 40 * Math.sin(y / 3 * Math.PI)) * 2 / 3;
    r += (160 * Math.sin(y / 12 * Math.PI) + 320 * Math.sin(y * Math.PI / 30)) * 2 / 3;
    return r;
  }

  function gcjTransformLon(x, y) {
    let r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    r += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    r += (20 * Math.sin(x * Math.PI) + 40 * Math.sin(x / 3 * Math.PI)) * 2 / 3;
    r += (150 * Math.sin(x / 12 * Math.PI) + 300 * Math.sin(x / 30 * Math.PI)) * 2 / 3;
    return r;
  }

  function wgs2gcj(lat, lon) {
    if (gcjOutOfChina(lat, lon)) return [lat, lon];
    let dLat = gcjTransformLat(lon - 105, lat - 35);
    let dLon = gcjTransformLon(lon - 105, lat - 35);
    const radLat = lat / 180 * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - GCJ_EE * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180) / ((GCJ_A * (1 - GCJ_EE)) / (magic * sqrtMagic) * Math.PI);
    dLon = (dLon * 180) / (GCJ_A / sqrtMagic * Math.cos(radLat) * Math.PI);
    return [lat + dLat, lon + dLon];
  }

  function projectLatLngs(latlngs) {
    if (state.mapProvider !== 'amap') return latlngs;
    return latlngs.map(function (p) { return wgs2gcj(p[0], p[1]); });
  }

  function isChinaPoint(lat, lon) {
    return lon > 72.004 && lon < 137.8347 && lat > 0.8293 && lat < 55.8271;
  }

  function defaultProvider() {
    const first = (state.data.records || []).find(function (r) { return r.positionLat !== undefined; });
    if (first && isChinaPoint(first.positionLat, first.positionLong)) return 'amap';
    return 'carto-dark';
  }

  const state = {
    t: I18N.zh,
    data: null,
    device: null,
    chart: null,
    map: null,
    tileLayer: null,
    route: null,
    mapProvider: 'amap',
    axisMode: 'distance',
    activeMetric: 'speed',
    seriesX: null,
    seriesRecIdx: null,
    highlight: null,
    compare: null,
    compareRoute: null,
  };

  function icon(name) {
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
  }

  function fmtDuration(sec) {
    if (sec === undefined || sec === null) return '--';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function fmtClock(iso) {
    if (!iso) return '--';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function fmtDate(iso) {
    if (!iso) return '--';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function render() {
    const app = document.getElementById('app');
    const d = state.data;
    if (!d || (!d.session && d.records.length === 0)) {
      app.innerHTML = '<div class="msg-box error-box">' + state.t.noData + '</div>';
      return;
    }
    const s = d.session || {};
    const f = d.fileId || {};

    const hero = [
      { icon: 'route', color: '#4da3ff', label: state.t.distance, value: s.totalDistance !== undefined ? (s.totalDistance / 1000).toFixed(2) : '--', unit: 'km', sub: '' },
      { icon: 'clock', color: '#7b6cff', label: state.t.duration, value: fmtDuration(s.totalTimerTime !== undefined ? s.totalTimerTime : s.totalElapsedTime), unit: '', sub: state.t.start + ' ' + fmtClock(s.startTime) },
      { icon: 'gauge', color: '#2ec27e', label: state.t.avgSpeed, value: s.avgSpeed !== undefined ? s.avgSpeed.toFixed(1) : '--', unit: 'km/h', sub: s.maxSpeed !== undefined ? state.t.maxSpeed + ' ' + s.maxSpeed.toFixed(1) + ' km/h' : '' },
      { icon: 'heart', color: '#ff5f6d', label: state.t.avgHr, value: s.avgHeartRate !== undefined ? s.avgHeartRate : '--', unit: 'bpm', sub: s.maxHeartRate !== undefined ? state.t.maxHr + ' ' + s.maxHeartRate + ' bpm' : '' },
    ];

    const tiles = [];
    const pushTile = (iconName, color, label, value) => {
      if (value === undefined || value === null || value === '') return;
      tiles.push(
        '<div class="tile" style="--t:' + color + '">' + icon(iconName) +
        '<div class="tile-body"><div class="tile-label">' + label + '</div><div class="tile-value">' + value + '</div></div></div>'
      );
    };
    pushTile('gauge', '#4da3ff', state.t.maxSpeed, s.maxSpeed !== undefined ? s.maxSpeed.toFixed(1) + ' km/h' : undefined);
    pushTile('repeat', '#b48cff', state.t.avgCad, s.avgCadence !== undefined ? s.avgCadence + ' rpm' : undefined);
    pushTile('repeat', '#b48cff', state.t.maxCad, s.maxCadence !== undefined ? s.maxCadence + ' rpm' : undefined);
    pushTile('bolt', '#ffab40', state.t.avgPower, s.avgPower !== undefined ? s.avgPower + ' W' : undefined);
    pushTile('bolt', '#ffab40', state.t.maxPower, s.maxPower !== undefined ? s.maxPower + ' W' : undefined);
    pushTile('mountain', '#2ec27e', state.t.ascent, s.totalAscent !== undefined ? s.totalAscent + ' m' : undefined);
    pushTile('mountain', '#2ec27e', state.t.descent, s.totalDescent !== undefined ? s.totalDescent + ' m' : undefined);
    pushTile('flame', '#ffd166', state.t.calories, s.totalCalories !== undefined ? s.totalCalories + ' kcal' : undefined);
    pushTile('thermometer', '#4dd0e1', state.t.temp, s.avgTemperature !== undefined ? s.avgTemperature + ' \u00B0C' : undefined);

    const sport = state.t[s.sport] || state.t.activity;

    app.innerHTML = [
      '<header class="hero-header">',
      '  <div class="title-block">',
      '    <span class="sport-badge">' + icon('activity') + sport + '</span>',
      '    <h1 class="hero-title">' + esc(f.productName || state.t.activity) + '</h1>',
      '    <div class="hero-meta">' + fmtDate(s.startTime || f.timeCreated) + '<span class="dot">\u00B7</span>' + esc(f.manufacturer || '') + '</div>',
      '  </div>',
      '  <div class="header-actions">',
      '    <button class="btn ghost" id="btn-gpx">' + icon('download') + state.t.exportGpx + '</button>',
      '    <button class="btn ghost" id="btn-csv">' + icon('table') + state.t.exportCsv + '</button>',
      '  </div>',
      '</header>',
      '<section class="hero-stats">' + hero.map(heroHtml).join('') + '</section>',
      '<section class="grid-stats">' + (tiles.length ? tiles.join('') : '') + '</section>',
      '<section class="card">',
      '  <div class="card-head">',
      '    <span class="card-title">' + icon('activity') + 'Data</span>',
      '    <div class="seg-tabs" id="seg-tabs">' +
      ['speed', 'heartRate', 'power', 'altitude', 'laps'].map(function (k, i) {
        const ic = k === 'laps' ? 'repeat' : (k === 'heartRate' ? 'heart' : k === 'power' ? 'bolt' : k === 'altitude' ? 'mountain' : 'gauge');
        return '<button class="seg-tab' + (i === 0 ? ' active' : '') + '" data-tab="' + k + '">' + icon(ic) + state.t[k] + '</button>';
      }).join('') +
      '    </div>',
      '    <div class="seg-tabs" id="axis-tabs">' +
      ['distance', 'time', 'index'].map(function (m) {
        return '<button class="seg-tab axis-tab' + (m === 'distance' ? ' active' : '') + '" data-axis="' + m + '">' + state.t['axis' + m[0].toUpperCase() + m.slice(1)] + '</button>';
      }).join('') +
      '    </div>',
      '    <span class="chart-unit" id="chart-unit">' + METRIC_META.speed.unit + '</span>',
      '  </div>',
      '  <div id="chart" class="chart"></div>',
      '</section>',
      '<section class="card">',
      '  <div class="card-head">',
      '    <span class="card-title">' + icon('pin') + state.t.map + '</span>',
      '    <span id="map-diag" class="chart-unit"></span>',
      '  </div>',
      '  <div class="compare-bar" id="compare-bar" style="display:none">',
      '    <span class="compare-chip"><span class="compare-dot"></span><span id="compare-label"></span></span>',
      '    <button class="btn ghost" id="btn-compare-clear">' + icon('activity') + state.t.compareClear + '</button>',
      '  </div>',
      '  <div class="map-wrap">',
      '    <button class="btn ghost map-toggle" id="btn-map-toggle">' + icon(state.mapProvider === 'carto-dark' ? 'sun' : state.mapProvider === 'carto-light' ? 'moon' : 'activity') + providerLabel(state.mapProvider) + '</button>',
      '    <div id="map" class="map"></div>',
      '  </div>',
      '</section>',
      '<section class="card">',
      '  <div class="card-head">',
      '    <span class="card-title">' + icon('edit') + state.t.deviceInfo + '</span>',
      '  </div>',
      deviceFormHtml(),
      '</section>',
    ].join('');

    bindTabs();
    bindButtons();
    initChart('speed');
    initMap();
  }

  function heroHtml(h) {
    return '<div class="stat-hero" style="--t:' + h.color + '">' +
      '<div class="icon-circle">' + icon(h.icon) + '</div>' +
      '<div class="label">' + h.label + '</div>' +
      '<div class="value">' + h.value + (h.unit ? '<span class="unit">' + h.unit + '</span>' : '') + '</div>' +
      (h.sub ? '<div class="sub">' + h.sub + '</div>' : '') +
      '</div>';
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[<>&"']/g, function (c) {
      return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function deviceFormHtml() {
    const d = state.device || {};
    const opts = MANUFACTURERS.map(function (m) {
      return '<option value="' + m.id + '"' + (d.manufacturer === m.id ? ' selected' : '') + '>' + m.label + '</option>';
    }).join('');
    return '<div class="device-form">' +
      '<div class="field"><span>' + state.t.manufacturer + '</span>' +
      '<select id="dev-manufacturer"><option value="">--</option>' + opts + '</select></div>' +
      '<div class="field"><span>' + state.t.product + '</span>' +
      '<input id="dev-product" type="number" min="0" value="' + (d.product !== undefined ? d.product : '') + '"></div>' +
      '<div class="field"><span>' + state.t.productName + '</span>' +
      '<input id="dev-name" type="text" maxlength="' + (d.maxNameLength || 0) + '" value="' + esc(d.productName || '') + '">' +
      '<span class="hint">max ' + (d.maxNameLength || 0) + ' bytes</span></div>' +
      '<div class="field"><span></span><button class="btn primary" id="btn-save">' + icon('edit') + state.t.save + '</button></div>' +
      '</div>';
  }

  function bindButtons() {
    document.getElementById('btn-gpx').addEventListener('click', function () {
      vscode.postMessage({ type: 'exportGpx' });
    });
    document.getElementById('btn-csv').addEventListener('click', function () {
      vscode.postMessage({ type: 'exportCsv' });
    });
    const saveBtn = document.getElementById('btn-save');
    if (saveBtn) saveBtn.addEventListener('click', onSaveDevice);
    document.getElementById('btn-map-toggle').addEventListener('click', toggleMapStyle);
    document.getElementById('btn-compare-clear').addEventListener('click', clearCompare);
  }

  function onSaveDevice() {
    const manufacturer = document.getElementById('dev-manufacturer').value;
    const product = document.getElementById('dev-product').value;
    const name = document.getElementById('dev-name').value;
    const maxLen = (state.device && state.device.maxNameLength) || 0;
    if (new TextEncoder().encode(name).length > maxLen) {
      showMessage(state.t.nameTooLong, true);
      return;
    }
    vscode.postMessage({
      type: 'editDevice',
      edit: {
        manufacturer: manufacturer === '' ? undefined : Number(manufacturer),
        product: product === '' ? undefined : Number(product),
        productName: name === '' ? undefined : name,
      },
    });
  }

  function showMessage(text, isError) {
    const old = document.querySelector('.msg-box');
    if (old) old.remove();
    const box = document.createElement('div');
    box.className = 'msg-box ' + (isError ? 'error-box' : 'success-box');
    box.textContent = text;
    document.getElementById('app').prepend(box);
  }

  function bindTabs() {
    document.querySelectorAll('.seg-tab[data-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        document.querySelectorAll('.seg-tab[data-tab]').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        const key = tab.dataset.tab;
        state.activeMetric = key;
        document.getElementById('axis-tabs').style.display = key === 'laps' ? 'none' : '';
        if (key === 'laps') {
          initLapsChart();
        } else {
          initChart(key);
        }
      });
    });
    document.querySelectorAll('.axis-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.axis-tab').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        state.axisMode = btn.dataset.axis;
        initChart(state.activeMetric);
      });
    });
  }

  function firstTimestamp(records) {
    for (const r of records) {
      if (r.timestamp) return new Date(r.timestamp).getTime();
    }
    return 0;
  }

  function buildSeries(key) {
    const records = state.data.records || [];
    const t0 = firstTimestamp(records);
    const xs = [];
    const recIdx = [];
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (r[key] === undefined) continue;
      if (state.axisMode === 'distance') {
        if (r.distance === undefined) continue;
        xs.push(Math.round(r.distance / 10) / 100);
      } else if (state.axisMode === 'time') {
        if (!r.timestamp) continue;
        xs.push(Math.round((new Date(r.timestamp).getTime() - t0) / 100) / 10);
      } else {
        xs.push(i);
      }
      recIdx.push(i);
    }
    return { xs, recIdx };
  }

  function initChart(key) {
    const el = document.getElementById('chart');
    if (!el) return;
    const unitEl = document.getElementById('chart-unit');
    if (unitEl) unitEl.textContent = METRIC_META[key].unit;
    if (!state.chart) {
      state.chart = echarts.init(el);
      state.chart.on('updateAxisPointer', onAxisPointer);
      state.chart.on('globalout', hideHighlight);
    }
    const { xs, recIdx } = buildSeries(key);
    state.seriesX = xs;
    state.seriesRecIdx = recIdx;
    if (xs.length === 0) {
      state.chart.clear();
      state.chart.setOption({
        title: { text: state.t.noData, left: 'center', top: 'middle', textStyle: { fontSize: 13, color: '#8a93a6', fontWeight: 400 } },
      });
      return;
    }
    const color = METRIC_META[key].color;
    const data = xs.map(function (x, i) { return [x, state.data.records[recIdx[i]][key]]; });
    const isTime = state.axisMode === 'time';
    state.chart.setOption({
      animation: false,
      grid: { left: 52, right: 18, top: 18, bottom: 30 },
      xAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.12)' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#8a93a6',
          fontSize: 11,
          formatter: isTime ? function (v) { return fmtClockSec(v); } : function (v) { return state.axisMode === 'distance' ? v + ' km' : v; },
        },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
        axisLabel: { color: '#8a93a6', fontSize: 11 },
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1c2230',
        borderColor: 'rgba(255,255,255,0.12)',
        textStyle: { color: '#e8ecf4', fontSize: 12 },
        valueFormatter: function (v) { return v === undefined || v === null ? '--' : v + ' ' + METRIC_META[key].unit; },
      },
      series: [{
        type: 'line',
        name: state.t[key],
        data: data,
        showSymbol: false,
        smooth: 0.25,
        sampling: 'lttb',
        large: true,
        lineStyle: { width: 2.5, color: color },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: color + '55' },
            { offset: 1, color: color + '00' },
          ]),
        },
      }],
    });
  }

  function fmtClockSec(v) {
    const sec = Math.max(0, Math.round(v));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function onAxisPointer(e) {
    const info = e.axesInfo && e.axesInfo[0];
    if (!info || state.activeMetric === 'laps') return;
    const x = info.value;
    const xs = state.seriesX;
    if (!xs || xs.length === 0) return;
    let lo = 0, hi = xs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] < x) lo = mid + 1; else hi = mid;
    }
    const recIdx = state.seriesRecIdx[lo];
    const rec = state.data.records[recIdx];
    if (!rec || rec.positionLat === undefined) return;
    if (!state.map) return;
    const p = projectLatLngs([[rec.positionLat, rec.positionLong]])[0];
    if (!state.highlight) {
      state.highlight = L.circleMarker(p, {
        radius: 7, color: '#ffffff', weight: 2, fillColor: '#ffd166', fillOpacity: 1, interactive: false,
      }).addTo(state.map);
    } else {
      state.highlight.setLatLng(p);
    }
  }

  function hideHighlight() {
    if (state.highlight && state.map) {
      state.map.removeLayer(state.highlight);
      state.highlight = null;
    }
  }

  function initLapsChart() {
    const el = document.getElementById('chart');
    if (!el) return;
    const unitEl = document.getElementById('chart-unit');
    if (unitEl) unitEl.textContent = 'km/h';
    if (!state.chart) state.chart = echarts.init(el);
    const laps = (state.data.laps || []).filter(function (l) { return l.totalDistance !== undefined && l.totalDistance > 0; });
    hideHighlight();
    if (laps.length === 0) {
      state.chart.clear();
      state.chart.setOption({
        title: { text: state.t.noData, left: 'center', top: 'middle', textStyle: { fontSize: 13, color: '#8a93a6', fontWeight: 400 } },
      });
      return;
    }
    const bars = laps.map(function (l, i) {
      return { value: l.avgSpeed !== undefined ? Math.round(l.avgSpeed * 10) / 10 : 0, itemStyle: { color: lapColor(i, laps.length) } };
    });
    state.chart.setOption({
      animation: false,
      grid: { left: 52, right: 18, top: 18, bottom: 30 },
      xAxis: {
        type: 'category',
        data: laps.map(function (_, i) { return i + 1; }),
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.12)' } },
        axisTick: { show: false },
        axisLabel: { color: '#8a93a6', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        scale: true,
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
        axisLabel: { color: '#8a93a6', fontSize: 11 },
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1c2230',
        borderColor: 'rgba(255,255,255,0.12)',
        textStyle: { color: '#e8ecf4', fontSize: 12 },
        formatter: function (params) {
          const l = laps[params[0].dataIndex];
          const lines = [state.t.avgSpeed + ': ' + (Math.round(l.avgSpeed * 10) / 10) + ' km/h'];
          if (l.totalTimerTime !== undefined) lines.push(state.t.lapTime + ': ' + fmtDuration(l.totalTimerTime));
          if (l.totalDistance !== undefined) lines.push(state.t.distance + ': ' + (l.totalDistance / 1000).toFixed(2) + ' km');
          if (l.avgHeartRate !== undefined) lines.push(state.t.avgHr + ': ' + l.avgHeartRate + ' bpm');
          return lines.join('<br>');
        },
      },
      series: [{
        type: 'bar',
        name: state.t.laps,
        data: bars,
        barMaxWidth: 26,
        itemStyle: { borderRadius: [4, 4, 0, 0] },
      }],
    });
  }

  function lapColor(i, n) {
    const hue = 210 - Math.round((i / Math.max(1, n - 1)) * 60);
    return 'hsl(' + hue + ', 85%, 60%)';
  }

  function initMap() {
    const el = document.getElementById('map');
    if (!el) return;
    if (!state.map) {
      state.map = L.map(el, {
        zoomControl: true,
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      });
      state.map.attributionControl.setPrefix(false);
    }
    if (state.tileLayer) state.map.removeLayer(state.tileLayer);
    const provider = state.mapProvider;
    state.tileLayer = L.tileLayer(providerTileUrl(provider), {
      attribution: providerAttr(provider),
      maxZoom: provider === 'amap' ? 18 : 19,
      subdomains: provider === 'amap' ? '1234' : 'abcd',
    }).addTo(state.map);
    state.tileLayer.on('load', function () {
      state.map.invalidateSize();
      runMapDiag();
    });
    if (state.route) state.route.remove();
    if (state.highlight) { state.map.removeLayer(state.highlight); state.highlight = null; }
    const pts = (state.data.records || []).filter(function (r) {
      return r.positionLat !== undefined && r.positionLong !== undefined;
    });
    if (pts.length === 0) {
      el.insertAdjacentHTML('afterbegin', '<div class="msg-box error-box">' + state.t.noGps + '</div>');
      return;
    }
    let latlngs = pts.map(function (p) { return [p.positionLat, p.positionLong]; });
    if (latlngs.length > 4000) {
      const step = Math.ceil(latlngs.length / 4000);
      latlngs = latlngs.filter(function (_, i) { return i % step === 0; });
      latlngs.push([pts[pts.length - 1].positionLat, pts[pts.length - 1].positionLong]);
    }
    latlngs = projectLatLngs(latlngs);
    L.polyline(latlngs, { color: 'rgba(255,255,255,0.25)', weight: 6, opacity: 0.8 }).addTo(state.map);
    state.route = L.polyline(latlngs, { color: '#4da3ff', weight: 3.5, opacity: 0.95 }).addTo(state.map);
    state.map.fitBounds(state.route.getBounds(), { padding: [24, 24] });
    const startP = projectLatLngs([[pts[0].positionLat, pts[0].positionLong]])[0];
    const endP = projectLatLngs([[pts[pts.length - 1].positionLat, pts[pts.length - 1].positionLong]])[0];
    L.circleMarker(startP, { radius: 6, color: '#ffffff', weight: 2, fillColor: '#2ec27e', fillOpacity: 1 })
      .addTo(state.map)
      .bindTooltip('Start', { direction: 'top' });
    L.circleMarker(endP, { radius: 6, color: '#ffffff', weight: 2, fillColor: '#ff5f6d', fillOpacity: 1 })
      .addTo(state.map)
      .bindTooltip('End', { direction: 'top' });
    drawCompare();
    setTimeout(function () { if (state.map) state.map.invalidateSize(); }, 300);
  }

  function runMapDiag() {
    var map = state.map;
    var el = document.getElementById('map');
    var first = (state.data.records || []).filter(function (r) { return r.positionLat !== undefined; })[0];
    if (!map || !el || !first) return;
    var diag = document.getElementById('map-diag');
    if (state.mapProvider === 'amap') {
      if (diag) diag.textContent = 'AMap';
      return;
    }
    var latlng = L.latLng(first.positionLat, first.positionLong);
    var cp = map.latLngToContainerPoint(latlng);
    var tile = document.querySelector('.leaflet-tile');
    if (!tile) return;
    var tm = tile.src.match(/\/(\d+)\/(\d+)\/(\d+)(@2x)?\.png/);
    if (!tm) return;
    var z = +tm[1], tx = +tm[2], ty = +tm[3];
    var n = Math.pow(2, z), scale = 256 * n;
    var globPx = (latlng.lng + 180) / 360 * scale;
    var globPy = (1 - Math.asinh(Math.tan(latlng.lat * Math.PI / 180)) / Math.PI) / 2 * scale;
    var tRect = tile.getBoundingClientRect();
    var mRect = el.getBoundingClientRect();
    var ex = (tRect.left - mRect.left) + (globPx - tx * 256);
    var ey = (tRect.top - mRect.top) + (globPy - ty * 256);
    var dx = cp.x - ex, dy = cp.y - ey;
    var diag = document.getElementById('map-diag');
    if (diag) {
      diag.textContent = 'DIAG dx=' + dx.toFixed(1) + ' dy=' + dy.toFixed(1) + ' dpr=' + window.devicePixelRatio + ' size=' + map.getSize().x + 'x' + map.getSize().y + ' z=' + map.getZoom() + ' tiles=' + document.querySelectorAll('.leaflet-tile').length;
    }
    vscode.postMessage({
      type: 'diag',
      dx: Math.round(dx * 100) / 100,
      dy: Math.round(dy * 100) / 100,
      dpr: window.devicePixelRatio,
      sizeX: map.getSize().x,
      sizeY: map.getSize().y,
      zoom: map.getZoom(),
      tiles: document.querySelectorAll('.leaflet-tile').length,
      ua: navigator.userAgent,
      cspViolations: (window.__cspViolations || []).slice(0, 10),
    });
  }

  function toggleMapStyle() {
    const idx = PROVIDERS.indexOf(state.mapProvider);
    state.mapProvider = PROVIDERS[(idx + 1) % PROVIDERS.length];
    const btn = document.getElementById('btn-map-toggle');
    const nextProvider = state.mapProvider;
    btn.innerHTML = icon(nextProvider === 'carto-dark' ? 'sun' : nextProvider === 'carto-light' ? 'moon' : 'activity') + providerLabel(nextProvider);
    if (state.map) {
      initMap();
    }
  }

  function drawCompare() {
    if (state.compareRoute && state.map) state.map.removeLayer(state.compareRoute);
    state.compareRoute = null;
    if (!state.compare || !state.map) return;
    const pts = (state.compare.records || []).filter(function (r) {
      return r.positionLat !== undefined && r.positionLong !== undefined;
    });
    if (pts.length < 2) return;
    let latlngs = pts.map(function (p) { return [p.positionLat, p.positionLong]; });
    if (latlngs.length > 4000) {
      const step = Math.ceil(latlngs.length / 4000);
      latlngs = latlngs.filter(function (_, i) { return i % step === 0; });
      latlngs.push([pts[pts.length - 1].positionLat, pts[pts.length - 1].positionLong]);
    }
    latlngs = projectLatLngs(latlngs);
    state.compareRoute = L.polyline(latlngs, { color: '#ffab40', weight: 3, opacity: 0.95, dashArray: '6 6' }).addTo(state.map);
  }

  function updateCompareBar() {
    const bar = document.getElementById('compare-bar');
    const label = document.getElementById('compare-label');
    if (!bar || !label) return;
    if (!state.compare) {
      bar.style.display = 'none';
      return;
    }
    const a = state.compare;
    const s = a.session || {};
    const parts = [];
    parts.push(esc((a.fileId && a.fileId.productName) || '?'));
    if (s.totalDistance !== undefined) parts.push((s.totalDistance / 1000).toFixed(2) + ' km');
    parts.push(fmtDuration(s.totalTimerTime !== undefined ? s.totalTimerTime : s.totalElapsedTime));
    if (s.avgSpeed !== undefined) parts.push(s.avgSpeed.toFixed(1) + ' km/h');
    label.textContent = parts.join(' \u00B7 ');
    bar.style.display = 'flex';
  }

  function clearCompare() {
    if (state.compareRoute && state.map) state.map.removeLayer(state.compareRoute);
    state.compareRoute = null;
    state.compare = null;
    updateCompareBar();
  }

  window.__cspViolations = [];
  window.addEventListener('securitypolicyviolation', function (e) {
    window.__cspViolations.push(e.violatedDirective + ' :: ' + e.blockedURI);
  });

  window.addEventListener('resize', function () {
    if (state.map) state.map.invalidateSize();
  });

  window.addEventListener('message', function (event) {
    const msg = event.data;
    if (!msg || typeof msg.type !== 'string') return;
    switch (msg.type) {
      case 'activityData':
        state.t = (msg.locale === 'zh-cn' ? I18N.zh : I18N.en);
        state.data = msg.activity;
        state.device = msg.device;
        state.compare = null;
        state.compareRoute = null;
        state.highlight = null;
        state.axisMode = 'distance';
        state.activeMetric = 'speed';
        state.mapProvider = defaultProvider();
        if (state.chart) { state.chart.dispose(); state.chart = null; }
        state.map = null;
        state.tileLayer = null;
        state.route = null;
        render();
        break;
      case 'compareData':
        state.compare = msg.activity;
        updateCompareBar();
        drawCompare();
        break;
      case 'error':
        showMessage(msg.message, true);
        break;
      case 'editSuccess':
        showMessage(state.t.editOk, false);
        break;
    }
  });
})();
