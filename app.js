/* 李志 · 民谣留声机 —— 播放逻辑（手机优先） */
(function () {
  'use strict';

  var tracks = window.TRACKS || [];
  var audio = document.getElementById('audio');
  var elTitle = document.getElementById('npTitle');
  var elIndex = document.getElementById('npIndex');
  var elList = document.getElementById('tracklist');
  var elCount = document.getElementById('panelCount');
  var elFill = document.getElementById('progressFill');
  var elKnob = document.getElementById('progressKnob');
  var elProgress = document.getElementById('progress');
  var elCur = document.getElementById('curTime');
  var elDur = document.getElementById('durTime');
  var btnPlay = document.getElementById('playBtn');
  var btnPrev = document.getElementById('prevBtn');
  var btnNext = document.getElementById('nextBtn');
  var btnRew = document.getElementById('rewBtn');
  var btnFf = document.getElementById('ffBtn');
  var btnOpen = document.getElementById('openList');
  var btnClose = document.getElementById('closeList');
  var mask = document.getElementById('mask');
  var sheet = document.getElementById('sheet');

  var current = -1;
  var total = tracks.length;
  var seeking = false;   // 拖动进度条中
  var lastPosSync = 0;   // 上次同步给系统的播放位置

  /* ===== 系统媒体会话：锁屏 / 通知栏控制，并尽量让音频在息屏后继续播放 ===== */
  var hasMS = ('mediaSession' in navigator);
  var coverURL = '';

  // 用 canvas 生成一张黑胶封面作为锁屏 / 通知栏的专辑图，无需额外图片文件
  function makeCover() {
    try {
      var c = document.createElement('canvas');
      c.width = c.height = 512;
      var g = c.getContext('2d');
      g.fillStyle = '#161310';
      g.fillRect(0, 0, 512, 512);
      var cx = 256, cy = 232, r = 178;
      var grad = g.createRadialGradient(cx, cy, 18, cx, cy, r);
      grad.addColorStop(0, '#2b2723');
      grad.addColorStop(1, '#0d0c0a');
      g.fillStyle = grad;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.055)';
      for (var i = 0; i < 24; i++) {
        g.beginPath(); g.arc(cx, cy, 62 + i * 4.7, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = '#a8482a';
      g.beginPath(); g.arc(cx, cy, 56, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f3e0c0';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 40px "Songti SC", serif'; g.fillText('民谣', cx, cy + 8);
      g.font = '15px Georgia'; g.fillText('LI ZHI', cx, cy - 28);
      g.fillStyle = '#100e0c';
      g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c8a45c'; g.font = '19px Georgia';
      g.fillText('33 1/3 RPM · FOLK RECORDS', 256, 470);
      return c.toDataURL('image/png');
    } catch (e) { return ''; }
  }

  if (hasMS) {
    coverURL = makeCover();
    // 注意：媒体控制条上系统只按已注册的 action 决定显示哪些按钮，
    // 紧凑视图里 seek 会挤掉切歌按钮。这里只注册切歌 + 播放暂停，
    // 让锁屏/通知栏显示 上一曲 / 播放暂停 / 下一曲。页面内的快进快退按钮不受影响。
    var handlers = {
      play: function () { if (audio.paused) toggle(); },
      pause: function () { if (!audio.paused) audio.pause(); },
      previoustrack: function () { prev(); },
      nexttrack: function () { next(); }
    };
    Object.keys(handlers).forEach(function (action) {
      try { navigator.mediaSession.setActionHandler(action, handlers[action]); } catch (e) {}
    });
  }

  // 同步曲目信息到锁屏 / 通知栏
  function syncMediaSession() {
    if (!hasMS || current < 0) return;
    var t = tracks[current];
    var meta = { title: t.name, artist: '李志', album: '民谣留声机' };
    if (coverURL) meta.artwork = [{ src: coverURL, sizes: '512x512', type: 'image/png' }];
    try {
      navigator.mediaSession.metadata = new MediaMetadata(meta);
    } catch (e) {
      try { navigator.mediaSession.metadata = meta; } catch (e2) {}
    }
    try { navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing'; } catch (e) {}
    syncPosition();
  }

  // 同步播放进度，让锁屏进度条可用
  function syncPosition() {
    if (!hasMS || !isFinite(audio.duration) || audio.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(audio.currentTime, audio.duration)
      });
    } catch (e) {}
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + pad(s);
  }

  // 构建曲目列表
  function buildList() {
    elCount.textContent = total + ' 首 · 李志';
    var frag = document.createDocumentFragment();
    tracks.forEach(function (t, i) {
      var li = document.createElement('li');
      li.dataset.index = i;
      var no = document.createElement('span');
      no.className = 'track-no';
      no.textContent = pad(i + 1);
      var name = document.createElement('span');
      name.className = 'track-name';
      name.textContent = t.name;
      var eq = document.createElement('span');
      eq.className = 'track-eq';
      eq.innerHTML = '<i></i><i></i><i></i>';
      li.appendChild(no);
      li.appendChild(name);
      li.appendChild(eq);
      li.addEventListener('click', function () {
        play(i);
        closeSheet();
      });
      frag.appendChild(li);
    });
    elList.appendChild(frag);
  }

  function highlight() {
    var items = elList.children;
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('active', i === current);
    }
    var active = elList.querySelector('li.active');
    if (active) {
      var box = active.getBoundingClientRect();
      var listBox = elList.getBoundingClientRect();
      if (box.top < listBox.top || box.bottom > listBox.bottom) {
        active.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function showTrack(i) {
    var t = tracks[i];
    elTitle.textContent = t.name;
    elIndex.textContent = pad(i + 1) + ' / ' + total;
    document.title = t.name + ' · 李志';
    syncMediaSession();
  }

  // 音频地址：优先走 jsDelivr（国内加速），失败自动回退原站。
  // 分卷仓库各约 128MB，低于 jsDelivr 150MB 软限制，可被真正缓存。
  var CDN_A = 'https://cdn.jsdelivr.net/gh/Winston0818/lizhi-audio-a@main/';
  var CDN_B = 'https://cdn.jsdelivr.net/gh/Winston0818/lizhi-audio-b@main/';
  function cdnSrc(t) {
    var base = t.no < 42 ? CDN_A : CDN_B;
    return base + encodeURIComponent(t.file);
  }

  function play(i) {
    if (i === current && !audio.paused) return;
    current = ((i % total) + total) % total;
    var t = tracks[current];
    // 加载失败时只回退一次，避免死循环
    audio.dataset.fallback = '';
    audio.src = cdnSrc(t);
    showTrack(current);
    highlight();
    var p = audio.play();
    if (p && p.catch) p.catch(function () {});
  }

  function toggle() {
    if (current < 0) { play(0); return; }
    if (audio.paused) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    } else {
      audio.pause();
    }
  }

  function next() { play(current + 1); }
  function prev() { play(current - 1); }

  // 快退 / 快进 15 秒
  function seekBy(sec) {
    if (!isFinite(audio.duration) || audio.duration <= 0) return;
    var t = audio.currentTime + sec;
    audio.currentTime = Math.max(0, Math.min(audio.duration, t));
    syncPosition();
  }

  // 列表抽屉
  function openSheet() {
    sheet.classList.add('show');
    mask.classList.add('show');
  }
  function closeSheet() {
    sheet.classList.remove('show');
    mask.classList.remove('show');
  }

  btnPlay.addEventListener('click', toggle);
  btnNext.addEventListener('click', next);
  btnPrev.addEventListener('click', prev);
  btnRew.addEventListener('click', function () { seekBy(-15); });
  btnFf.addEventListener('click', function () { seekBy(15); });
  btnOpen.addEventListener('click', openSheet);
  btnClose.addEventListener('click', closeSheet);
  mask.addEventListener('click', closeSheet);

  // 进度条：点击 + 拖动均可跳转
  function seekFromEvent(e) {
    if (!isFinite(audio.duration) || audio.duration <= 0) return;
    var rect = elProgress.getBoundingClientRect();
    var x = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
    var ratio = (x - rect.left) / rect.width;
    ratio = Math.max(0, Math.min(1, ratio));
    audio.currentTime = ratio * audio.duration;
    elFill.style.width = (ratio * 100) + '%';
    elKnob.style.left = (ratio * 100) + '%';
    elCur.textContent = fmt(audio.currentTime);
    syncPosition();
  }
  elProgress.addEventListener('pointerdown', function (e) {
    seeking = true;
    elProgress.setPointerCapture && elProgress.setPointerCapture(e.pointerId);
    seekFromEvent(e);
  });
  elProgress.addEventListener('pointermove', function (e) {
    if (seeking) seekFromEvent(e);
  });
  elProgress.addEventListener('pointerup', function () { seeking = false; });
  elProgress.addEventListener('pointercancel', function () { seeking = false; });

  // 音频事件
  audio.addEventListener('play', function () {
    document.body.classList.add('playing');
    try { navigator.mediaSession && (navigator.mediaSession.playbackState = 'playing'); } catch (e) {}
  });
  audio.addEventListener('pause', function () {
    document.body.classList.remove('playing');
    try { navigator.mediaSession && (navigator.mediaSession.playbackState = 'paused'); } catch (e) {}
  });
  audio.addEventListener('ended', next);
  audio.addEventListener('timeupdate', function () {
    if (seeking) return;
    var d = audio.duration;
    var ratio = (isFinite(d) && d > 0) ? (audio.currentTime / d) : 0;
    elFill.style.width = (ratio * 100) + '%';
    elKnob.style.left = (ratio * 100) + '%';
    elCur.textContent = fmt(audio.currentTime);
    // 每 5 秒同步一次进度给系统，避免频繁调用
    if (Math.abs(audio.currentTime - lastPosSync) >= 5 || audio.currentTime < lastPosSync) {
      lastPosSync = audio.currentTime;
      syncPosition();
    }
  });
  audio.addEventListener('loadedmetadata', function () {
    elDur.textContent = fmt(audio.duration);
    elFill.style.width = '0%';
    elKnob.style.left = '0%';
    syncPosition();
  });
  // CDN 加载失败时回退到原站同目录（只在未回退过时执行一次）
  audio.addEventListener('error', function () {
    if (current < 0 || audio.dataset.fallback === '1') return;
    audio.dataset.fallback = '1';
    audio.src = 'audio/' + encodeURIComponent(tracks[current].file);
    var p = audio.play();
    if (p && p.catch) p.catch(function () {});
  });

  // 初始化
  buildList();
  if (total > 0) {
    current = 0;
    showTrack(0);
    highlight();
    audio.dataset.fallback = '';
    audio.src = cdnSrc(tracks[0]);
  }
})();
