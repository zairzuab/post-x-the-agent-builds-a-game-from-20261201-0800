// Starfall Fox — a tiny browser game, written for the make.fun post-X bounty.
// One prompt: "make me a tiny browser game: a fox catching falling stars".
// Move the fox with Left/Right arrows (or A/D, or drag), catch falling stars,
// dodge the rocks. A missed star is just lost points; a rock hit costs one
// of your 3 lives. 60 seconds on the clock. ?autoplay=1 plays itself (used to
// record the gameplay clip). ?record=1 records 14 s of play to window.__recording.
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var AUTOPLAY = params.get('autoplay') === '1';
  var RECORD = params.get('record') === '1';
  var STEPMODE = params.get('step') === '1';

  var W = 1080, H = 1920;
  var GROUND_Y = 1700;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  // ---- state ---------------------------------------------------------------
  var state = {
    score: 0,
    lives: 3,
    timeLeft: 60,
    over: false,
    won: false,
    caught: 0,
    missed: 0,
    t: 0,
  };
  var fox = { x: W / 2, y: GROUND_Y, w: 150, h: 110, speed: 14, tilt: 0 };
  var items = [];          // falling stars and rocks
  var sparks = [];         // catch burst particles
  var keys = {};
  var spawnTimer = 0;
  var flash = 0;           // red flash on rock hit, 0..1

  // pre-rendered glow sprites (shadowBlur is far too slow in software rendering)
  function makeGlow(color) {
    var c = document.createElement('canvas'); c.width = 200; c.height = 200;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(100, 100, 4, 100, 100, 100);
    grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 200, 200);
    return c;
  }
  var starGlow = makeGlow('rgba(255,217,77,0.85)');
  var moonGlow = makeGlow('rgba(247,243,216,0.9)');

  // static background stars, seeded once
  var bgStars = [];
  var seed = 1234567;
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  for (var i = 0; i < 90; i++) {
    bgStars.push({ x: rnd() * W, y: rnd() * 1150, r: 1 + rnd() * 2.4, p: rnd() * Math.PI * 2 });
  }
  // pine silhouettes along the ground
  var pines = [];
  for (var j = 0; j < 14; j++) {
    pines.push({ x: j * 84 + rnd() * 40, h: 120 + rnd() * 150, w: 90 + rnd() * 50 });
  }

  // ---- input ---------------------------------------------------------------
  window.addEventListener('keydown', function (e) { keys[e.key] = true; });
  window.addEventListener('keyup', function (e) { keys[e.key] = false; });
  var dragging = false;
  canvas.addEventListener('pointerdown', function (e) { dragging = true; moveFoxTo(e); });
  canvas.addEventListener('pointermove', function (e) { if (dragging) moveFoxTo(e); });
  window.addEventListener('pointerup', function () { dragging = false; });
  function moveFoxTo(e) {
    var rect = canvas.getBoundingClientRect();
    fox.x = (e.clientX - rect.left) * (W / rect.width);
  }

  // ---- spawning ------------------------------------------------------------
  function spawnItem() {
    var golden = Math.random() < 0.14;
    var rock = !golden && Math.random() < 0.15;
    items.push({
      kind: rock ? 'rock' : 'star',
      golden: golden,
      x: 60 + Math.random() * (W - 120),
      y: -60,
      vy: 6.5 + Math.random() * 4,
      sway: 1 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      r: rock ? 34 : (golden ? 40 : 32),
      rot: 0,
      rotV: (Math.random() - 0.5) * 0.06,
    });
  }

  // ---- update --------------------------------------------------------------
  function update(dt) {
    state.t += dt;
    if (!state.over) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) { state.timeLeft = 0; state.over = true; state.won = state.lives > 0; }
    }

    // fox movement
    var target = null;
    if (AUTOPLAY) {
      var best = null, bestY = -1;
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === 'star' && items[i].y > bestY && items[i].y < GROUND_Y - 120) {
          best = items[i]; bestY = items[i].y;
        }
      }
      if (best) target = best.x;
    } else {
      if (keys['ArrowLeft'] || keys['a'] || keys['A']) target = fox.x - fox.speed * 2;
      if (keys['ArrowRight'] || keys['d'] || keys['D']) target = fox.x + fox.speed * 2;
    }
    if (target !== null) {
      var dx = target - fox.x;
      var step = Math.max(-fox.speed, Math.min(fox.speed, dx));
      fox.x += step;
      fox.tilt = step * 0.02;
    } else {
      fox.tilt *= 0.9;
    }
    fox.x = Math.max(fox.w / 2, Math.min(W - fox.w / 2, fox.x));

    // spawn
    if (!state.over) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) { spawnItem(); spawnTimer = 0.28 + Math.random() * 0.35; }
    }

    // items fall (frozen once the game is over)
    if (!state.over) for (var k = items.length - 1; k >= 0; k--) {
      var it = items[k];
      it.y += it.vy;
      it.x += Math.sin(state.t * 2 + it.phase) * it.sway;
      it.rot += it.rotV;
      // caught? (fox basket is its head/ears zone)
      var caught = Math.abs(it.x - fox.x) < fox.w * 0.62 && it.y > fox.y - 130 && it.y < fox.y + 40;
      if (caught) {
        if (it.kind === 'star') {
          state.score += it.golden ? 25 : 10;
          state.caught++;
          burst(it.x, it.y, it.golden ? '#ffd94d' : '#ffe9a8');
        } else {
          state.lives--;
          flash = 1;
          burst(it.x, it.y, '#ff5a4d');
          if (state.lives <= 0) { state.lives = 0; state.over = true; state.won = false; }
        }
        items.splice(k, 1);
        continue;
      }
      // hit the ground: a missed star is just lost points, never a life —
      // lives are lost only to rock hits
      if (it.y > GROUND_Y + 60) {
        if (it.kind === 'star') state.missed++;
        items.splice(k, 1);
      }
    }

    // particles
    for (var p = sparks.length - 1; p >= 0; p--) {
      var s = sparks[p];
      s.x += s.vx; s.y += s.vy; s.vy += 0.35; s.life -= 0.03;
      if (s.life <= 0) sparks.splice(p, 1);
    }
    if (flash > 0) flash = Math.max(0, flash - 0.04);
  }

  function burst(x, y, color) {
    for (var i = 0; i < 16; i++) {
      var a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 1, color: color });
    }
  }

  // ---- drawing -------------------------------------------------------------
  function drawStar(cx, cy, r, color) {
    ctx.save();
    ctx.translate(cx, cy);
    var gs = r * 3.4;
    ctx.drawImage(starGlow, -gs, -gs, gs * 2, gs * 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 === 0 ? r : r * 0.45;
      var x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawFox() {
    ctx.save();
    ctx.translate(fox.x, fox.y);
    ctx.rotate(fox.tilt);
    // tail
    ctx.fillStyle = '#e86a1c';
    ctx.beginPath();
    ctx.moveTo(-58, 26); ctx.quadraticCurveTo(-118, 10, -104, -42);
    ctx.quadraticCurveTo(-70, -30, -52, -6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-104, -42); ctx.quadraticCurveTo(-92, -18, -72, -22);
    ctx.quadraticCurveTo(-86, -38, -104, -42);
    ctx.closePath(); ctx.fill();
    // body
    ctx.fillStyle = '#f07d22';
    ctx.beginPath();
    ctx.moveTo(-62, 34);
    ctx.quadraticCurveTo(-72, -58, 0, -72);
    ctx.quadraticCurveTo(72, -58, 62, 34);
    ctx.quadraticCurveTo(0, 52, -62, 34);
    ctx.closePath(); ctx.fill();
    // ears
    ctx.fillStyle = '#f07d22';
    ctx.beginPath(); ctx.moveTo(-52, -58); ctx.lineTo(-64, -108); ctx.lineTo(-18, -72); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(52, -58); ctx.lineTo(64, -108); ctx.lineTo(18, -72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1d1d2b';
    ctx.beginPath(); ctx.moveTo(-52, -66); ctx.lineTo(-58, -96); ctx.lineTo(-30, -70); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(52, -66); ctx.lineTo(58, -96); ctx.lineTo(30, -70); ctx.closePath(); ctx.fill();
    // chest
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-34, -20); ctx.quadraticCurveTo(0, -6, 34, -20);
    ctx.quadraticCurveTo(28, 34, 0, 40); ctx.quadraticCurveTo(-28, 34, -34, -20);
    ctx.closePath(); ctx.fill();
    // eyes + nose
    ctx.fillStyle = '#1d1d2b';
    ctx.beginPath(); ctx.arc(-20, -38, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -38, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -14, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawRock(it) {
    ctx.save();
    ctx.translate(it.x, it.y); ctx.rotate(it.rot);
    ctx.fillStyle = '#8a8fa3';
    ctx.beginPath();
    ctx.moveTo(-30, 6); ctx.lineTo(-14, -28); ctx.lineTo(16, -24); ctx.lineTo(30, 4);
    ctx.lineTo(14, 28); ctx.lineTo(-18, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6d7286';
    ctx.beginPath(); ctx.moveTo(-14, -28); ctx.lineTo(16, -24); ctx.lineTo(6, 0); ctx.lineTo(-12, -2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function draw() {
    // night sky
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1026'); sky.addColorStop(0.55, '#1b2450'); sky.addColorStop(0.85, '#3a2b5c'); sky.addColorStop(1, '#0b1026');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // moon
    ctx.save();
    ctx.drawImage(moonGlow, 840 - 260, 210 - 260, 520, 520);
    ctx.fillStyle = '#f7f3d8';
    ctx.beginPath(); ctx.arc(840, 210, 86, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(210,200,160,.5)';
    ctx.beginPath(); ctx.arc(812, 190, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(862, 232, 11, 0, Math.PI * 2); ctx.fill();
    // twinkling background stars
    for (var i = 0; i < bgStars.length; i++) {
      var b = bgStars[i];
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(state.t * 1.5 + b.p));
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // pines
    ctx.fillStyle = '#0e1a2e';
    for (var j = 0; j < pines.length; j++) {
      var p = pines[j];
      ctx.beginPath();
      ctx.moveTo(p.x - p.w / 2, GROUND_Y + 40);
      ctx.lineTo(p.x, GROUND_Y + 40 - p.h);
      ctx.lineTo(p.x + p.w / 2, GROUND_Y + 40);
      ctx.closePath(); ctx.fill();
    }
    // ground
    ctx.fillStyle = '#16233d'; ctx.fillRect(0, GROUND_Y + 40, W, H - GROUND_Y - 40);
    ctx.fillStyle = '#22375e'; ctx.fillRect(0, GROUND_Y + 40, W, 8);
    // falling items
    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      if (it.kind === 'rock') drawRock(it);
      else drawStar(it.x, it.y, it.r, it.golden ? '#ffd94d' : '#ffe9a8');
    }
    // particles
    for (var s = 0; s < sparks.length; s++) {
      var sp = sparks[s];
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // fox
    drawFox();
    // HUD: score
    ctx.fillStyle = 'rgba(8,10,28,.55)';
    ctx.beginPath(); ctx.roundRect(36, 44, 330, 108, 24); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 58px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('★ ' + state.score, 62, 100);
    // HUD: lives
    ctx.fillStyle = 'rgba(8,10,28,.55)';
    ctx.beginPath(); ctx.roundRect(W - 330, 44, 294, 108, 24); ctx.fill();
    ctx.font = '52px system-ui, sans-serif'; ctx.textAlign = 'right';
    var hearts = '';
    for (var l = 0; l < 3; l++) hearts += l < state.lives ? '♥' : '♡';
    ctx.fillStyle = '#ff6b81';
    ctx.fillText(hearts, W - 62, 100);
    // HUD: time bar
    ctx.fillStyle = 'rgba(8,10,28,.55)';
    ctx.beginPath(); ctx.roundRect(36, 176, W - 72, 22, 11); ctx.fill();
    ctx.fillStyle = '#7ee787';
    ctx.beginPath(); ctx.roundRect(36, 176, (W - 72) * (state.timeLeft / 60), 22, 11); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '34px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(Math.ceil(state.timeLeft) + 's', 36, 226);
    // red flash on damage
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,50,' + (flash * 0.28) + ')'; ctx.fillRect(0, 0, W, H); }
    // end overlay
    if (state.over) {
      ctx.fillStyle = 'rgba(8,10,28,.72)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 110px system-ui, sans-serif';
      ctx.fillText(state.won ? 'YOU WIN!' : 'GAME OVER', W / 2, 820);
      ctx.fillStyle = '#fff'; ctx.font = '56px system-ui, sans-serif';
      ctx.fillText('Score  ' + state.score, W / 2, 940);
      ctx.fillStyle = '#c9d4ff'; ctx.font = '44px system-ui, sans-serif';
      ctx.fillText(state.caught + ' stars caught  ·  ' + state.missed + ' missed', W / 2, 1020);
      ctx.fillStyle = '#7ee787'; ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText('made by an AI agent on make.fun', W / 2, 1140);
    }
  }

  // ---- main loop -----------------------------------------------------------
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  if (STEPMODE) {
    // deterministic offline rendering: the recorder steps the game exactly
    // 1/30 s at a time and screenshots each frame (no rAF loop running).
    // Pre-seed stars already in flight so catches start in the first seconds.
    for (var s = 0; s < 7; s++) {
      items.push({
        kind: 'star', golden: s === 3,
        x: 120 + Math.random() * (W - 240), y: 150 + s * 190,
        vy: 6.5 + Math.random() * 3, sway: 1.5, phase: Math.random() * 6.28,
        r: s === 3 ? 40 : 32, rot: 0, rotV: 0.02,
      });
    }
    draw();
    window.__step = function (dt) { update(dt); draw(); };
    window.__state = function () {
      return { score: state.score, lives: state.lives, caught: state.caught,
        missed: state.missed, timeLeft: Math.round(state.timeLeft * 10) / 10 };
    };
  } else {
    requestAnimationFrame(frame);
  }

  // ---- recording -----------------------------------------------------------
  if (RECORD) {
    window.__done = false;
    window.__recording = null;
    var stream = canvas.captureStream(30);
    var rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 2500000 });
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      var blob = new Blob(chunks, { type: 'video/webm' });
      var reader = new FileReader();
      reader.onloadend = function () { window.__recording = reader.result; window.__done = true; };
      reader.readAsDataURL(blob);
    };
    // warm up 1 s so the scene is alive, then record 14 s
    setTimeout(function () { rec.start(250); setTimeout(function () { rec.stop(); }, 14000); }, 1000);
  }
})();
