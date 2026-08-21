(function () {
  const vscode = acquireVsCodeApi();

  const I18N = {
    zh: {
      duration: '时长', distance: '距离', avgSpeed: '平均速度', maxSpeed: '最大速度',
      avgHr: '平均心率', maxHr: '最大心率', avgCad: '平均踏频', avgPower: '平均功率',
      ascent: '累计爬升', descent: '累计下降', calories: '卡路里',
      speed: '速度', heartRate: '心率', power: '功率', altitude: '海拔',
      map: '轨迹地图', deviceInfo: '设备信息',
      manufacturer: '制造商', product: '产品号', productName: '设备名',
      save: '保存修改', exportGpx: '导出 GPX', exportCsv: '导出 CSV',
      noData: '文件不包含活动数据', noGps: '无 GPS 数据', editOk: '修改成功，已备份原文件为 .fit.bak',
      nameTooLong: '设备名过长',
      speedKmh: '速度 (km/h)', hrBpm: '心率 (bpm)', powerW: '功率 (W)', altM: '海拔 (m)',
    },
    en: {
      duration: 'Duration', distance: 'Distance', avgSpeed: 'Avg Speed', maxSpeed: 'Max Speed',
      avgHr: 'Avg HR', maxHr: 'Max HR', avgCad: 'Avg Cadence', avgPower: 'Avg Power',
      ascent: 'Ascent', descent: 'Descent', calories: 'Calories',
      speed: 'Speed', heartRate: 'Heart Rate', power: 'Power', altitude: 'Altitude',
      map: 'Track Map', deviceInfo: 'Device Info',
      manufacturer: 'Manufacturer', product: 'Product', productName: 'Device Name',
      save: 'Save Changes', exportGpx: 'Export GPX', exportCsv: 'Export CSV',
      noData: 'File contains no activity data', noGps: 'No GPS data', editOk: 'Saved. Original backed up to .fit.bak',
      nameTooLong: 'Device name too long',
      speedKmh: 'Speed (km/h)', hrBpm: 'Heart rate (bpm)', powerW: 'Power (W)', altM: 'Altitude (m)',
    },
  };

  const MANUFACTURERS = [
    { id: 1, label: 'garmin' },
    { id: 32, label: 'wahoo_fitness' },
    { id: 107, label: 'magene' },
    { id: 115, label: 'igpsport' },
  ];

  const state = { t: I18N.zh, data: null, device: null, chart: null, map: null, route: null };

  function fmtDuration(sec) {
    if (sec === undefined || sec === null) return '--';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function render() {
    const app = document.getElementById('app');
    const d = state.data;
    if (!d || (!d.session && d.records.length === 0)) {
      app.innerHTML = '<div class="error-box">' + state.t.noData + '</div>';
      return;
    }
    const s = d.session || {};
    const cards = [
      [state.t.duration, fmtDuration(s.totalTimerTime !== undefined ? s.totalTimerTime : s.totalElapsedTime)],
      [state.t.distance, s.totalDistance !== undefined ? (s.totalDistance / 1000).toFixed(2) + ' km' : '--'],
      [state.t.avgSpeed, s.avgSpeed !== undefined ? s.avgSpeed.toFixed(1) + ' km/h' : '--'],
      [state.t.maxSpeed, s.maxSpeed !== undefined ? s.maxSpeed.toFixed(1) + ' km/h' : '--'],
      [state.t.avgHr, s.avgHeartRate !== undefined ? s.avgHeartRate + ' bpm' : '--'],
      [state.t.maxHr, s.maxHeartRate !== undefined ? s.maxHeartRate + ' bpm' : '--'],
      [state.t.avgCad, s.avgCadence !== undefined ? s.avgCadence + ' rpm' : '--'],
      [state.t.avgPower, s.avgPower !== undefined ? s.avgPower + ' W' : '--'],
      [state.t.ascent, s.totalAscent !== undefined ? s.totalAscent + ' m' : '--'],
      [state.t.calories, s.totalCalories !== undefined ? s.totalCalories + ' kcal' : '--'],
    ];

    app.innerHTML = [
      '<div class="cards">' + cards.map(function (pair) {
        return '<div class="card"><div class="label">' + pair[0] + '</div><div class="value">' + pair[1] + '</div></div>';
      }).join('') + '</div>',
      '<div class="tabs">' +
        ['speed', 'heartRate', 'power', 'altitude'].map(function (k, i) {
          return '<button class="tab' + (i === 0 ? ' active' : '') + '" data-tab="' + k + '">' + state.t[k] + '</button>';
        }).join('') +
        '</div>',
      '<div id="chart" class="chart"></div>',
      '<div class="section-title">' + state.t.map + '</div>',
      '<div id="map" class="map"></div>',
      '<div class="section-title">' + state.t.deviceInfo + '</div>',
      deviceFormHtml(),
      '<div class="btn-row">' +
        '<button class="btn" id="btn-gpx">' + state.t.exportGpx + '</button>' +
        '<button class="btn secondary" id="btn-csv">' + state.t.exportCsv + '</button>' +
        '</div>',
    ].join('');

    bindTabs();
    initChart('speed');
    initMap();
    document.getElementById('btn-gpx').addEventListener('click', function () {
      vscode.postMessage({ type: 'exportGpx' });
    });
    document.getElementById('btn-csv').addEventListener('click', function () {
      vscode.postMessage({ type: 'exportCsv' });
    });
    const saveBtn = document.getElementById('btn-save');
    if (saveBtn) saveBtn.addEventListener('click', onSaveDevice);
  }

  function deviceFormHtml() {
    const d = state.device || {};
    const opts = MANUFACTURERS.map(function (m) {
      return '<option value="' + m.id + '"' + (d.manufacturer === m.id ? ' selected' : '') + '>' + m.label + '</option>';
    }).join('');
    return '<div class="device-form">' +
      '<label>' + state.t.manufacturer +
      '<select id="dev-manufacturer"><option value="">--</option>' + opts + '</select></label>' +
      '<label>' + state.t.product +
      '<input id="dev-product" type="number" min="0" value="' + (d.product !== undefined ? d.product : '') + '"></label>' +
      '<label>' + state.t.productName + ' (max ' + (d.maxNameLength || 0) + ' bytes)' +
      '<input id="dev-name" type="text" maxlength="' + (d.maxNameLength || 0) + '" value="' + (d.productName || '') + '"></label>' +
      '<button class="btn" id="btn-save">' + state.t.save + '</button>' +
      '</div>';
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
    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        document.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        initChart(tab.dataset.tab);
      });
    });
  }

  function chartSeries(key) {
    const recs = (state.data.records || []).filter(function (r) { return r[key] !== undefined; });
    return {
      x: recs.map(function (_, i) { return i; }),
      y: recs.map(function (r) { return r[key]; }),
    };
  }

  const CHART_META = {
    speed: { name: 'speedKmh' },
    heartRate: { name: 'hrBpm' },
    power: { name: 'powerW' },
    altitude: { name: 'altM' },
  };

  function initChart(key) {
    const el = document.getElementById('chart');
    if (!el) return;
    if (!state.chart) state.chart = echarts.init(el);
    const series = chartSeries(key);
    if (series.x.length === 0) {
      state.chart.clear();
      state.chart.setOption({
        title: { text: state.t.noData, left: 'center', top: 'middle', textStyle: { fontSize: 13, color: '#888' } },
      });
      return;
    }
    state.chart.setOption({
      grid: { left: 50, right: 16, top: 16, bottom: 28 },
      xAxis: { type: 'value', minInterval: 1 },
      yAxis: { type: 'value', scale: true },
      tooltip: { trigger: 'axis' },
      series: [{
        type: 'line',
        name: state.t[CHART_META[key].name],
        data: series.y,
        showSymbol: false,
        lineStyle: { width: 1.5 },
        areaStyle: { opacity: 0.08 },
      }],
    });
  }

  function initMap() {
    const el = document.getElementById('map');
    if (!el) return;
    if (!state.map) {
      state.map = L.map(el);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(state.map);
    }
    const pts = (state.data.records || []).filter(function (r) {
      return r.positionLat !== undefined && r.positionLong !== undefined;
    });
    if (state.route) state.route.remove();
    if (pts.length === 0) {
      el.insertAdjacentHTML('afterbegin', '<div class="error-box">' + state.t.noGps + '</div>');
      return;
    }
    state.route = L.polyline(pts.map(function (p) { return [p.positionLat, p.positionLong]; }), { color: '#e34d3c', weight: 3 });
    state.route.addTo(state.map);
    state.map.fitBounds(state.route.getBounds(), { padding: [20, 20] });
    L.circleMarker([pts[0].positionLat, pts[0].positionLong], { radius: 5, color: '#2a9d4a', fillOpacity: 1 }).addTo(state.map);
    L.circleMarker([pts[pts.length - 1].positionLat, pts[pts.length - 1].positionLong], { radius: 5, color: '#e34d3c', fillOpacity: 1 }).addTo(state.map);
  }

  window.addEventListener('message', function (event) {
    const msg = event.data;
    if (!msg || typeof msg.type !== 'string') return;
    switch (msg.type) {
      case 'activityData':
        state.t = (msg.locale === 'zh-cn' ? I18N.zh : I18N.en);
        state.data = msg.activity;
        state.device = msg.device;
        if (state.chart) { state.chart.dispose(); }
        state.chart = null;
        state.map = null;
        state.route = null;
        render();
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
