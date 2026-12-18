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
  }

  function play(i) {
    if (i === current && !audio.paused) return;
    current = ((i % total) + total) % total;
    var t = tracks[current];
    audio.src = 'audio/' + encodeURIComponent(t.file);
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
  audio.addEventListener('play', function () { document.body.classList.add('playing'); });
  audio.addEventListener('pause', function () { document.body.classList.remove('playing'); });
  audio.addEventListener('ended', next);
  audio.addEventListener('timeupdate', function () {
    if (seeking) return;
    var d = audio.duration;
    var ratio = (isFinite(d) && d > 0) ? (audio.currentTime / d) : 0;
    elFill.style.width = (ratio * 100) + '%';
    elKnob.style.left = (ratio * 100) + '%';
    elCur.textContent = fmt(audio.currentTime);
  });
  audio.addEventListener('loadedmetadata', function () {
    elDur.textContent = fmt(audio.duration);
    elFill.style.width = '0%';
    elKnob.style.left = '0%';
  });

  // 初始化
  buildList();
  if (total > 0) {
    current = 0;
    showTrack(0);
    highlight();
    audio.src = 'audio/' + encodeURIComponent(tracks[0].file);
  }
})();
