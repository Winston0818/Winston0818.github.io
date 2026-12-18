/* 李志 · 民谣留声机 —— 播放逻辑 */
(function () {
  'use strict';

  var tracks = window.TRACKS || [];
  var audio = document.getElementById('audio');
  var elTitle = document.getElementById('npTitle');
  var elIndex = document.getElementById('npIndex');
  var elList = document.getElementById('tracklist');
  var elCount = document.getElementById('panelCount');
  var elFill = document.getElementById('progressFill');
  var elProgress = document.getElementById('progress');
  var elCur = document.getElementById('curTime');
  var elDur = document.getElementById('durTime');
  var btnPlay = document.getElementById('playBtn');
  var btnPrev = document.getElementById('prevBtn');
  var btnNext = document.getElementById('nextBtn');

  var current = -1;
  var total = tracks.length;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + pad(s);
  }

  // 构建曲目列表
  function buildList() {
    elCount.textContent = total;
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
      li.addEventListener('click', function () { play(i); });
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
    if (p && p.catch) p.catch(function () { /* 自动播放被拦截时静默 */ });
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

  btnPlay.addEventListener('click', toggle);
  btnNext.addEventListener('click', next);
  btnPrev.addEventListener('click', prev);

  // 点击进度条跳转
  elProgress.addEventListener('click', function (e) {
    if (!isFinite(audio.duration) || audio.duration <= 0) return;
    var rect = elProgress.getBoundingClientRect();
    var ratio = (e.clientX - rect.left) / rect.width;
    ratio = Math.max(0, Math.min(1, ratio));
    audio.currentTime = ratio * audio.duration;
  });

  // 音频事件
  audio.addEventListener('play', function () { document.body.classList.add('playing'); });
  audio.addEventListener('pause', function () { document.body.classList.remove('playing'); });
  audio.addEventListener('ended', next);
  audio.addEventListener('timeupdate', function () {
    var d = audio.duration;
    if (isFinite(d) && d > 0) elFill.style.width = (audio.currentTime / d * 100) + '%';
    elCur.textContent = fmt(audio.currentTime);
  });
  audio.addEventListener('loadedmetadata', function () {
    elDur.textContent = fmt(audio.duration);
    elFill.style.width = '0%';
  });

  // 键盘快捷键
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); prev(); }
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
