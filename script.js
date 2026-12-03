// no warning - xmas jam
// intro -> frozen fair (survive 11:59 -> 12:00) -> key -> gingerbread grotto -> boss -> christmas
// art/ elves/ audio/ files are all optional, everything has a drawn version

const cv = document.getElementById('c'), ctx = cv.getContext('2d')
const W = 960, H = 600
const $ = id => document.getElementById(id)
const rand = (a, b) => a + Math.random() * (b - a)
const irand = (a, b) => Math.floor(rand(a, b + 1))
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const lerp = (a, b, t) => a + (b - a) * t
const DEBUG = false

/* ========== SETTINGS ========== */
const CFG = {
  playerName: 'Sam',
  // bpm for the scene cuts. offset = where beat 1 is (seconds)
  calmBpm: 76, calmOffset: .12, cutBeats: 2, // calm = home
  fairBpm: 99, fairOffset: .23, // dramatic = shooting + boss
  creepyBpm: 92, creepyOffset: 1.11, // creepy = midnight + the grotto
  fairTime: 60, // 11:59 -> 12:00
  hearts: 3,
  ammo: 6, reloadTime: 1.1, fireRate: .19,
  maxElves: 9, spawnStart: 1.1, spawnEnd: .58,
  // elfSpeed: [.55, .8], // way too easy, nobody ever lost
  elfSpeed: [.85, 1.12],
  mercy: .18, // each time you bounce back it gets this much easier
  bossHp: 50, reflectDmg: 5,
  bossAmmo: 14, bossReload: .7, // more snowballs for the boss
}

//////// assets
const IMG_FILES = { you: 'art/you.png', mom: 'art/mom.png', zara: 'art/zara.png', leo: 'art/leo.png' }
const IMG = {}
for (const k in IMG_FILES) {
  const o = { im: new Image(), ok: false }
  o.im.onload = () => o.ok = true
  o.im.src = IMG_FILES[k]
  IMG[k] = o
}
const spr = k => IMG[k] && IMG[k].ok ? IMG[k].im : null

const SND = {}
;['calm', 'dramatic', 'creepy', 'bells', 'tick', 'chime', 'glitch', 'whoosh', 'throw', 'hit', 'pop',
  'reload', 'hurt', 'caught', 'laugh', 'door', 'win', 'wind', 'roar', 'key'].forEach(n => {
  const o = { a: new Audio(), ok: false }
  o.a.addEventListener('canplaythrough', () => o.ok = true, { once: true })
  o.a.onerror = () => {}
  o.a.preload = 'auto'
  o.a.src = 'audio/' + n + '.mp3'
  SND[n] = o
})
let muted = false, musicT0 = performance.now(), musicBpm = 100, musicOff = 0
function sfx(n, v = 1) {
  const o = SND[n]
  if (muted || !o || !o.ok) return
  const a = o.a.cloneNode(); a.volume = v; a.play().catch(() => {})
}

/* music goes through web audio now. the <audio> way kept getting blocked on some setups
   falls back to <audio> if web audio isnt there or cant decode */
let AC = null, musicGain = null, BUF = {}, src = null, curMusic = null
let want = null // what should be playing { n, rate }
let srcStart = 0, srcRate = 1, soundOk = false
function initAudio() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)()
      musicGain = AC.createGain(); musicGain.gain.value = muted ? 0 : .6; musicGain.connect(AC.destination)
      for (const n of ['calm', 'dramatic', 'creepy']) {
        // fetch doesnt work if you just double click the file (file://) so it falls back to <audio>
        fetch('audio/' + n + '.mp3').then(r => r.arrayBuffer()).then(ab => AC.decodeAudioData(ab))
          .then(buf => { BUF[n] = buf; if (want && want.n === n) startWant() })
          .catch(() => { BUF[n] = 'bad'; if (want && want.n === n) startWant() })
      }
    }
    if (AC.state === 'suspended') AC.resume().then(soundStatus, soundStatus)
  } catch (e) { AC = null }
  soundStatus()
}
function soundStatus() {
  const running = (AC && AC.state === 'running') || (curMusic && !curMusic.paused)
  if (running) soundOk = true
  $('muteBtn').textContent = muted ? 'Sound: off' : (running || !want ? 'Sound: on' : 'Sound blocked: click me')
}
let srcGain = null
function startWant() {
  if (!want || src || curMusic) return
  const buf = BUF[want.n]
  if (AC && buf && buf !== 'bad') {
    src = AC.createBufferSource(); src.buffer = buf; src.loop = true
    srcGain = AC.createGain(); srcGain.gain.setValueAtTime(0, AC.currentTime); srcGain.gain.linearRampToValueAtTime(1, AC.currentTime + want.fadeIn)
    src.playbackRate.value = want.rate; src.connect(srcGain); srcGain.connect(musicGain); src.start()
    srcStart = AC.currentTime; srcRate = want.rate
  } else if (!AC || buf === 'bad') { // fallback to <audio>
    const o = SND[want.n]; if (!o) return
    o.a.loop = true; o.a.volume = .6; o.a.currentTime = 0; o.a.playbackRate = want.rate
    curMusic = o.a
    if (!muted) o.a.play().then(soundStatus, soundStatus)
  }
  soundStatus()
}
function music(n, bpm = 100, off = 0, rate = 1, fadeIn = .6) {
  if (want && want.n === n && want.rate === rate) return // already on, dont restart it
  stopMusic()
  musicT0 = performance.now(); musicBpm = bpm; musicOff = off
  want = { n, rate, fadeIn }
  initAudio()
  startWant()
}
// music never cuts off, it always fades
function stopMusic(fade = 1.2) {
  if (src) {
    const t = AC.currentTime, g = srcGain.gain
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade)
    try { src.stop(t + fade + .05) } catch (e) {}
    src = null
  }
  if (curMusic) {
    const a = curMusic, v0 = a.volume, t0 = performance.now()
    const iv = setInterval(() => { const u = (performance.now() - t0) / (fade * 1000); if (u >= 1) { a.pause(); clearInterval(iv) } else a.volume = v0 * (1 - u) }, 30)
    curMusic = null
  }
  want = null
}
// broken music box tick (time is wrong in there). audio/tick.mp3 replaces it if you add one
const BOX = [587.3, 698.5, 880, 1046.5, 1174.7, 1396.9] // d minor-ish
let boxI = 0
function tick(v = .25) {
  if (SND.tick.ok) { sfx('tick', v); return }
  if (!AC || muted) return
  const t = AC.currentTime, f = BOX[(boxI++ * 3) % BOX.length] * Math.pow(2, rand(-.04, .04))
  for (const [mul, a] of [[1, 1], [2.01, .3], [3, .12]]) {
    const o = AC.createOscillator(), g = AC.createGain()
    o.type = 'sine'; o.frequency.value = f * mul
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4)
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1.5)
  }
}
// radio dying (slower + lower)
function setRate(r) {
  if (src && AC) { srcStart = AC.currentTime - (AC.currentTime - srcStart) * srcRate / r; srcRate = r; src.playbackRate.value = r }
  if (curMusic) { curMusic.preservesPitch = false; curMusic.webkitPreservesPitch = false; curMusic.playbackRate = r }
}
const musicRate = () => src ? srcRate : curMusic ? curMusic.playbackRate : 1
function musicPause() { if (AC) AC.suspend(); if (curMusic) curMusic.pause() }
function musicResume() { if (muted) return; if (AC) AC.resume(); if (curMusic) curMusic.play().catch(() => {}) }
function toggleMute() {
  muted = !muted
  if (musicGain) musicGain.gain.value = muted ? 0 : .6
  if (curMusic) muted ? curMusic.pause() : curMusic.play().catch(() => {})
  if (muted) SND.bells.a.pause()
  soundStatus()
}
function mTime() {
  if (src && AC.state === 'running') return ((AC.currentTime - srcStart) * srcRate) % src.buffer.duration
  const a = curMusic
  if (a && a.readyState >= 2 && !a.paused && a.currentTime > 0) return a.currentTime
  return (performance.now() - musicT0) / 1000
}
// every click tries to unlock audio again. some browsers want it more than once
addEventListener('pointerdown', () => { initAudio(); if (curMusic && curMusic.paused && !muted) curMusic.play().then(soundStatus, soundStatus) })
addEventListener('keydown', () => initAudio())
function beatPhase() {
  const x = (mTime() - musicOff) / (60 / musicBpm)
  return ((x % 1) + 1) % 1
}
const pulse = () => Math.pow(1 - beatPhase(), 3)

// colour drain. 1 = normal 0 = grey
let sat = 1, satTarget = 1
const setSat = v => satTarget = clamp(v, 0, 1)

let state = 'title' // title intro play paused scare ending win
let howBack = 'title'
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === id))
  $('wrap').classList.toggle('aiming', id === 'hud')
}
const fade = on => $('fade').style.opacity = on ? 1 : 0

/* ========== STORY STUFF ========== */
let token = 0
class Abort {}
const guard = t => { if (t !== token) throw new Abort() }
const wait = ms => new Promise(r => setTimeout(r, ms))
let clickResolve = null, typing = false, typeTimer = null, finishTyping = null, speaker = ''
let skipTo = null // what the skip button does right now

function advance() {
  if (typing) { finishTyping(); return }
  if (clickResolve) { const r = clickResolve; clickResolve = null; r() }
}
function typeOut(el, text) {
  return new Promise(res => {
    typing = true; el.textContent = ''
    let i = 0
    finishTyping = () => { clearInterval(typeTimer); el.textContent = text; typing = false; res() }
    typeTimer = setInterval(() => { i++; el.textContent = text.slice(0, i); if (i >= text.length) finishTyping() }, 26)
  })
}
async function line(t, who, text, mode) {
  $('dialog').className = mode + ' show'
  $('dName').textContent = who
  speaker = who
  $('dHint').style.visibility = 'hidden'
  await typeOut($('dText'), text); guard(t)
  $('dHint').style.visibility = 'visible'
  await new Promise(r => clickResolve = r); guard(t)
}
const say = (t, who, text) => line(t, who, text, 'box')
const sub = (t, text) => line(t, '', text, 'sub') // narrator
const narr = (t, text) => line(t, '', text, 'narr') // narrator on black
const titleCard = (t, text) => line(t, '', text, 'title')
function hideDialog() { $('dialog').className = ''; speaker = '' }
async function onBeat(t, every = 4) {
  const b = 60 / musicBpm * every
  const now = mTime() - musicOff
  const next = Math.ceil((now + .05) / b) * b
  const rate = musicRate()
  await wait((next - now) * 1000 / rate); guard(t)
}
// cut to a new scene on the beat
async function cut(t, scene, cast = []) {
  hideDialog()
  await onBeat(t, CFG.cutBeats)
  room.scene = scene; room.cast = cast; room.flash = 1; room.st = 0
  sfx('whoosh', .5)
  await wait(350); guard(t)
}
function startStory(skip) {
  stopStory()
  skipTo = skip
  $('skipBtn').classList.toggle('show', !!skip)
  return token
}
function stopStory() {
  token++
  clickResolve = null
  clearInterval(typeTimer); typing = false
  hideDialog()
  $('skipBtn').classList.remove('show')
}

//////// characters (from the refs until the real art is in)
// thick outline, pink shading down one side, line eyes, hatched blush, puffy hair w/ swirls
const SHADE = 'rgba(214,120,220,.3)'
const CHARS = {
  You: { img: 'you', skin: '#fff3ea', top: '#d8333f', band: '#fff', legs: '#34508f', hair: '#5a3420', shine: '#8a5a3a', hairStyle: 'short' },
  Mom: { img: 'mom', skin: '#fde3cf', top: '#2f8a5a', band: '#ffd9e0', legs: '#4a3a6a', hair: '#9a4a24', shine: '#d07a4a', hairStyle: 'bun' },
  Zara: { img: 'zara', skin: '#b07a58', top: '#ff8ab0', band: '#fff', legs: '#3a3a4a', hair: '#2a1a14', shine: '#5a3a2a', hairStyle: 'curly' },
  Leo: { img: 'leo', skin: '#fff0e0', top: '#3a7fd8', band: '#ffd23f', legs: '#5a4430', hair: '#e8b84a', shine: '#fff0a0', hairStyle: 'spiky' },
  Santa: { skin: '#fff3ea', top: '#c8202c', band: '#fff', legs: '#c8202c', hair: '#e8e4dc', shine: '#fff', hairStyle: 'short', santa: true },
}
const HAIR = {
  short: { c: [[-3.6, 1.2, 2.2], [-1.6, -.2, 2.6], [1.4, -.2, 2.6], [3.6, 1.2, 2.2], [0, .4, 2.6]], sw: [[.6, -1.6, .9]], sh: [[-1.5, -.6], [1.4, -.8]] },
  bun: { c: [[-4.6, 3, 2], [4.6, 3, 2], [-4.4, 5.4, 1.7], [4.4, 5.4, 1.7], [-2.6, .4, 2.6], [2.6, .4, 2.6], [0, 0, 2.6], [0, -3, 2.3]], sw: [[0, -3, 1.1], [-4.6, 3.2, .8]], sh: [[-2.6, 0], [2.2, -.2]] },
  curly: { c: [[-4.8, 4.4, 1.8], [-4.6, 1.6, 1.9], [-3, -.4, 2], [-.8, -1.2, 2], [1.4, -1.2, 2], [3.2, -.4, 2], [4.7, 1.6, 1.9], [4.8, 4.4, 1.8], [0, .6, 2.4]], sw: [[-4.6, 1.6, .8], [-.8, -1.2, .8], [3.2, -.4, .8], [4.8, 4.4, .7]], sh: [[1.4, -1.4]] },
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r) }
function block(c, x, y, w, h, r, fill, lw) {
  rr(c, x, y, w, h, r); c.fillStyle = fill; c.fill()
  c.save(); c.clip(); c.fillStyle = SHADE; c.fillRect(x - 1, y - 1, w * .3, h + 2); c.restore()
  rr(c, x, y, w, h, r); c.lineWidth = lw; c.strokeStyle = '#111'; c.stroke()
}
// rotated limb. ang 0 = straight down. returns where it ends
function limb(c, x, y, len, w, ang, fill, lw) {
  c.save(); c.translate(x, y); c.rotate(ang)
  block(c, -w / 2, 0, w, len, w * .35, fill, lw)
  c.restore()
  return { x: x - Math.sin(ang) * len, y: y + Math.cos(ang) * len }
}
function drawHair(c, x, top, s, ch, lw) {
  if (ch.hairStyle === 'spiky') {
    c.fillStyle = ch.hair; c.strokeStyle = '#111'; c.lineWidth = lw
    c.beginPath(); c.moveTo(x - 5 * s, top + 3.2 * s)
    const pts = [[-4.8, -.4], [-3.4, .6], [-2.6, -1.8], [-1, .2], [0, -2.4], [1.2, .2], [2.6, -1.8], [3.4, .6], [4.8, -.4]]
    for (const [px, py] of pts) c.lineTo(x + px * s, top + py * s)
    c.lineTo(x + 5 * s, top + 3.2 * s); c.quadraticCurveTo(x, top + 1.6 * s, x - 5 * s, top + 3.2 * s); c.closePath(); c.fill(); c.stroke()
    return
  }
  const H = HAIR[ch.hairStyle] || HAIR.short
  c.fillStyle = '#111'
  for (const [cx, cy, r] of H.c) { c.beginPath(); c.arc(x + cx * s, top + cy * s, r * s + lw, 0, 7); c.fill() }
  c.fillStyle = ch.hair
  for (const [cx, cy, r] of H.c) { c.beginPath(); c.arc(x + cx * s, top + cy * s, r * s, 0, 7); c.fill() }
  c.strokeStyle = '#111'; c.lineWidth = lw * .6
  for (const [cx, cy, r] of H.sw) {
    c.beginPath()
    for (let a = 0; a < Math.PI * 3; a += .2) { const rad = r * s * (a / (Math.PI * 3)); c.lineTo(x + cx * s + Math.cos(a) * rad, top + cy * s + Math.sin(a) * rad) }
    c.stroke()
  }
  c.strokeStyle = ch.shine; c.lineWidth = lw * .9; c.lineCap = 'round'
  for (const [cx, cy] of H.sh) { c.beginPath(); c.moveTo(x + cx * s - .7 * s, top + cy * s + .3 * s); c.lineTo(x + cx * s + .7 * s, top + cy * s - .2 * s); c.stroke() }
}
function blush(c, x, y, s, lw, col) {
  c.strokeStyle = col; c.lineWidth = lw * .55; c.lineCap = 'round'
  for (const side of [-1, 1]) for (let i = 0; i < 2; i++) {
    const bx = x + side * 2.8 * s, by = y + .9 * s + i * .55 * s
    c.beginPath(); c.moveTo(bx - 1.1 * s, by + .15 * s); c.quadraticCurveTo(bx - .4 * s, by - .3 * s, bx, by); c.quadraticCurveTo(bx + .4 * s, by + .3 * s, bx + 1.1 * s, by - .1 * s); c.stroke()
  }
}
function drawFace(c, x, y, s, expr, lw) {
  const ex = 1.6 * s, ey = y - .4 * s
  c.lineCap = 'round'
  blush(c, x, y, s, lw, 'rgba(150,140,160,.8)')
  const eyeLine = (px, len = 1.7) => { c.strokeStyle = '#111'; c.lineWidth = lw * 1.1; c.beginPath(); c.moveTo(px, ey - len * s / 2); c.lineTo(px, ey + len * s / 2); c.stroke() }
  const brow = (px, tilt) => { c.strokeStyle = '#111'; c.lineWidth = lw * .55; c.beginPath(); c.moveTo(px - .5 * s, ey - 1.7 * s + tilt * s); c.lineTo(px + .5 * s, ey - 1.7 * s - tilt * s); c.stroke() }
  const shadeBand = () => { c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, ey, 4 * s, 1.5 * s, 0, 0, 7); c.fill() }
  const oval = px => { c.strokeStyle = '#111'; c.lineWidth = lw * .7; c.beginPath(); c.ellipse(px, ey, .55 * s, .95 * s, 0, 0, 7); c.fillStyle = '#fff'; c.fill(); c.stroke() }
  c.strokeStyle = '#111'; c.lineWidth = lw * .7
  const mouth = f => { c.beginPath(); f(); c.stroke() }
  switch (expr) {
    case 'happy':
      eyeLine(x - ex); eyeLine(x + ex); brow(x + ex, .2)
      mouth(() => c.arc(x, y + 1 * s, .9 * s, .2, Math.PI - .2)); break
    case 'pleased':
      for (const px of [x - ex, x + ex]) mouth(() => c.arc(px, ey + .3 * s, .7 * s, Math.PI + .3, -.3))
      mouth(() => c.arc(x, y + 1 * s, 1 * s, .2, Math.PI - .2)); break
    case 'worried':
      eyeLine(x - ex); eyeLine(x + ex); brow(x - ex, -.3); brow(x + ex, .3)
      mouth(() => { c.moveTo(x - .8 * s, y + 1.7 * s); c.quadraticCurveTo(x - .3 * s, y + 1.3 * s, x, y + 1.6 * s); c.quadraticCurveTo(x + .3 * s, y + 1.9 * s, x + .8 * s, y + 1.5 * s) }); break
    case 'sad':
      eyeLine(x - ex); eyeLine(x + ex); brow(x - ex, -.4); brow(x + ex, .4)
      mouth(() => c.arc(x, y + 2.2 * s, .9 * s, Math.PI + .3, -.3)); break
    case 'scared':
      shadeBand(); oval(x - ex); oval(x + ex)
      mouth(() => { c.moveTo(x - .9 * s, y + 1.8 * s); c.quadraticCurveTo(x, y + 1.2 * s, x + .9 * s, y + 1.8 * s) }); break
    case 'shocked':
      oval(x - ex); oval(x + ex); brow(x + ex, .3)
      c.fillStyle = '#fff'; rr(c, x - .9 * s, y + 1 * s, 1.8 * s, 1.4 * s, .3 * s); c.fill(); c.stroke(); break
    case 'angry':
      eyeLine(x - ex); eyeLine(x + ex); brow(x - ex, .4); brow(x + ex, -.4)
      mouth(() => { c.moveTo(x - .9 * s, y + 1.6 * s); c.lineTo(x + .9 * s, y + 1.6 * s) }); break
    case 'blank':
      shadeBand(); eyeLine(x - ex, 1.2); eyeLine(x + ex, 1.2); break
    default:
      eyeLine(x - ex); eyeLine(x + ex); brow(x + ex, .15)
      mouth(() => { c.moveTo(x - .6 * s, y + 1.5 * s); c.lineTo(x + .6 * s, y + 1.5 * s) })
  }
}
// x,y = feet. s = scale, a person is ~26s tall
function drawChar(c, x, y, s, ch, expr = 'calm', bob = 0, tilt = 0) {
  y -= bob
  const lw = Math.max(1.6, s * .55)
  c.lineJoin = 'round'
  block(c, x - 3.8 * s, y - 9.4 * s, 3.6 * s, 9.4 * s, .5 * s, ch.legs, lw)
  block(c, x + .2 * s, y - 9.4 * s, 3.6 * s, 9.4 * s, .5 * s, ch.legs, lw)
  if (ch.santa) { c.fillStyle = '#111'; c.fillRect(x - 4 * s, y - 1.6 * s, 8 * s, 1.6 * s) } // boots
  for (const d of [-1, 1]) {
    c.save(); c.translate(x + d * 4.1 * s, y - 16.4 * s); c.rotate(-d * .12)
    block(c, -1.4 * s, 0, 2.8 * s, 7.6 * s, .6 * s, ch.top, lw)
    c.restore()
  }
  block(c, x - 4 * s, y - 17 * s, 8 * s, 8 * s, .5 * s, ch.top, lw)
  c.fillStyle = ch.band; c.fillRect(x - 3.6 * s, y - 13.6 * s, 7.2 * s, 1.4 * s)
  if (ch.santa) { c.fillStyle = '#111'; c.fillRect(x - 3.6 * s, y - 11 * s, 7.2 * s, 1.2 * s); c.fillStyle = '#ffd23f'; c.fillRect(x - .7 * s, y - 11.2 * s, 1.4 * s, 1.6 * s) }
  else { c.fillStyle = ch.top; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x - 2.7 * s + i * 1.8 * s, y - 12.9 * s, .4 * s, 0, 7); c.fill() } }
  c.save()
  c.translate(x, y - 17 * s); c.rotate(tilt); c.translate(-x, -(y - 17 * s))
  const top = y - 26.4 * s
  block(c, x - 4.7 * s, top, 9.4 * s, 9.8 * s, 3.9 * s, ch.skin, lw)
  drawHair(c, x, top, s, ch, lw)
  if (ch.santa) { // santa hat
    c.fillStyle = '#c8202c'; c.strokeStyle = '#111'; c.lineWidth = lw
    c.beginPath(); c.moveTo(x - 5 * s, top + 1.4 * s); c.quadraticCurveTo(x, top - 7 * s, x + 6.5 * s, top + 1 * s); c.lineTo(x + 5 * s, top + 1.4 * s); c.closePath(); c.fill(); c.stroke()
    block(c, x - 5.4 * s, top + .4 * s, 10.8 * s, 2.2 * s, 1.1 * s, '#fff', lw)
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 6.5 * s, top + 1.6 * s, 1.3 * s, 0, 7); c.fill(); c.stroke()
  }
  drawFace(c, x, top + 5.6 * s, s, expr, lw)
  c.restore()
}

//////// jesters (from the jester refs). tall puppets, floppy horn hoods, blank masks
const JPAL = [
  { hood: '#a8282a', tunic: '#b8302c', trim: '#4f6f55', sash: '#5e7a62', pants: '#6f8c74', boot: '#5a3a2a', glove: '#6a4a3a', sleeve: '#16121a', dia: null },
  { hood: '#9a2426', tunic: '#a02a28', trim: '#c8a24a', sash: '#5e7a62', pants: '#5f7c66', boot: '#4a2e22', glove: '#5a3a2e', sleeve: '#16121a', dia: null },
  { hood: '#2a1418', tunic: '#1a1014', trim: '#c8a24a', sash: '#3a1418', pants: '#6a1a1e', boot: '#16121a', glove: '#e8d8c8', sleeve: '#1a1014', dia: '#7a1a22' },
  { hood: '#8fb8ae', tunic: '#9ec8be', trim: '#e8b0a8', sash: '#e8b0a8', pants: '#9ec8be', boot: '#2a2a2a', glove: '#e8d8c8', sleeve: '#9ec8be', dia: '#e8b0a8' },
  { hood: '#2f8a4f', tunic: '#2f8a4f', trim: '#e8c040', sash: '#5a3a22', pants: '#c8302c', boot: '#c8302c', glove: '#f0d8c0', sleeve: '#2f8a4f', dia: null, stripes: '#e8c040' },
]
const EYES = ['x', 'closed', 'slit', 'mime']
function jesterLook(dark) {
  const p = dark ? JPAL[2] : JPAL[Math.random() < .5 ? irand(0, 1) : irand(2, 4)]
  return { ...p, eyes: EYES[irand(0, 3)], smile: Math.random() < .45, tilt: rand(-.25, .25), balls: Math.random() < .6 }
}
function harlequin(c, x, y, w, h, col) {
  c.save(); rr(c, x, y, w, h, 2); c.clip(); c.fillStyle = col
  const d = w / 3
  for (let yy = y - d; yy < y + h + d; yy += d * 1.4) for (let xx = x; xx <= x + w + d; xx += d) {
    const ox = ((yy - y) / (d * 1.4) | 0) % 2 ? d / 2 : 0
    c.beginPath(); c.moveTo(xx + ox, yy); c.lineTo(xx + ox + d / 2.4, yy + d * .7); c.lineTo(xx + ox, yy + d * 1.4); c.lineTo(xx + ox - d / 2.4, yy + d * .7); c.fill()
  }
  c.restore()
}
// head on its own (window peeks, ornament, scare)
function drawJesterHead(c, x, y, s, L, wide, lw, tilt, t = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt)
  c.strokeStyle = '#111'; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'
  for (const d of [-1, 1]) { // floppy horns
    const sw = Math.sin(t * 3 + d) * .6 * s
    c.fillStyle = L.hood
    c.beginPath(); c.moveTo(d * 1.4 * s, -3.4 * s)
    c.quadraticCurveTo(d * 4.6 * s, -9.4 * s, d * 7.6 * s + sw, -6.6 * s)
    c.quadraticCurveTo(d * 4.4 * s, -6.6 * s, d * 3.2 * s, -2 * s); c.closePath(); c.fill(); c.stroke()
    c.fillStyle = '#f2efe8'; c.beginPath(); c.arc(d * 7.9 * s + sw, -6.7 * s, .9 * s, 0, 7); c.fill(); c.stroke()
  }
  c.fillStyle = L.hood; c.beginPath(); c.ellipse(0, .2 * s, 3.3 * s, 4.5 * s, 0, 0, 7); c.fill(); c.stroke()
  c.fillStyle = '#f4f0ea'; c.beginPath(); c.ellipse(0, .6 * s, 2.3 * s, 3.3 * s, 0, 0, 7); c.fill()
  c.save(); c.clip(); c.fillStyle = 'rgba(150,140,190,.35)'; c.fillRect(-2.6 * s, -3 * s, 1.3 * s, 8 * s); c.restore()
  c.beginPath(); c.ellipse(0, .6 * s, 2.3 * s, 3.3 * s, 0, 0, 7); c.lineWidth = lw * .8; c.stroke()
  c.fillStyle = '#111'; c.lineWidth = lw * .7
  for (const d of [-1, 1]) {
    const ex = d * 1 * s, ey = 0
    c.beginPath()
    if (wide) { c.ellipse(ex, ey, .6 * s, .9 * s, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(ex - .12 * s, ey - .1 * s, .24 * s, .24 * s); c.fillStyle = '#111' }
    else if (L.eyes === 'x') { c.moveTo(ex - .45 * s, ey - .45 * s); c.lineTo(ex + .45 * s, ey + .45 * s); c.moveTo(ex + .45 * s, ey - .45 * s); c.lineTo(ex - .45 * s, ey + .45 * s); c.stroke() }
    else if (L.eyes === 'closed') { c.arc(ex, ey - .3 * s, .5 * s, .3, Math.PI - .3); c.stroke() }
    else if (L.eyes === 'slit') { c.ellipse(ex, ey, .55 * s, .18 * s, -d * .3, 0, 7); c.fill() }
    else { c.ellipse(ex, ey, .28 * s, .32 * s, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(ex, ey - 1.1 * s); c.lineTo(ex, ey + 1.2 * s); c.stroke() } // mime line
  }
  if (wide) { // the grin. only when theyre close
    c.fillStyle = '#1a0006'; c.beginPath(); c.moveTo(-2 * s, 1.5 * s); c.quadraticCurveTo(0, 4.4 * s, 2 * s, 1.5 * s); c.quadraticCurveTo(0, 2.5 * s, -2 * s, 1.5 * s); c.fill(); c.stroke()
    c.strokeStyle = '#f4f0ea'; c.lineWidth = lw * .45
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * .5 * s, 2.1 * s); c.lineTo(i * .5 * s, (3 - Math.abs(i) * .25) * s); c.stroke() }
  } else if (L.smile) {
    c.beginPath(); c.moveTo(-1.7 * s, 1.6 * s); c.quadraticCurveTo(0, 2.7 * s, 1.7 * s, 1.6 * s); c.stroke()
    c.beginPath(); c.moveTo(-1.7 * s, 1.6 * s); c.lineTo(-1.9 * s, 1.3 * s); c.moveTo(1.7 * s, 1.6 * s); c.lineTo(1.9 * s, 1.3 * s); c.stroke()
  }
  c.restore()
}
const drawMask = drawJesterHead
function bootToe(c, f, d, s, col, lw) {
  c.fillStyle = col; c.strokeStyle = '#111'; c.lineWidth = lw
  c.beginPath(); c.moveTo(f.x - 1.3 * s, f.y - 1 * s); c.lineTo(f.x + 1.3 * s, f.y - 1 * s); c.lineTo(f.x + d * 2.4 * s, f.y + 1.6 * s); c.closePath(); c.fill(); c.stroke()
}
function claw(c, h, ang, s, col, lw, n = 4) {
  c.strokeStyle = '#111'; c.lineWidth = lw * 1.6
  for (let i = 0; i < n; i++) {
    const a = ang + (i - (n - 1) / 2) * .28
    c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(h.x - Math.sin(a) * 2.2 * s, h.y + Math.cos(a) * 2.2 * s); c.stroke()
  }
  c.strokeStyle = col; c.lineWidth = lw * .8
  for (let i = 0; i < n; i++) {
    const a = ang + (i - (n - 1) / 2) * .28
    c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(h.x - Math.sin(a) * 2.1 * s, h.y + Math.cos(a) * 2.1 * s); c.stroke()
  }
  c.fillStyle = col; c.strokeStyle = '#111'; c.lineWidth = lw; c.beginPath(); c.arc(h.x, h.y, 1 * s, 0, 7); c.fill(); c.stroke()
}
// x,y = feet. s = scale (~46s tall). returns head + hands for the strings
function drawJester(c, x, y, s, L, t, pose = 'dance', wide = false) {
  const lw = Math.max(1.2, s * .4)
  c.lineJoin = 'round'; c.lineCap = 'round'
  const ph = t * 4
  if (pose === 'crawl') return jesterCrawl(c, x, y, s, L, ph, lw, wide)
  const lift = Math.sin(ph), hipY = y - 21 * s
  for (const d of [-1, 1]) { // legs. one knee up, other on tiptoe
    const up = Math.max(0, d * lift)
    const k = limb(c, x + d * 1.8 * s, hipY, 10 * s, 4.2 * s, -d * (.06 + up * 1.1), L.pants, lw)
    const f = limb(c, k.x, k.y, 10.6 * s, 2.6 * s, d * (.05 + up * 1.4), L.boot, lw)
    if (L.stripes) { c.save(); c.strokeStyle = L.stripes; c.lineWidth = lw * 1.4; for (let i = 1; i < 4; i++) { const u = i / 4; c.beginPath(); c.moveTo(lerp(k.x, f.x, u) - 1.2 * s, lerp(k.y, f.y, u)); c.lineTo(lerp(k.x, f.x, u) + 1.2 * s, lerp(k.y, f.y, u)); c.stroke() } c.restore() }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(k.x - 1.6 * s, k.y - .4 * s, 3.2 * s, 1.2 * s) // boot cuff
    bootToe(c, f, d, s, L.boot, lw)
  }
  c.save(); c.translate(x, hipY); c.rotate(Math.sin(ph) * .1); c.translate(-x, -hipY)
  // sash tails flapping
  c.fillStyle = L.sash; c.strokeStyle = '#111'; c.lineWidth = lw
  c.beginPath(); c.moveTo(x + 2 * s, hipY - 1 * s); c.quadraticCurveTo(x + 6 * s, hipY + 2 * s + Math.sin(ph * 1.3) * s, x + 5 * s + Math.sin(ph) * 1.5 * s, hipY + 7 * s)
  c.lineTo(x + 3.4 * s, hipY + 6 * s); c.quadraticCurveTo(x + 4 * s, hipY + 2 * s, x + 1 * s, hipY); c.closePath(); c.fill(); c.stroke()
  // tunic + peplum points
  c.fillStyle = L.tunic
  c.beginPath(); c.moveTo(x - 4.4 * s, hipY)
  for (let i = 0; i <= 4; i++) { c.lineTo(x - 4.4 * s + i * 2.2 * s, hipY + (i % 2 ? 3.4 : .4) * s) }
  c.lineTo(x + 4.4 * s, hipY); c.closePath(); c.fill(); c.stroke()
  block(c, x - 4 * s, hipY - 10 * s, 8 * s, 10.4 * s, 1.2 * s, L.tunic, lw)
  if (L.dia) { harlequin(c, x - 4 * s, hipY - 10 * s, 8 * s, 10.4 * s, L.dia); rr(c, x - 4 * s, hipY - 10 * s, 8 * s, 10.4 * s, 1.2 * s); c.stroke() }
  c.fillStyle = L.sash; c.fillRect(x - 4.2 * s, hipY - 2 * s, 8.4 * s, 2.4 * s); c.strokeRect(x - 4.2 * s, hipY - 2 * s, 8.4 * s, 2.4 * s)
  // shell ruff on the chest + bowtie
  c.fillStyle = '#f4f0ea'; c.beginPath(); c.moveTo(x - 2.4 * s, hipY - 9.6 * s); c.quadraticCurveTo(x, hipY - 3 * s, x + 2.4 * s, hipY - 9.6 * s); c.closePath(); c.fill(); c.stroke()
  c.lineWidth = lw * .5; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x, hipY - 9.4 * s); c.lineTo(x + i * .9 * s, hipY - 5.6 * s); c.stroke() }
  c.lineWidth = lw
  c.fillStyle = '#111'; c.beginPath(); c.moveTo(x, hipY - 9.8 * s); c.lineTo(x - 1.4 * s, hipY - 10.6 * s); c.lineTo(x - 1.4 * s, hipY - 9 * s); c.closePath(); c.moveTo(x, hipY - 9.8 * s); c.lineTo(x + 1.4 * s, hipY - 10.6 * s); c.lineTo(x + 1.4 * s, hipY - 9 * s); c.closePath(); c.fill()
  // big pointy collar
  c.fillStyle = L.tunic
  for (const d of [-1, 1]) for (const k of [0, 1]) {
    c.beginPath(); c.moveTo(x + d * 1 * s, hipY - 10.4 * s); c.lineTo(x + d * (4.6 + k * 1.6) * s, hipY - (12.4 - k * 3) * s); c.lineTo(x + d * (2.6 + k * 1.4) * s, hipY - (9 - k * .4) * s); c.closePath(); c.fill(); c.stroke()
  }
  // puffy shoulders + long dark arms w/ claw gloves
  const hands = []
  for (const d of [-1, 1]) {
    const raise = clamp(.5 + d * Math.sin(ph * .5) * 1.6, 0, 1)
    const sh = { x: x + d * 4.4 * s, y: hipY - 8.8 * s }
    const ua = -d * (.25 + raise * 2.2), fa = ua - d * (raise * 1.1 - .15)
    const e = limb(c, sh.x, sh.y, 7 * s, 1.8 * s, ua, L.sleeve, lw)
    const h = limb(c, e.x, e.y, 6.6 * s, 1.6 * s, fa, L.sleeve, lw)
    c.fillStyle = L.glove; c.beginPath(); c.arc(lerp(e.x, h.x, .75), lerp(e.y, h.y, .75), 1.2 * s, 0, 7); c.fill(); c.stroke() // cuff
    claw(c, h, fa + (raise > .5 ? -d * .8 : 0), s, L.glove, lw)
    c.fillStyle = L.tunic; c.beginPath(); c.arc(sh.x, sh.y, 2.3 * s, 0, 7); c.fill(); c.stroke()
    c.strokeStyle = L.trim; c.lineWidth = lw * 1.2; c.beginPath(); c.arc(sh.x, sh.y, 1.5 * s, Math.PI * .2, Math.PI * .8); c.stroke(); c.strokeStyle = '#111'; c.lineWidth = lw
    hands.push(h)
  }
  const head = { x, y: hipY - 14.4 * s }
  drawJesterHead(c, head.x, head.y, s, L, wide, lw, L.tilt + Math.sin(ph * .7) * .2, t)
  if (L.balls) for (let i = 0; i < 3; i++) { // juggling balls
    const a = t * 2.4 + i * 2.1
    c.fillStyle = '#e8e4dc'; c.strokeStyle = '#111'; c.lineWidth = lw * .7
    c.beginPath(); c.arc(x + Math.cos(a) * 9 * s, hipY - 12 * s + Math.sin(a) * 7 * s, .9 * s, 0, 7); c.fill(); c.stroke()
  }
  c.restore()
  return { head: { x, y: hipY - 22 * s }, hands, top: y - 46 * s }
}
// crawling at you like a spider. legs up behind, mask low
function jesterCrawl(c, x, y, s, L, ph, lw) {
  const step = Math.sin(ph * 1.6)
  for (const d of [-1, 1]) {
    const k = limb(c, x + d * 2 * s, y - 7 * s, 10 * s, 3.4 * s, -d * (Math.PI - .78 + step * d * .12), L.pants, lw)
    const f = limb(c, k.x, k.y, 11 * s, 2.4 * s, -d * .41, L.boot, lw)
    bootToe(c, f, d, s, L.boot, lw)
  }
  block(c, x - 4 * s, y - 10 * s, 8 * s, 6.4 * s, 1.2 * s, L.tunic, lw)
  if (L.dia) harlequin(c, x - 4 * s, y - 10 * s, 8 * s, 6.4 * s, L.dia)
  const hands = []
  for (const d of [-1, 1]) {
    const e = limb(c, x + d * 3.6 * s, y - 9 * s, 7 * s, 1.8 * s, -d * (1.9 + step * d * .2), L.sleeve, lw)
    const h = limb(c, e.x, e.y, 7.4 * s, 1.6 * s, -d * .3, L.sleeve, lw)
    claw(c, h, -d * .3, s, L.glove, lw)
    hands.push(h)
  }
  const head = { x: x + Math.sin(ph * 3) * .6 * s, y: y - 8 * s }
  drawJesterHead(c, head.x, head.y, s * 1.15, L, true, lw, L.tilt + Math.sin(ph * 2.3) * .3, ph / 4)
  return { head: { x: head.x, y: head.y - 9 * s }, hands, top: y - 18 * s }
}
function strings(c, pts, topY, alpha = .55) {
  c.strokeStyle = `rgba(230,230,240,${alpha})`; c.lineWidth = 1
  for (const p of pts) { c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + (p.x - 480) * .05, topY); c.stroke() }
}

//////// santa (refs: young santa, infection, the masked one, the split)
function greyHand(c, x, y, s, ang, lw) {
  c.save(); c.translate(x, y); c.rotate(ang)
  c.fillStyle = '#9a9a96'; c.strokeStyle = '#222'; c.lineWidth = lw * .8
  c.beginPath(); c.ellipse(0, 0, 2.2 * s, 2.6 * s, 0, 0, 7); c.fill(); c.stroke()
  for (let i = 0; i < 4; i++) {
    c.lineWidth = 1.3 * s; c.strokeStyle = '#222'; c.beginPath(); c.moveTo((i - 1.5) * 1 * s, 1.6 * s); c.quadraticCurveTo((i - 1.5) * 1.3 * s, 4.5 * s, (i - 1.5) * 1 * s + .6 * s, 6.5 * s); c.stroke()
    c.lineWidth = .9 * s; c.strokeStyle = '#a8a8a4'; c.stroke()
  }
  c.lineWidth = 1.3 * s; c.strokeStyle = '#222'; c.beginPath(); c.moveTo(2 * s, 0); c.quadraticCurveTo(4 * s, 1 * s, 4 * s, 3.4 * s); c.stroke(); c.lineWidth = .9 * s; c.strokeStyle = '#a8a8a4'; c.stroke()
  c.restore()
}
function fur(c, x, y, w, h, n, col = '#f4efe6') {
  c.fillStyle = col; c.strokeStyle = '#111'
  for (let i = 0; i < n; i++) { const u = i / (n - 1); c.beginPath(); c.arc(x + u * w, y + Math.sin(i * 1.7) * h * .2, h * (.55 + (i % 3) * .1), 0, 7); c.fill() }
}
// young adult santa (ref 7). expr: calm sad pleased scared
function santaYoungHead(c, x, y, s, expr, lw) {
  // hood back
  c.fillStyle = '#9a1c24'; c.strokeStyle = '#111'; c.lineWidth = lw
  c.beginPath(); c.moveTo(x - 5 * s, y + 2 * s); c.quadraticCurveTo(x - 6 * s, y - 8 * s, x + 1 * s, y - 8.6 * s); c.quadraticCurveTo(x + 8 * s, y - 8 * s, x + 7.6 * s, y - 2 * s); c.lineTo(x + 5 * s, y + 2 * s); c.closePath(); c.fill(); c.stroke()
  block(c, x - 3.8 * s, y - 4.8 * s, 7.6 * s, 9.2 * s, 3.2 * s, '#e6c3a0', lw)
  // black hair w/ fringe falling over the forehead
  c.fillStyle = '#16121a'
  c.beginPath(); c.moveTo(x - 4 * s, y + 1 * s); c.quadraticCurveTo(x - 4.4 * s, y - 5 * s, x, y - 5.4 * s); c.quadraticCurveTo(x + 4.4 * s, y - 5 * s, x + 4 * s, y + .4 * s)
  c.lineTo(x + 3 * s, y - 2.4 * s); c.lineTo(x + 1.2 * s, y - 1.2 * s); c.lineTo(x + .6 * s, y - 3 * s); c.lineTo(x - 1.4 * s, y - .6 * s); c.lineTo(x - 2.2 * s, y - 2.8 * s); c.lineTo(x - 3.2 * s, y + .6 * s); c.closePath(); c.fill(); c.stroke()
  // brows (stern by default)
  const b = expr === 'sad' || expr === 'scared' ? -1 : expr === 'pleased' ? 0 : 1
  c.strokeStyle = '#16121a'; c.lineWidth = lw * 1.2; c.lineCap = 'round'
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * .6 * s, y - .6 * s + b * .3 * s); c.lineTo(x + d * 2.6 * s, y - 1 * s - b * .3 * s); c.stroke() }
  // eyes. blue
  for (const d of [-1, 1]) {
    const ex = x + d * 1.6 * s, ey = y + .5 * s
    if (expr === 'pleased') { c.lineWidth = lw * .8; c.strokeStyle = '#111'; c.beginPath(); c.arc(ex, ey + .3 * s, .7 * s, Math.PI + .3, -.3); c.stroke(); continue }
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ex, ey, .9 * s, (expr === 'scared' ? .7 : .5) * s, 0, 0, 7); c.fill()
    c.fillStyle = '#5a8acc'; c.beginPath(); c.arc(ex, ey, .45 * s, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(ex, ey, .2 * s, 0, 7); c.fill()
    c.strokeStyle = '#111'; c.lineWidth = lw * .7; c.beginPath(); c.moveTo(ex - .9 * s, ey - .2 * s); c.quadraticCurveTo(ex, ey - .8 * s, ex + .9 * s, ey - .2 * s); c.stroke()
  }
  blush(c, x, y + .8 * s, s * .9, lw, 'rgba(220,110,120,.6)')
  c.strokeStyle = '#7a4a3a'; c.lineWidth = lw * .6; c.beginPath(); c.moveTo(x, y + .8 * s); c.lineTo(x - .3 * s, y + 2 * s); c.lineTo(x + .2 * s, y + 2.1 * s); c.stroke()
  c.strokeStyle = '#7a3a3a'; c.lineWidth = lw * .7; c.beginPath()
  if (expr === 'pleased') c.arc(x, y + 2.4 * s, .8 * s, .2, Math.PI - .2)
  else if (expr === 'scared') c.ellipse(x, y + 3 * s, .5 * s, .6 * s, 0, 0, 7)
  else { c.moveTo(x - .7 * s, y + 3.1 * s); c.quadraticCurveTo(x, y + 2.8 * s, x + .7 * s, y + 3.1 * s) }
  c.stroke()
  // fluffy hood trim
  fur(c, x - 5 * s, y - 5.6 * s, 10 * s, 2.2 * s, 9)
  c.fillStyle = '#f4efe6'; c.beginPath(); c.arc(x - 5.2 * s, y - 2 * s, 1.6 * s, 0, 7); c.arc(x + 5.4 * s, y - 2.4 * s, 1.6 * s, 0, 7); c.fill()
}
// the infection (ref 8). horns, half skull grin, one dead red eye
function santaInfectedHead(c, x, y, s, lw, t) {
  c.strokeStyle = '#111'; c.lineWidth = lw
  for (const d of [-1, 1]) { // horns
    c.fillStyle = '#e4ded0'; c.beginPath(); c.moveTo(x + d * 3 * s, y - 3 * s); c.quadraticCurveTo(x + d * 8 * s, y - 6 * s, x + d * 13 * s, y - 3.4 * s); c.quadraticCurveTo(x + d * 8 * s, y - 3.6 * s, x + d * 3.6 * s, y - 1 * s); c.closePath(); c.fill(); c.stroke()
  }
  c.fillStyle = '#ece6da'; c.beginPath(); c.ellipse(x, y, 4.2 * s, 5.4 * s, 0, 0, 7); c.fill(); c.stroke()
  c.lineWidth = lw * .5; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x - 3 * s, y - 3.8 * s + i * .5 * s); c.quadraticCurveTo(x, y - 4.2 * s + i * .5 * s, x + 3 * s, y - 3.8 * s + i * .5 * s); c.stroke() }
  c.lineWidth = lw
  c.beginPath(); c.moveTo(x - 2.8 * s, y - 1.2 * s); c.quadraticCurveTo(x - 1.8 * s, y - 2 * s, x - .8 * s, y - 1 * s); c.stroke() // squint
  c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + 1.8 * s, y - 1.2 * s, 1.3 * s, 1.5 * s, 0, 0, 7); c.fill()
  c.fillStyle = '#ff2a2a'; c.beginPath(); c.arc(x + 1.8 * s, y - 1.1 * s, .3 * s, 0, 7); c.fill()
  c.fillStyle = '#000'; c.beginPath(); c.moveTo(x - 3.4 * s, y + .8 * s); c.quadraticCurveTo(x, y + 6 * s, x + 3.4 * s, y + .8 * s); c.quadraticCurveTo(x, y + 2 * s, x - 3.4 * s, y + .8 * s); c.fill(); c.stroke()
  c.fillStyle = '#f4f0ea'
  for (let i = -6; i < 6; i++) { c.beginPath(); c.moveTo(x + i * .55 * s, y + 1.4 * s); c.lineTo(x + (i + .5) * .55 * s, y + 2.6 * s); c.lineTo(x + (i + 1) * .55 * s, y + 1.4 * s); c.fill() }
  c.strokeStyle = '#111'; c.lineWidth = lw * .5 // scraggly fur under the jaw
  for (let i = 0; i < 14; i++) { const a = Math.PI * .15 + i / 13 * Math.PI * .7; c.beginPath(); c.moveTo(x + Math.cos(a) * 3.4 * s, y + Math.sin(a) * 4.6 * s); c.lineTo(x + Math.cos(a) * 5 * s, y + Math.sin(a) * 6.4 * s); c.stroke() }
  // santa hat gone jester. 2 points
  c.lineWidth = lw
  for (const d of [-1, 1]) {
    c.fillStyle = '#b8202a'; c.beginPath(); c.moveTo(x - 3.4 * s, y - 4.4 * s); c.quadraticCurveTo(x + d * 3 * s, y - 11 * s, x + d * 6 * s, y - 7 * s + Math.sin(t * 2 + d) * .4 * s); c.lineTo(x + 3.4 * s, y - 4.4 * s); c.closePath(); c.fill(); c.stroke()
    c.fillStyle = '#f4efe6'; c.beginPath(); c.arc(x + d * 6 * s, y - 7 * s, .9 * s, 0, 7); c.fill(); c.stroke()
  }
  fur(c, x - 4.2 * s, y - 4.6 * s, 8.4 * s, 1.8 * s, 7)
}
// the masked santa we talk to (ref 9). wrinkly old man mask + huge shaggy beard
function santaMaskedHead(c, x, y, s, lw, glow, t) {
  c.strokeStyle = '#111'; c.lineWidth = lw
  c.fillStyle = '#c69a6a'; c.beginPath(); c.ellipse(x, y - .4 * s, 3.8 * s, 4.6 * s, 0, 0, 7); c.fill(); c.stroke()
  c.strokeStyle = 'rgba(80,50,30,.6)'; c.lineWidth = lw * .5
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x - 2.6 * s, y - 3.2 * s + i * .6 * s); c.quadraticCurveTo(x, y - 3.8 * s + i * .6 * s, x + 2.6 * s, y - 3.2 * s + i * .6 * s); c.stroke() }
  for (const d of [-1, 1]) {
    c.fillStyle = '#1a0e08'; c.beginPath(); c.ellipse(x + d * 1.5 * s, y - .8 * s, .9 * s, .55 * s, d * .2, 0, 7); c.fill()
    c.strokeStyle = 'rgba(80,50,30,.7)'; c.beginPath(); c.arc(x + d * 1.5 * s, y - .6 * s, 1.3 * s, .3, Math.PI - .3); c.stroke()
    if (glow > 0) { c.fillStyle = `rgba(255,252,230,${glow})`; c.beginPath(); c.ellipse(x + d * 1.5 * s, y - .8 * s, .7 * s, .45 * s, 0, 0, 7); c.fill() }
  }
  c.fillStyle = '#a8784a'; c.strokeStyle = '#111'; c.lineWidth = lw * .8 // big nose
  c.beginPath(); c.moveTo(x, y - 1.2 * s); c.quadraticCurveTo(x + 1.6 * s, y + .8 * s, x + .8 * s, y + 1.4 * s); c.quadraticCurveTo(x, y + 1.8 * s, x - .8 * s, y + 1.4 * s); c.quadraticCurveTo(x - 1.4 * s, y + .8 * s, x, y - 1.2 * s); c.fill(); c.stroke()
  // beard
  for (let i = 0; i < 34; i++) {
    const a = (i * 2.399) % 6.28, r = (i % 7) / 7
    const bx = x + Math.cos(a) * 3.6 * s * r, by = y + 3.4 * s + Math.abs(Math.sin(a)) * 5 * s * r + r * 2 * s
    c.fillStyle = i % 3 ? '#ece6dc' : '#cfc8bc'; c.beginPath(); c.arc(bx, by, (1.6 - r * .5) * s, 0, 7); c.fill()
  }
  c.strokeStyle = 'rgba(120,110,100,.8)'; c.lineWidth = lw * .45
  for (let i = 0; i < 12; i++) { const bx = x + (i - 6) * .6 * s; c.beginPath(); c.moveTo(bx, y + 2 * s); c.quadraticCurveTo(bx + Math.sin(i) * s, y + 5 * s, bx + Math.sin(i * 2) * .6 * s, y + 8 * s); c.stroke() }
  // hat
  c.fillStyle = '#9a1c24'; c.strokeStyle = '#111'; c.lineWidth = lw
  c.beginPath(); c.moveTo(x - 4 * s, y - 3.6 * s); c.quadraticCurveTo(x - 1 * s, y - 10 * s, x + 4.4 * s, y - 8 * s); c.lineTo(x + 4 * s, y - 3.6 * s); c.closePath(); c.fill(); c.stroke()
  fur(c, x - 4.4 * s, y - 4.2 * s, 8.8 * s, 2 * s, 8, '#e8e2d6')
}
// full santa. o = { form: young|masked, inf, glow, hands, expr }
function drawSanta(c, x, y, s, o, t) {
  const lw = Math.max(1.4, s * .45)
  c.lineJoin = 'round'
  if (o.glow > 0) { // light rays behind him
    c.save(); c.globalAlpha = o.glow; c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + t * .2
      c.fillStyle = 'rgba(255,230,160,.25)'; c.beginPath(); c.moveTo(x, y - 29 * s); c.lineTo(x + Math.cos(a - .12) * 60 * s, y - 29 * s + Math.sin(a - .12) * 60 * s); c.lineTo(x + Math.cos(a + .12) * 60 * s, y - 29 * s + Math.sin(a + .12) * 60 * s); c.fill()
    }
    glowL(c, x, y - 29 * s, 18 * s, 'rgba(255,240,190,A)', .7)
    c.restore()
  }
  c.fillStyle = '#111'; c.fillRect(x - 4 * s, y - 3 * s, 3.4 * s, 3 * s); c.fillRect(x + .6 * s, y - 3 * s, 3.4 * s, 3 * s)
  block(c, x - 3.8 * s, y - 11 * s, 3.4 * s, 8.4 * s, .4 * s, '#8a1820', lw)
  block(c, x + .4 * s, y - 11 * s, 3.4 * s, 8.4 * s, .4 * s, '#8a1820', lw)
  // coat
  c.fillStyle = '#a82028'; c.strokeStyle = '#111'; c.lineWidth = lw
  c.beginPath(); c.moveTo(x - 4.4 * s, y - 25 * s); c.lineTo(x + 4.4 * s, y - 25 * s); c.lineTo(x + 6 * s, y - 9 * s); c.lineTo(x - 6 * s, y - 9 * s); c.closePath(); c.fill()
  c.save(); c.clip(); c.fillStyle = SHADE; c.fillRect(x - 7 * s, y - 26 * s, 4 * s, 18 * s); c.restore()
  c.beginPath(); c.moveTo(x - 4.4 * s, y - 25 * s); c.lineTo(x + 4.4 * s, y - 25 * s); c.lineTo(x + 6 * s, y - 9 * s); c.lineTo(x - 6 * s, y - 9 * s); c.closePath(); c.stroke()
  c.fillStyle = '#111'; c.fillRect(x - 5 * s, y - 16 * s, 10 * s, 1.6 * s); c.fillStyle = '#d8b040'; c.fillRect(x - 1 * s, y - 16.4 * s, 2 * s, 2.4 * s)
  fur(c, x - .4 * s, y - 24 * s, .8 * s, 1.4 * s, 2); for (let i = 0; i < 7; i++) { c.fillStyle = '#f4efe6'; c.beginPath(); c.arc(x + Math.sin(i) * .3 * s, y - 23 * s + i * 2 * s, 1.1 * s, 0, 7); c.fill() }
  fur(c, x - 6 * s, y - 9.4 * s, 12 * s, 1.6 * s, 10)
  for (const d of [-1, 1]) {
    const h = limb(c, x + d * 4.6 * s, y - 24 * s, 9.4 * s, 2.8 * s, -d * .14, '#a82028', lw)
    fur(c, h.x - 1.6 * s, h.y - 1 * s, 3.2 * s, 1.2 * s, 3)
    c.fillStyle = o.form === 'masked' ? '#2a1a14' : '#f4efe6'; c.strokeStyle = '#111'; c.beginPath(); c.arc(h.x, h.y + .8 * s, 1.3 * s, 0, 7); c.fill(); c.stroke()
  }
  fur(c, x - 5 * s, y - 25.6 * s, 10 * s, 2 * s, 8)
  const hy = y - 30 * s
  if (o.form === 'masked') santaMaskedHead(c, x, hy, s, lw, o.glow || 0, t)
  else {
    if ((o.inf || 0) < .99) santaYoungHead(c, x, hy, s, o.expr || 'calm', lw)
    if (o.inf > 0) { c.save(); c.globalAlpha = o.inf > .5 ? 1 : (Math.random() < o.inf * 2 ? .9 : 0); santaInfectedHead(c, x, hy, s * (.9 + o.inf * .15), lw, t); c.restore() }
  }
  if (o.hands > 0) { // the grey hands grabbing him
    c.save(); c.globalAlpha = o.hands
    greyHand(c, x - 6 * s, hy - 6 * s, s, -.6, lw)
    greyHand(c, x + 6 * s, hy - 6 * s, s, .6, lw)
    greyHand(c, x + 5 * s, y - 24 * s, s, -.3, lw)
    c.restore()
  }
}
// the shadow climbing out of him (the split)
function drawShadow(c, x, y, s, amt) {
  if (amt <= 0) return
  const top = y - 30 * s - amt * 14 * s
  c.save(); c.globalAlpha = Math.min(1, amt * 1.5)
  c.fillStyle = '#050307'
  c.beginPath(); c.moveTo(x - 8 * s * amt, y - 22 * s); c.quadraticCurveTo(x - 7 * s, top + 8 * s, x - 3.6 * s, top + 6 * s)
  c.quadraticCurveTo(x - 4.4 * s, top - 3 * s, x, top - 3.6 * s); c.quadraticCurveTo(x + 4.4 * s, top - 3 * s, x + 3.6 * s, top + 6 * s)
  c.quadraticCurveTo(x + 7 * s, top + 8 * s, x + 8 * s * amt, y - 22 * s); c.closePath(); c.fill()
  for (const d of [-1, 1]) { c.fillStyle = '#f4f0ea'; c.beginPath(); c.ellipse(x + d * 1.6 * s, top + 1 * s, 1.2 * s, .7 * s, 0, 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(x + d * 1.6 * s, top + 1 * s, .35 * s, 0, 7); c.fill() }
  c.restore()
}

//////// the puppeteer. my own design (tall shadow, tattered santa hat, strings off every finger)
function drawPuppeteer(c, x, y, s, t, talking) {
  const lw = Math.max(1.4, s * .4)
  c.lineJoin = 'round'; c.lineCap = 'round'
  const hipY = y - 22 * s, lean = .28 + Math.sin(t * 1.2) * .04
  for (const d of [-1, 1]) {
    const k = limb(c, x + d * 1.4 * s, hipY, 11 * s, 2.2 * s, -d * .1, '#120c16', lw)
    const f = limb(c, k.x, k.y, 11 * s, 2 * s, d * .06, '#120c16', lw)
    c.fillStyle = '#120c16'; c.strokeStyle = '#111'; c.beginPath(); c.moveTo(f.x - 1.2 * s, f.y - .8 * s); c.quadraticCurveTo(f.x + d * 4 * s, f.y + .6 * s, f.x + d * 5.4 * s, f.y - 2 * s); c.lineTo(f.x + d * 1 * s, f.y - 1.2 * s); c.closePath(); c.fill(); c.stroke()
    c.fillStyle = '#c8a24a'; c.beginPath(); c.arc(f.x + d * 5.4 * s, f.y - 2.2 * s, .7 * s, 0, 7); c.fill()
  }
  c.save(); c.translate(x, hipY); c.rotate(lean); c.translate(-x, -hipY)
  // coat tails (red diamond lining)
  for (const d of [-1, 1]) {
    c.fillStyle = '#1a1020'; c.strokeStyle = '#111'; c.lineWidth = lw
    c.beginPath(); c.moveTo(x + d * 1 * s, hipY - 2 * s); c.lineTo(x + d * 5 * s, hipY + 16 * s + Math.sin(t * 2 + d) * s); c.lineTo(x + d * 2 * s, hipY + 12 * s); c.closePath(); c.fill(); c.stroke()
    c.save(); c.clip(); harlequin(c, x + d * 2 * s - 2 * s, hipY + 4 * s, 4 * s, 12 * s, '#6a1018'); c.restore()
  }
  block(c, x - 3.4 * s, hipY - 15 * s, 6.8 * s, 16 * s, 1.4 * s, '#1a1020', lw)
  c.fillStyle = '#2e2236'; c.beginPath(); c.moveTo(x - 3 * s, hipY - 14 * s); c.lineTo(x, hipY - 6 * s); c.lineTo(x + 3 * s, hipY - 14 * s); c.closePath(); c.fill(); c.stroke()
  // ruff
  c.fillStyle = '#e8e4dc'; c.beginPath()
  for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; c.lineTo(x + Math.cos(a) * 5 * s, hipY - 15 * s - Math.sin(a) * (i % 2 ? 2 : .7) * s) }
  c.closePath(); c.fill(); c.stroke()
  // hand on hip
  const e1 = limb(c, x - 3.6 * s, hipY - 13 * s, 7 * s, 1.8 * s, .7, '#1a1020', lw)
  limb(c, e1.x, e1.y, 6 * s, 1.6 * s, -1.2, '#1a1020', lw)
  // the reaching claw, strings dripping off it
  const e2 = limb(c, x + 3.6 * s, hipY - 13 * s, 9 * s, 1.8 * s, -1.1 + Math.sin(t) * .1, '#1a1020', lw)
  const h = limb(c, e2.x, e2.y, 8 * s, 1.6 * s, -.7 + Math.sin(t * 1.3) * .1, '#1a1020', lw)
  c.strokeStyle = '#0a060c'; c.lineWidth = lw * 1.8
  const tips = []
  for (let i = 0; i < 5; i++) {
    const a = -.9 + i * .3, tx = h.x - Math.sin(a) * 4.4 * s, ty = h.y + Math.cos(a) * 4.4 * s
    c.beginPath(); c.moveTo(h.x, h.y); c.quadraticCurveTo(h.x - Math.sin(a) * 2.4 * s + s, h.y + Math.cos(a) * 2 * s, tx, ty); c.stroke(); tips.push({ x: tx, y: ty })
  }
  c.restore()
  // head
  const hx = x + Math.sin(lean) * 16 * s, hy = hipY - 19 * s
  c.fillStyle = '#0c0810'; c.strokeStyle = '#111'; c.lineWidth = lw
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(hx + d * 2 * s, hy - 1 * s); c.lineTo(hx + d * 5.6 * s, hy - 3.4 * s); c.lineTo(hx + d * 2.8 * s, hy + 1.6 * s); c.closePath(); c.fill() }
  c.beginPath(); c.ellipse(hx, hy, 3.4 * s, 4.4 * s, 0, 0, 7); c.fill()
  for (const d of [-1, 1]) { c.fillStyle = '#fffbea'; c.beginPath(); c.ellipse(hx + d * 1.4 * s, hy - .4 * s, .8 * s, 1.5 * s, d * .35, 0, 7); c.fill() }
  c.save(); c.globalCompositeOperation = 'lighter'; glowL(c, hx, hy - .4 * s, 6 * s, 'rgba(255,250,220,A)', .25); c.restore()
  if (talking) { c.strokeStyle = '#fffbea'; c.lineWidth = lw * .9; c.beginPath(); c.arc(hx, hy + 1 * s, 2 * s, .3, Math.PI - .3); c.stroke() }
  // tattered santa hat flopped over
  c.fillStyle = '#8a1018'; c.strokeStyle = '#111'; c.lineWidth = lw
  c.beginPath(); c.moveTo(hx - 3.6 * s, hy - 3 * s); c.quadraticCurveTo(hx, hy - 10 * s, hx + 6 * s, hy - 7 * s); c.lineTo(hx + 7 * s, hy - 3 * s); c.lineTo(hx + 5.6 * s, hy - 4.6 * s); c.lineTo(hx + 4.8 * s, hy - 2.6 * s); c.lineTo(hx + 3.6 * s, hy - 3 * s); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = '#cfc8bc'; c.beginPath(); c.arc(hx + 7 * s, hy - 2.6 * s, 1 * s, 0, 7); c.fill(); c.stroke()
  c.fillStyle = '#d8d0c4'; c.beginPath(); c.moveTo(hx - 4 * s, hy - 2.6 * s)
  for (let i = 0; i <= 8; i++) c.lineTo(hx - 4 * s + i * s, hy - 3.6 * s + (i % 2 ? 1.2 : 0) * s)
  c.lineTo(hx + 4 * s, hy - 4.4 * s); c.lineTo(hx - 4 * s, hy - 4.4 * s); c.closePath(); c.fill(); c.stroke()
  return tips
}

//////// final form (ref 13). hunched krampus santa, curled horn, chains, claws
function drawKrampus(c, cx, cy, sc, t, o = {}) {
  const hurt = o.hurt > 0, open = o.open || 0
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round'
  const red = hurt ? '#ffd0d0' : '#8e1c22'
  // sack
  c.fillStyle = hurt ? '#fff' : '#a8875a'; c.strokeStyle = '#111'; c.lineWidth = 4 * sc
  c.beginPath(); c.ellipse(cx + 190 * sc, cy + 190 * sc, 90 * sc, 70 * sc, -.2, 0, 7); c.fill(); c.stroke()
  // cloak hump
  c.fillStyle = red
  c.beginPath(); c.moveTo(cx - 230 * sc, cy + 260 * sc); c.quadraticCurveTo(cx - 280 * sc, cy - 120 * sc, cx - 20 * sc, cy - 170 * sc)
  c.quadraticCurveTo(cx + 260 * sc, cy - 200 * sc, cx + 250 * sc, cy + 260 * sc); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = 'rgba(30,0,0,.35)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(cx + ((i * 137) % 440 - 220) * sc, cy + ((i * 71) % 380 - 140) * sc, (2 + i % 3) * sc, 0, 7); c.fill() }
  // chains
  c.strokeStyle = '#3a3a40'; c.lineWidth = 5 * sc
  for (const [y0, y1] of [[40, 140], [120, 230]]) for (let i = 0; i < 16; i++) {
    const u = i / 15, x = cx + (-210 + u * 420) * sc, y = cy + lerp(y0, y1, u) * sc + Math.sin(u * Math.PI) * 30 * sc
    c.beginPath(); c.ellipse(x, y, 10 * sc, 6 * sc, .4, 0, 7); c.stroke()
  }
  // claw arm holding a chain w/ a star swinging
  const sw = Math.sin(t * 1.6) * .3
  c.strokeStyle = '#0a0608'; c.lineWidth = 22 * sc
  c.beginPath(); c.moveTo(cx - 140 * sc, cy + 20 * sc); c.quadraticCurveTo(cx - 230 * sc, cy + 80 * sc, cx - 210 * sc, cy + 160 * sc); c.stroke()
  const hx = cx - 210 * sc, hy = cy + 170 * sc
  c.lineWidth = 6 * sc; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + (i - 1.5) * 14 * sc, hy + 40 * sc); c.stroke() }
  c.strokeStyle = '#4a4a50'; c.lineWidth = 3 * sc; const sx = hx + Math.sin(sw) * 110 * sc, sy = hy + Math.cos(sw) * 110 * sc
  c.beginPath(); c.moveTo(hx, hy + 30 * sc); c.lineTo(sx, sy); c.stroke()
  c.fillStyle = '#e8d070'; c.strokeStyle = '#111'; c.lineWidth = 2 * sc; c.beginPath()
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = (i % 2 ? 7 : 16) * sc; c.lineTo(sx + Math.cos(a) * r, sy + 14 * sc + Math.sin(a) * r) }
  c.closePath(); c.fill(); c.stroke()
  // throwing arm
  c.strokeStyle = '#0a0608'; c.lineWidth = 22 * sc
  c.beginPath(); c.moveTo(cx + 120 * sc, cy); c.quadraticCurveTo(cx + 230 * sc, cy - 40 * sc - open * 60 * sc, cx + 250 * sc, cy - 120 * sc - open * 50 * sc); c.stroke()
  c.lineWidth = 6 * sc; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(cx + 250 * sc, cy - 120 * sc - open * 50 * sc); c.lineTo(cx + (240 + i * 12) * sc, cy - (165 + open * 50) * sc); c.stroke() }
  // matted fur ruff
  c.fillStyle = hurt ? '#fff' : '#e8e0d0'; c.strokeStyle = '#111'; c.lineWidth = 3 * sc
  c.beginPath(); c.moveTo(cx - 120 * sc, cy - 40 * sc)
  for (let i = 0; i <= 20; i++) { const a = Math.PI + i / 20 * Math.PI * 2; c.lineTo(cx + Math.cos(a) * (120 + (i % 2) * 22) * sc, cy - 30 * sc + Math.sin(a) * (90 + (i % 2) * 18) * sc) }
  c.closePath(); c.fill(); c.stroke()
  c.strokeStyle = 'rgba(80,70,60,.6)'; c.lineWidth = 2 * sc; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * 80 * sc, cy - 30 * sc + Math.sin(a) * 60 * sc); c.lineTo(cx + Math.cos(a) * 125 * sc, cy - 30 * sc + Math.sin(a) * 95 * sc); c.stroke() }
  // hood + the dark face
  c.fillStyle = red; c.strokeStyle = '#111'; c.lineWidth = 4 * sc
  c.beginPath(); c.ellipse(cx, cy - 60 * sc, 95 * sc, 100 * sc, 0, Math.PI, 0); c.lineTo(cx + 95 * sc, cy - 40 * sc); c.lineTo(cx - 95 * sc, cy - 40 * sc); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = '#030104'; c.beginPath(); c.ellipse(cx, cy - 40 * sc, 70 * sc, 72 * sc, 0, 0, 7); c.fill()
  for (const d of [-1, 1]) {
    c.fillStyle = o.phase2 ? '#ff3030' : '#fffbea'; c.beginPath(); c.ellipse(cx + d * 26 * sc, cy - 58 * sc, 11 * sc, 17 * sc, d * .4, 0, 7); c.fill()
    c.save(); c.globalCompositeOperation = 'lighter'; glowL(c, cx + d * 26 * sc, cy - 58 * sc, 40 * sc, o.phase2 ? 'rgba(255,40,40,A)' : 'rgba(255,250,220,A)', .3); c.restore()
  }
  c.fillStyle = '#f4f0ea'
  const gy = cy - 12 * sc
  c.beginPath(); c.moveTo(cx - 44 * sc, gy)
  for (let i = 0; i <= 12; i++) c.lineTo(cx - 44 * sc + i * 7.33 * sc, gy + (i % 2 ? 12 + open * 18 : 0) * sc)
  c.lineTo(cx + 44 * sc, gy - 4 * sc); c.closePath(); c.fill()
  // breath
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(cx - 60 * sc - (t * 40 % 60) * sc, cy - 10 * sc, (14 + (t * 20 % 20)) * sc, 9 * sc, 0, 0, 7); c.fill()
  // curled horn (+ a broken one)
  c.strokeStyle = '#111'; c.lineWidth = 26 * sc
  c.beginPath(); c.moveTo(cx - 40 * sc, cy - 140 * sc); c.bezierCurveTo(cx - 70 * sc, cy - 260 * sc, cx + 60 * sc, cy - 300 * sc, cx + 70 * sc, cy - 230 * sc); c.stroke()
  c.lineWidth = 14 * sc; c.beginPath(); c.arc(cx + 50 * sc, cy - 228 * sc, 20 * sc, 0, Math.PI * 1.4); c.stroke()
  c.strokeStyle = '#3a3438'; c.lineWidth = 3 * sc; for (let i = 1; i < 7; i++) { const u = i / 7; c.beginPath(); c.arc(lerp(cx - 50 * sc, cx + 60 * sc, u), cy - 140 * sc - Math.sin(u * Math.PI) * 120 * sc - u * 80 * sc, 10 * sc, 0, Math.PI); c.stroke() }
  c.strokeStyle = '#111'; c.lineWidth = 20 * sc; c.beginPath(); c.moveTo(cx + 50 * sc, cy - 140 * sc); c.lineTo(cx + 80 * sc, cy - 180 * sc); c.stroke()
  c.restore()
  return { x0: cx - 70 * sc, x1: cx + 70 * sc, y0: cy - 112 * sc, y1: cy + 32 * sc }
}

function drawImgFeet(c, im, x, y, h, flip) {
  const w = im.width * h / im.height
  c.save(); c.translate(x, y); if (flip) c.scale(-1, 1)
  c.drawImage(im, -w / 2, -h, w, h); c.restore()
}
function nameTag(c, name, x, y) {
  c.font = 'bold 17px Trebuchet MS'; c.textAlign = 'center'
  c.lineWidth = 4; c.strokeStyle = '#000'; c.strokeText(name, x, y); c.fillStyle = '#fff'; c.fillText(name, x, y)
}
function glowL(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0))
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2)
}
const BULB = ['#ff4a5a', '#ffd23f', '#5ab0ff', '#7dff9a', '#ff9af0']
function hexA(h) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},A)` }
function lightString(c, x1, y1, x2, y2, sag, n, beat, alive = 1, t = 0) {
  c.strokeStyle = '#1a2a1a'; c.lineWidth = 2
  c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag * 2, x2, y2); c.stroke()
  for (let i = 1; i < n; i++) {
    const u = i / n, x = (1 - u) * (1 - u) * x1 + 2 * u * (1 - u) * (x1 + x2) / 2 + u * u * x2
    const y = (1 - u) * (1 - u) * y1 + 2 * u * (1 - u) * ((y1 + y2) / 2 + sag * 2) + u * u * y2
    const on = alive > .5 || (alive > 0 && Math.sin(t * 9 + i * 3) > .7)
    c.fillStyle = on ? BULB[i % 5] : '#333'
    c.beginPath(); c.arc(x, y + 4, 4, 0, 7); c.fill()
    if (on) { c.globalCompositeOperation = 'lighter'; glowL(c, x, y + 4, 16, hexA(BULB[i % 5]), .35 + beat * .3); c.globalCompositeOperation = 'source-over' }
  }
}

/* ========== CUTSCENE ROOMS ========== */
let room = null
function newRoom() {
  return { scene: 'black', cast: [], expr: {}, h: 11, m: 55, lights: 1, fire: true, creep: 0, freeze: false,
    flicker: false, glitch: 0, shake: 0, flash: 0, letter: -1, t: 0, st: 0, day: false, momLook: 0,
    form: 'masked', inf: 0, glow: 0, hands: 0, split: 0, grow: 0, warm: 0, clock: 0 }
}
const CAST_X = { 1: [480], 2: [380, 580], 3: [290, 480, 670] }
const snowflakes = Array.from({ length: 110 }, () => ({ x: rand(0, W), y: rand(0, H), s: rand(1.5, 3.5), v: rand(20, 55) }))
function drawSnow(dt, x0 = 0, y0 = 0, w = W, h = H) {
  ctx.fillStyle = 'rgba(255,255,255,.9)'
  for (const f of snowflakes) {
    f.y += f.v * dt; f.x += Math.sin(room.t + f.v) * 10 * dt; if (f.y > H) { f.y = -5; f.x = rand(0, W) }
    ctx.beginPath(); ctx.arc(x0 + (f.x / W) * w, y0 + (f.y / H) * h, f.s * (w / W * .6 + .4), 0, 7); ctx.fill()
  }
}
const winJester = { ...JPAL[0], eyes: 'x', smile: true, tilt: .3 }
function windowFrame(x, y, w, h, sky, dt) {
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 12, y - 12, w + 24, h + 24)
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h)
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  ctx.fillStyle = '#e8eef6'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 10, w * .8, 40, 0, 0, 7); ctx.fill()
  drawSnow(dt, x, y, w, h)
  if (room.creep > .55 && Math.sin(room.t * 1.1) > .6) drawMask(ctx, x + w * .72, y + h * .72, 5, winJester, room.creep > .8, 2, .3, room.t) // jester at the window
  ctx.restore()
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke()
  ctx.fillStyle = '#e8eef6'; ctx.beginPath(); ctx.roundRect(x - 14, y + h + 6, w + 28, 12, 6); ctx.fill()
}
function drawClock(x, y, r) {
  ctx.fillStyle = '#5a2a14'; ctx.beginPath(); ctx.arc(x, y, r + 8, 0, 7); ctx.fill()
  ctx.fillStyle = '#fff8e8'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#3a2414'
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.fillRect(x + Math.sin(a) * (r - 8) - 2, y - Math.cos(a) * (r - 8) - 2, 4, 4) }
  const hr = ((room.h % 12) + room.m / 60) / 12 * Math.PI * 2, mn = room.m / 60 * Math.PI * 2
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#111'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(hr) * r * .5, y - Math.cos(hr) * r * .5); ctx.stroke()
  ctx.lineWidth = 3; ctx.strokeStyle = room.h === 12 ? '#d00' : '#111'
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(mn) * r * .8, y - Math.cos(mn) * r * .8); ctx.stroke()
  ctx.fillStyle = '#2f8a4f'; ctx.beginPath(); ctx.ellipse(x - 10, y - r - 6, 10, 5, -.4, 0, 7); ctx.ellipse(x + 10, y - r - 6, 10, 5, .4, 0, 7); ctx.fill()
  ctx.fillStyle = '#d8333f'; ctx.beginPath(); ctx.arc(x, y - r - 6, 4, 0, 7); ctx.fill()
}
function drawTree(x, y, sc, beat, lit = 1) {
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - 10 * sc, y - 30 * sc, 20 * sc, 30 * sc)
  for (const [up, w] of [[0, 115], [58, 92], [110, 68], [152, 42]]) {
    ctx.fillStyle = lit ? '#2a7040' : '#2a332c'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(x - w * sc, y - (28 + up) * sc); ctx.quadraticCurveTo(x - w * .3 * sc, y - (60 + up) * sc, x, y - (112 + up) * sc)
    ctx.quadraticCurveTo(x + w * .3 * sc, y - (60 + up) * sc, x + w * sc, y - (28 + up) * sc); ctx.closePath(); ctx.fill(); ctx.stroke()
    if (lit) { ctx.strokeStyle = '#e8eef6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - w * .8 * sc, y - (34 + up) * sc); ctx.quadraticCurveTo(x, y - (20 + up) * sc, x + w * .8 * sc, y - (40 + up) * sc); ctx.stroke() }
  }
  for (let i = 0; i < 22; i++) {
    const tt = i / 22, yy = y - (40 + tt * 190) * sc, w = 104 * (1 - tt * .82) * sc
    const xx = x + Math.sin(i * 2.4) * w * .8, col = BULB[i % 5]
    ctx.fillStyle = lit ? col : '#444'; ctx.beginPath(); ctx.arc(xx, yy, 5 * sc, 0, 7); ctx.fill()
    if (lit) { ctx.globalCompositeOperation = 'lighter'; glowL(ctx, xx, yy, 18 * sc, hexA(col), .3 + beat * .35); ctx.globalCompositeOperation = 'source-over' }
  }
  ;[[-50, 60, '#d8333f'], [40, 75, '#ffd23f'], [-20, 120, '#5ab0ff'], [25, 150, '#d8333f'], [-60, 25, '#ff9af0']].forEach(([dx, up, c]) => {
    ctx.fillStyle = lit ? c : '#555'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + dx * sc, y - up * sc, 8 * sc, 0, 7); ctx.fill(); ctx.stroke()
  })
  ctx.fillStyle = lit ? '#ffd23f' : '#777'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath()
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = (i % 2 ? 8 : 18) * sc; ctx.lineTo(x + Math.cos(a) * r, y - 268 * sc + Math.sin(a) * r) }
  ctx.closePath(); ctx.fill(); ctx.stroke()
  if (lit) { ctx.globalCompositeOperation = 'lighter'; glowL(ctx, x, y - 268 * sc, 60 * sc, 'rgba(255,220,120,A)', .4 + beat * .3); ctx.globalCompositeOperation = 'source-over' }
}
function present(x, y, w, h, c, rib) {
  ctx.fillStyle = c; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x, y - h, w, h, 3); ctx.fill(); ctx.stroke()
  ctx.fillStyle = rib; ctx.fillRect(x + w / 2 - 4, y - h, 8, h); ctx.fillRect(x, y - h * .6, w, 6)
  ctx.beginPath(); ctx.ellipse(x + w / 2 - 7, y - h - 4, 7, 4, -.5, 0, 7); ctx.ellipse(x + w / 2 + 7, y - h - 4, 7, 4, .5, 0, 7); ctx.fill(); ctx.stroke()
}

function drawTown(dt, beat) {
  const g = ctx.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#0b1230'); g.addColorStop(1, '#2a2450')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(800, 90, 34, 0, 7); ctx.fill()
  ctx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 53) % 220, 2, 2)
  for (const [hx, col] of [[20, '#7a3a2e'], [210, '#3a5a7a'], [620, '#6a4a7a'], [800, '#7a5a2e']]) {
    ctx.fillStyle = col; ctx.strokeStyle = '#111'; ctx.lineWidth = 3
    ctx.fillRect(hx, 270, 160, 170); ctx.strokeRect(hx, 270, 160, 170)
    ctx.fillStyle = '#e8eef6'; ctx.beginPath(); ctx.moveTo(hx - 16, 276); ctx.lineTo(hx + 80, 196); ctx.lineTo(hx + 176, 276); ctx.closePath(); ctx.fill(); ctx.stroke()
    for (const wx of [hx + 22, hx + 98]) {
      ctx.fillStyle = '#ffc45a'; ctx.fillRect(wx, 310, 40, 44); ctx.strokeRect(wx, 310, 40, 44)
      ctx.fillStyle = '#111'; ctx.fillRect(wx + 18, 310, 4, 44); ctx.fillRect(wx, 330, 40, 4)
      ctx.globalCompositeOperation = 'lighter'; glowL(ctx, wx + 20, 332, 70, 'rgba(255,170,60,A)', .25); ctx.globalCompositeOperation = 'source-over'
    }
    ctx.fillStyle = '#4a2c1a'; ctx.fillRect(hx + 64, 380, 32, 60); ctx.strokeRect(hx + 64, 380, 32, 60)
    ctx.strokeStyle = '#2f8a4f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(hx + 80, 396, 9, 0, 7); ctx.stroke()
    lightString(ctx, hx - 10, 276, hx + 80, 200, 8, 7, beat)
    lightString(ctx, hx + 80, 200, hx + 170, 276, 8, 7, beat)
  }
  ctx.fillStyle = '#e8eef6'; ctx.fillRect(0, 440, W, 160)
  ctx.fillStyle = '#d0dae6'; ctx.beginPath(); ctx.moveTo(380, 600); ctx.lineTo(450, 440); ctx.lineTo(510, 440); ctx.lineTo(580, 600); ctx.fill()
  drawTree(480, 450, .95, beat)
  for (const lx of [400, 560]) {
    ctx.fillStyle = '#222'; ctx.fillRect(lx - 3, 330, 6, 120); ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(lx, 326, 9, 0, 7); ctx.fill()
    ctx.globalCompositeOperation = 'lighter'; glowL(ctx, lx, 326, 90, 'rgba(255,200,90,A)', .3); ctx.globalCompositeOperation = 'source-over'
  }
  ctx.font = 'bold 20px Trebuchet MS'; ctx.textAlign = 'center'
  ctx.fillStyle = '#5a2a14'; ctx.fillRect(700, 444, 150, 36); ctx.fillStyle = '#fff1d6'; ctx.fillText('HOLLOWPINE', 775, 469)
  ctx.fillStyle = '#5a2a14'; ctx.fillRect(772, 480, 6, 40)
  drawSnow(dt)
}
function drawBedroom(dt, beat) {
  ctx.fillStyle = '#f2d8b8'; ctx.fillRect(0, 0, W, 390)
  ctx.fillStyle = 'rgba(200,120,90,.12)'; for (let x = 0; x < W; x += 50) ctx.fillRect(x, 0, 18, 390)
  ctx.fillStyle = '#9a6a48'; ctx.fillRect(0, 390, W, 210)
  ctx.fillStyle = '#c8323c'; ctx.beginPath(); ctx.ellipse(470, 520, 260, 50, 0, 0, 7); ctx.fill()
  windowFrame(90, 90, 210, 170, '#bcd8f2', dt)
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3
  ctx.fillStyle = '#6a3a22'; ctx.fillRect(600, 300, 16, 150); ctx.fillRect(900, 300, 16, 150)
  ctx.fillStyle = '#2f8a4f'; ctx.beginPath(); ctx.roundRect(606, 350, 304, 72, 10); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#fff'; for (let x = 626; x < 900; x += 40) { ctx.beginPath(); ctx.arc(x, 386, 6, 0, 7); ctx.fill() }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(820, 320, 80, 40, 12); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#fff'; ctx.fillRect(390, 90, 110, 120); ctx.strokeRect(390, 90, 110, 120); ctx.fillStyle = '#c8323c'; ctx.fillRect(390, 90, 110, 26)
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center'; ctx.fillText('DECEMBER', 445, 109)
  ctx.fillStyle = '#222'; ctx.font = 'bold 44px Arial'; ctx.fillText('24', 445, 175)
  ctx.strokeStyle = '#c8323c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(445, 160, 34, 26, 0, 0, 7); ctx.stroke()
  ctx.fillStyle = '#6a3a22'; ctx.fillRect(700, 230, 140, 12)
  drawTree(770, 230, .3, beat)
  lightString(ctx, 0, 20, 480, 30, 14, 14, beat); lightString(ctx, 480, 30, W, 20, 14, 14, beat)
  ctx.globalCompositeOperation = 'lighter'; glowL(ctx, 195, 175, 260, 'rgba(255,240,210,A)', .18); ctx.globalCompositeOperation = 'source-over'
}
function drawHall(dt, beat) {
  ctx.fillStyle = '#c9d6e4'; ctx.fillRect(0, 0, W, 380)
  ctx.fillStyle = '#e6dfd2'; ctx.fillRect(0, 380, W, 220)
  ctx.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 0; x < W; x += 60) ctx.fillRect(x, 380, 2, 220)
  for (let x = 20; x < W; x += 66) {
    ctx.fillStyle = '#3d5a80'; ctx.fillRect(x, 100, 60, 280); ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.strokeRect(x, 100, 60, 280)
    ctx.fillStyle = '#22344d'; for (let v = 0; v < 4; v++) ctx.fillRect(x + 14, 118 + v * 8, 32, 3)
    ctx.fillRect(x + 48, 236, 4, 18)
    if ((x / 66 | 0) % 3 === 1) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3
      for (let a = 0; a < 3; a++) { ctx.beginPath(); ctx.moveTo(x + 30 + Math.cos(a * 1.05) * 14, 190 + Math.sin(a * 1.05) * 14); ctx.lineTo(x + 30 - Math.cos(a * 1.05) * 14, 190 - Math.sin(a * 1.05) * 14); ctx.stroke() }
    }
  }
  ctx.strokeStyle = '#2a7040'; ctx.lineWidth = 12
  ctx.beginPath(); ctx.moveTo(0, 70); for (let x = 0; x <= W; x += 120) ctx.quadraticCurveTo(x + 60, 100, x + 120, 70); ctx.stroke()
  lightString(ctx, 0, 72, W, 72, 14, 24, beat)
}
function drawLiving(dt, beat) {
  const day = room.day
  ctx.fillStyle = day ? '#c25a48' : '#7a2a24'; ctx.fillRect(0, 0, W, 390)
  ctx.fillStyle = 'rgba(255,220,180,.07)'; for (let x = 0; x < W; x += 40) ctx.fillRect(x, 0, 16, 300)
  ctx.fillStyle = day ? '#8a3a30' : '#4a1814'; ctx.fillRect(0, 300, W, 90)
  ctx.fillStyle = '#7a4a2e'; ctx.fillRect(0, 390, W, 210)
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 410; y < H; y += 30) ctx.fillRect(0, y, W, 2)
  ctx.fillStyle = '#a8232f'; ctx.beginPath(); ctx.ellipse(480, 510, 320, 60, 0, 0, 7); ctx.fill()
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(480, 510, 290, 48, 0, 0, 7); ctx.stroke()
  windowFrame(330, 80, 150, 140, day ? '#cfe3f5' : '#0b1430', dt)
  ctx.fillStyle = '#9a4a34'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.fillRect(630, 220, 230, 170); ctx.strokeRect(630, 220, 230, 170)
  ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 232; y < 390; y += 18) for (let x = 630 + (y % 36 ? 0 : 22); x < 860; x += 44) ctx.fillRect(x, y, 2, 16)
  ctx.fillStyle = '#1a0a08'; ctx.beginPath(); ctx.roundRect(680, 280, 130, 110, [50, 50, 0, 0]); ctx.fill()
  if (room.fire) {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = ['#ff6a2a', '#ffd23f', '#ff9a3a'][i % 3]
      ctx.beginPath(); ctx.ellipse(702 + i * 17, 380 - Math.abs(Math.sin(room.t * 9 + i)) * 12, 10, 26 + Math.sin(room.t * 7 + i) * 7, 0, 0, 7); ctx.fill()
    }
    ctx.fillStyle = '#4a2a1a'; ctx.fillRect(700, 382, 90, 10)
  }
  ctx.fillStyle = '#4a2a14'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.fillRect(612, 206, 266, 18); ctx.strokeRect(612, 206, 266, 18)
  ctx.strokeStyle = '#2a7040'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(614, 214); ctx.quadraticCurveTo(745, 240, 876, 214); ctx.stroke()
  ;[['#d8333f', 650], ['#2f8a4f', 715], ['#3a7fd8', 780]].forEach(([c, x]) => {
    ctx.fillStyle = c; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(x, 224); ctx.lineTo(x + 24, 224); ctx.lineTo(x + 24, 262); ctx.lineTo(x + 34, 270); ctx.lineTo(x + 26, 282); ctx.lineTo(x - 2, 276); ctx.lineTo(x, 262); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, 222, 28, 9)
  })
  drawClock(745, 130, 38)
  ctx.fillStyle = '#5a3420'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.fillRect(470, 380, 120, 12); ctx.strokeRect(470, 380, 120, 12); ctx.fillRect(480, 392, 10, 50); ctx.fillRect(570, 392, 10, 50)
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(505, 378, 26, 7, 0, 0, 7); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#c88a4a'; for (const cx of [494, 508, 520]) { ctx.beginPath(); ctx.arc(cx, 372, 7, 0, 7); ctx.fill(); ctx.stroke() }
  ctx.fillStyle = '#fff'; ctx.fillRect(546, 352, 18, 28); ctx.strokeRect(546, 352, 18, 28)
  if (!day) {
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2
    for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(560 + i * 6, 348); ctx.quadraticCurveTo(552 + i * 6 + Math.sin(room.t * 2 + i) * 6, 336, 562 + i * 6, 322); ctx.stroke() }
  }
  ctx.fillStyle = '#4a2c1a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.fillRect(880, 170, 80, 270); ctx.strokeRect(880, 170, 80, 270)
  ctx.strokeStyle = '#2a7040'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(920, 230, 20, 0, 7); ctx.stroke()
  ctx.fillStyle = '#d8333f'; ctx.beginPath(); ctx.arc(920, 250, 6, 0, 7); ctx.fill()
  drawTree(160, 470, 1, beat, room.lights > .5 ? 1 : 0)
  present(80, 470, 50, 38, '#d8333f', '#ffd23f'); present(140, 474, 44, 30, '#3a7fd8', '#fff'); present(196, 470, 56, 42, '#2f8a4f', '#d8333f')
  // jester ornament on the tree. turns to look at you
  drawMask(ctx, 205, 320, 2.2, winJester, room.creep > .6, 1.2, room.creep * .6, room.t)
  lightString(ctx, 0, 30, 480, 34, 12, 14, beat, room.lights, room.t); lightString(ctx, 480, 34, W, 30, 12, 14, beat, room.lights, room.t)
  if (room.letter >= 0) {
    room.letter = Math.min(1, room.letter + dt * .7)
    const lx = 880 - room.letter * 100
    ctx.fillStyle = '#f4ecd8'; ctx.fillRect(lx, 428, 54, 30); ctx.strokeStyle = '#a33'; ctx.lineWidth = 2; ctx.strokeRect(lx, 428, 54, 30)
    ctx.beginPath(); ctx.moveTo(lx, 428); ctx.lineTo(lx + 27, 446); ctx.lineTo(lx + 54, 428); ctx.stroke()
    ctx.fillStyle = '#c8202c'; ctx.beginPath(); ctx.arc(lx + 27, 446, 5, 0, 7); ctx.fill()
  }
}
// inside the gingerbread house
function drawGrotto(dt, beat, withSanta = true) {
  const r = room, warm = r.warm
  ctx.fillStyle = warm ? '#8a5a34' : '#3a2416'; ctx.fillRect(0, 0, W, H)
  // gingerbread wall panels w/ icing
  for (let x = 0; x < W; x += 120) {
    ctx.fillStyle = warm ? '#a8703e' : '#4a2e1c'; ctx.fillRect(x + 6, 40, 108, 360)
    ctx.strokeStyle = warm ? '#fff' : '#9a948a'; ctx.lineWidth = 6; ctx.setLineDash([2, 10]); ctx.lineCap = 'round'
    ctx.strokeRect(x + 14, 48, 92, 344); ctx.setLineDash([])
  }
  // icing drip along the top
  ctx.fillStyle = warm ? '#fff' : '#b0aaa0'
  ctx.fillRect(0, 0, W, 34)
  for (let x = 0; x < W; x += 30) { ctx.beginPath(); ctx.ellipse(x + 15, 34, 12, 10 + (x % 90 ? 4 : 14), 0, 0, Math.PI); ctx.fill() }
  // candy cane pillars
  for (const px of [70, 890]) {
    ctx.fillStyle = '#f6f1ea'; ctx.fillRect(px - 22, 40, 44, 420)
    ctx.fillStyle = warm ? '#c8202c' : '#5a2a2a'
    for (let y = 40; y < 460; y += 40) { ctx.beginPath(); ctx.moveTo(px - 22, y); ctx.lineTo(px + 22, y + 22); ctx.lineTo(px + 22, y + 38); ctx.lineTo(px - 22, y + 16); ctx.fill() }
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.strokeRect(px - 22, 40, 44, 420)
  }
  // floor
  ctx.fillStyle = warm ? '#6a3a22' : '#20140c'; ctx.fillRect(0, 440, W, 160)
  for (let x = 0; x < W; x += 60) { ctx.fillStyle = (x / 60) % 2 ? (warm ? '#c8202c' : '#3a1414') : (warm ? '#f6f1ea' : '#4a4440'); ctx.fillRect(x, 440, 60, 14) }
  // unsent letters everywhere
  for (let i = 0; i < 26; i++) {
    const lx = (i * 173) % 860 + 50, ly = 470 + (i * 37) % 110
    ctx.save(); ctx.translate(lx, ly); ctx.rotate((i % 7 - 3) * .2)
    ctx.fillStyle = '#e8e0cc'; ctx.fillRect(-16, -10, 32, 20); ctx.strokeStyle = '#7a2a2a'; ctx.lineWidth = 1.5; ctx.strokeRect(-16, -10, 32, 20)
    ctx.beginPath(); ctx.moveTo(-16, -10); ctx.lineTo(0, 2); ctx.lineTo(16, -10); ctx.stroke()
    ctx.restore()
  }
  // workshop table w/ toys
  ctx.fillStyle = '#4a2a14'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.fillRect(130, 330, 180, 14); ctx.strokeRect(130, 330, 180, 14); ctx.fillRect(140, 344, 10, 96); ctx.fillRect(290, 344, 10, 96)
  present(150, 330, 40, 30, warm ? '#2f8a4f' : '#2a3a2a', '#ffd23f'); present(240, 330, 46, 40, warm ? '#3a7fd8' : '#2a2a3a', '#fff')
  drawMask(ctx, 210, 306, 2.4, winJester, false, 1.2, .5, room.t)
  // the big chair
  ctx.fillStyle = warm ? '#8a1018' : '#3a0a10'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4
  ctx.beginPath(); ctx.roundRect(400, 150, 160, 290, [70, 70, 8, 8]); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(480, 176, 10, 0, 7); ctx.fill(); ctx.stroke()
  // stuck clock
  room.h = 11; room.m = 59 + r.clock
  drawClock(740, 140, 40)
  lightString(ctx, 90, 70, 870, 70, 16, 20, beat, warm ? 1 : .25, r.t)
  if (!withSanta) return
  const sx = 480, sy = 470, f = r.form
  if (f === 'masked' || f === 'young' || f === 'freed') {
    drawSanta(ctx, sx, sy, 7.6, { form: f === 'masked' ? 'masked' : 'young', inf: r.inf, glow: r.glow, hands: r.hands, expr: r.expr.Santa }, r.t)
    drawShadow(ctx, sx, sy, 7.6, r.split)
    nameTag(ctx, 'Santa', sx, sy - 330)
  } else if (f === 'puppeteer') {
    // santa knocked out on the floor, mask off
    ctx.save(); ctx.translate(250, 520); ctx.rotate(-Math.PI / 2); drawSanta(ctx, 0, 0, 4.4, { form: 'young', expr: 'sad' }, r.t); ctx.restore()
    const tips = drawPuppeteer(ctx, 560, sy, 7.4, r.t, speaker === 'Puppeteer')
    ctx.strokeStyle = 'rgba(230,230,240,.5)'; ctx.lineWidth = 1
    for (const p of tips) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (p.x - 480) * .3, H); ctx.stroke() }
    nameTag(ctx, 'The Puppeteer', 560, 90)
  } else if (f === 'krampus') {
    drawKrampus(ctx, 480, 330, .5 + r.grow * .45, r.t, { open: Math.abs(Math.sin(r.t * 3)) })
  }
}

function drawRoom(dt) {
  const r = room; r.t += dt; r.st += dt
  const beat = pulse()
  ctx.save()
  if (r.shake > 0) ctx.translate(rand(-r.shake, r.shake), rand(-r.shake, r.shake))
  ctx.fillStyle = '#000'; ctx.fillRect(-20, -20, W + 40, H + 40)
  if (r.scene === 'black') drawSnow(dt)
  else if (r.scene === 'fairPast' || r.scene === 'fairNow') drawFairBg(dt, r.scene === 'fairPast', r.freeze, beat, r.clock)
  else if (r.scene === 'grotto') drawGrotto(dt, beat)
  else {
    if (r.scene === 'living') drawLiving(dt, beat)
    else if (r.scene === 'bedroom') drawBedroom(dt, beat)
    else if (r.scene === 'hall') drawHall(dt, beat)
    else if (r.scene === 'town') drawTown(dt, beat)
    const xs = CAST_X[r.cast.length] || []
    r.cast.forEach((name, i) => {
      if (r.flicker && Math.random() < .3) return
      const ch = CHARS[name], x = xs[i], bob = speaker === name ? Math.abs(Math.sin(r.t * 8)) * 4 : 0
      const im = spr(ch.img)
      if (im) drawImgFeet(ctx, im, x, 462 - bob, 220)
      else drawChar(ctx, x, 462, 8.2, ch, r.expr[name] || 'calm', bob, name === 'Mom' ? r.momLook : 0)
      nameTag(ctx, name, x, 462 - 232)
    })
    if (r.scene === 'living' && !r.day && r.lights > .5) {
      ctx.globalCompositeOperation = 'lighter'
      if (r.fire) glowL(ctx, 745, 350, 380, 'rgba(255,130,40,A)', .26 + Math.random() * .04)
      glowL(ctx, 160, 340, 300, 'rgba(255,170,80,A)', .12 + beat * .07)
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  ctx.restore()
  if (r.scene === 'fairPast') { // old film look
    ctx.fillStyle = 'rgba(255,200,120,.12)'; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 3; i++) ctx.fillRect(irand(0, W), 0, 1, H)
  }
  if (r.creep > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 620)
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,10,${r.creep * .85})`)
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  }
  let dk = 1 - r.lights
  if (r.flicker) dk = Math.random() < .5 ? .85 : .1
  if (dk > 0) { ctx.fillStyle = `rgba(0,0,8,${dk})`; ctx.fillRect(0, 0, W, H) }
  if (r.glitch > 0) {
    for (let i = 0; i < 8; i++) { const y = irand(0, H - 30), h = irand(6, 30); ctx.drawImage(cv, 0, y, W, h, rand(-40, 40) * r.glitch, y, W, h) }
    ctx.fillStyle = `rgba(255,40,40,${.12 * r.glitch})`; ctx.fillRect(0, 0, W, H)
  }
  if (r.flash > 0) { ctx.fillStyle = `rgba(0,0,0,${r.flash})`; ctx.fillRect(0, 0, W, H); r.flash = Math.max(0, r.flash - dt * 4) }
}

/* ========== THE FAIR (background) ========== */
const HOR = 262
const groundY = z => HOR + 430 / z
const sxOf = (x, z) => W / 2 + x * 620 / z
const DOOR = { x: 480, y: HOR + 22 } // gingerbread house door on screen
const fairFlakes = Array.from({ length: 160 }, () => ({ x: rand(0, W), y: rand(0, H), s: rand(1, 3), ph: rand(0, 6) }))
const STALLS = [[-1.9, 7.5], [1.9, 7.5], [-2, 4.6], [2, 4.6], [-2.1, 2.9], [2.1, 2.9]]
const pastJesters = [0, 1, 2, 3].map(i => ({ look: jesterLook(), x: 330 + i * 100, ph: i * 1.3 }))

function drawStall(x, z, alive, beat, t) {
  const cx = sxOf(x, z), gy = groundY(z), sc = 1 / z
  const w = 520 * sc, h = 420 * sc, left = cx - w / 2
  ctx.strokeStyle = '#111'; ctx.lineWidth = Math.max(1.5, 6 * sc)
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(left + w * .05, gy - h * .55, w * .9, h * .55); ctx.strokeRect(left + w * .05, gy - h * .55, w * .9, h * .55)
  ctx.fillStyle = '#2a1810'; ctx.fillRect(left + w * .12, gy - h * .5, w * .76, h * .22)
  ctx.fillStyle = '#4a2c1a'; ctx.fillRect(left + w * .05, gy - h * .9, w * .06, h * .4); ctx.fillRect(left + w * .89, gy - h * .9, w * .06, h * .4)
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? (alive ? '#fff1d6' : '#8a867c') : (alive ? '#d8333f' : '#6a2a2a')
    ctx.beginPath(); ctx.moveTo(left + i * w / 6, gy - h * .9); ctx.lineTo(left + (i + 1) * w / 6, gy - h * .9)
    ctx.lineTo(left + (i + 1) * w / 6, gy - h * .72); ctx.arc(left + (i + .5) * w / 6, gy - h * .72, w / 12, 0, Math.PI); ctx.closePath(); ctx.fill()
  }
  ctx.strokeRect(left, gy - h * .9, w, h * .18)
  ctx.fillStyle = '#e8eef6'; ctx.fillRect(left - 2, gy - h * .94, w + 4, h * .05)
  lightString(ctx, left, gy - h * .66, left + w, gy - h * .66, 30 * sc, 8, beat, alive ? 1 : .3, t)
}
// big gingerbread house, the fair's main attraction (was the bouncy castle)
function drawHouse(alive, t) {
  const x = 480, base = HOR + 36
  const col = (a, b) => alive ? a : b
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3
  // walls
  ctx.fillStyle = col('#b0743e', '#4a3020'); ctx.beginPath(); ctx.roundRect(x - 130, base - 120, 260, 120, 6); ctx.fill(); ctx.stroke()
  // icing roof
  ctx.fillStyle = col('#f6f1ea', '#8a8478'); ctx.beginPath(); ctx.moveTo(x - 160, base - 112); ctx.lineTo(x, base - 230); ctx.lineTo(x + 160, base - 112); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.fillStyle = col('#c8202c', '#4a2020')
  for (let i = 0; i < 7; i++) { const u = i / 6; ctx.beginPath(); ctx.arc(lerp(x - 140, x - 10, u), lerp(base - 120, base - 215, u), 7, 0, 7); ctx.arc(lerp(x + 140, x + 10, u), lerp(base - 120, base - 215, u), 7, 0, 7); ctx.fill() }
  // icing drips
  ctx.fillStyle = col('#f6f1ea', '#8a8478')
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.ellipse(x - 120 + i * 22, base - 116, 9, 6 + (i % 3) * 5, 0, 0, Math.PI); ctx.fill() }
  // gumdrops + candy windows
  for (const [wx, c] of [[-90, '#7dff9a'], [90, '#ff9af0']]) {
    ctx.fillStyle = col('#ffd27a', '#2a2014'); ctx.beginPath(); ctx.roundRect(x + wx - 22, base - 92, 44, 40, 20); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = col('#c8202c', '#3a2a2a'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + wx, base - 92); ctx.lineTo(x + wx, base - 52); ctx.moveTo(x + wx - 22, base - 72); ctx.lineTo(x + wx + 22, base - 72); ctx.stroke()
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3
    ctx.fillStyle = alive ? c : '#3a3a3a'; ctx.beginPath(); ctx.arc(x + wx, base - 36, 9, Math.PI, 0); ctx.fill(); ctx.stroke()
  }
  // candy cane posts by the door
  for (const d of [-1, 1]) {
    ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#f6f1ea'
    ctx.beginPath(); ctx.moveTo(x + d * 52, base); ctx.lineTo(x + d * 52, base - 70); ctx.arc(x + d * 42, base - 70, 10, 0, Math.PI, true); ctx.stroke()
    ctx.setLineDash([6, 6]); ctx.strokeStyle = col('#c8202c', '#5a2a2a'); ctx.stroke(); ctx.setLineDash([])
  }
  // door
  ctx.lineWidth = 3; ctx.strokeStyle = '#111'
  ctx.fillStyle = '#1a0a06'; ctx.beginPath(); ctx.roundRect(x - 34, base - 70, 68, 70, [34, 34, 0, 0]); ctx.fill(); ctx.stroke()
  if (!alive) { const bl = Math.sin(t * 2.3) > .9 ? 0 : 1; ctx.fillStyle = `rgba(255,230,160,${bl})`; ctx.fillRect(x - 13, base - 40, 5, 5); ctx.fillRect(x + 8, base - 40, 5, 5) }
  // sign
  ctx.fillStyle = col('#5a2a14', '#2a1a14'); ctx.beginPath(); ctx.roundRect(x - 100, base - 168, 200, 34, 8); ctx.fill(); ctx.stroke()
  ctx.font = 'bold 19px Trebuchet MS'; ctx.textAlign = 'center'; ctx.fillStyle = col('#fff1d6', '#8a7a6a')
  ctx.fillText(alive ? "SANTA'S GROTTO" : "SANTA'S GR TTO", x, base - 145)
  if (alive) { ctx.globalCompositeOperation = 'lighter'; glowL(ctx, x, base - 60, 200, 'rgba(255,170,80,A)', .2); ctx.globalCompositeOperation = 'source-over' }
}
function drawFairClock(x, y, r, frac) {
  const mins = 59 + frac // 11:59 -> 12:00
  ctx.fillStyle = '#2a1a14'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(x, y, r + 7, 0, 7); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#f4ead2'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill()
  ctx.fillStyle = '#3a2414'
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.fillRect(x + Math.sin(a) * (r - 6) - 1.5, y - Math.cos(a) * (r - 6) - 1.5, 3, 3) }
  const hr = (11 + mins / 60) / 12 * Math.PI * 2, mn = mins / 60 * Math.PI * 2
  ctx.lineCap = 'round'; ctx.strokeStyle = '#111'
  ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(hr) * r * .5, y - Math.cos(hr) * r * .5); ctx.stroke()
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#c00'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(mn) * r * .85, y - Math.cos(mn) * r * .85); ctx.stroke()
  // second hand so you can SEE time moving
  const sa = frac * 60 * Math.PI * 2 / 60 * 60
  ctx.lineWidth = 1.2; ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(sa) * r * .9, y - Math.cos(sa) * r * .9); ctx.stroke()
}
function drawFairBg(dt, alive, freeze, beat, clockFrac = 0) {
  const t = room ? room.t : 0
  const g = ctx.createLinearGradient(0, 0, 0, HOR)
  if (alive) { g.addColorStop(0, '#162050'); g.addColorStop(1, '#5a3a6a') } else { g.addColorStop(0, '#03050c'); g.addColorStop(1, '#141a2e') }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HOR + 2)
  ctx.fillStyle = alive ? '#fff' : '#889'; for (let i = 0; i < 50; i++) ctx.fillRect((i * 131) % W, (i * 37) % 200, 2, 2)
  ctx.fillStyle = alive ? '#fff8dc' : '#8a8aa0'; ctx.beginPath(); ctx.arc(140, 70, 26, 0, 7); ctx.fill()
  // ground is ice
  const gg = ctx.createLinearGradient(0, HOR, 0, H)
  gg.addColorStop(0, alive ? '#a8bcdc' : '#2e3850'); gg.addColorStop(1, alive ? '#e4eefa' : '#7a88a0')
  ctx.fillStyle = gg; ctx.fillRect(0, HOR, W, H - HOR)
  ctx.strokeStyle = alive ? 'rgba(255,255,255,.35)' : 'rgba(200,220,255,.12)'; ctx.lineWidth = 2
  for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 14, HOR); ctx.lineTo(W / 2 + i * 260, H); ctx.stroke() }
  ctx.strokeStyle = alive ? 'rgba(255,255,255,.5)' : 'rgba(200,220,255,.18)'; ctx.lineWidth = 1.5 // ice scratches
  for (let i = 0; i < 14; i++) { const y = HOR + 30 + (i * 53) % 300, x = (i * 211) % W; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 + i * 3, y + 4); ctx.stroke() }
  // carousel left, tree right
  const cx = 190, cyB = HOR + 20
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3
  ctx.fillStyle = alive ? '#7a2bd1' : '#3a2a4a'; ctx.beginPath(); ctx.moveTo(cx - 90, cyB - 90); ctx.lineTo(cx, cyB - 150); ctx.lineTo(cx + 90, cyB - 90); ctx.closePath(); ctx.fill(); ctx.stroke()
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? (alive ? '#fff1d6' : '#666') : (alive ? '#d8333f' : '#4a2a2a'); ctx.beginPath(); ctx.arc(cx - 75 + i * 30, cyB - 90, 15, 0, Math.PI); ctx.fill(); ctx.stroke() }
  for (const px of [-60, -20, 20, 60]) { ctx.fillStyle = alive ? '#ffd23f' : '#5a5a4a'; ctx.fillRect(cx + px - 2, cyB - 82, 4, 70) }
  ctx.fillStyle = alive ? '#5a3a6a' : '#2a2430'; ctx.beginPath(); ctx.ellipse(cx, cyB - 10, 95, 16, 0, 0, 7); ctx.fill(); ctx.stroke()
  drawTree(790, HOR + 30, .62, beat, alive ? 1 : 0)
  drawHouse(alive, t)
  if (alive) for (const j of pastJesters) { // jesters performing in front of the house
    const tt = freeze ? 0 : t, hop = freeze ? 18 : Math.abs(Math.sin(tt * 4 + j.ph)) * 26
    drawJester(ctx, j.x, HOR + 74 - hop, 2.1, j.look, tt + j.ph)
  }
  drawFairClock(480, 64, 28, clockFrac)
  lightString(ctx, 0, 120, W, 150, 20, 22, beat, alive ? 1 : .3, t)
  lightString(ctx, 0, 210, W, 200, 10, 30, beat, alive ? 1 : .2, t)
  for (const [x, z] of STALLS) if (z > 4) drawStall(x, z, alive, beat, t)
  ctx.fillStyle = 'rgba(255,255,255,.85)'
  for (const f of fairFlakes) {
    if (!freeze && alive) { f.y += 40 * dt; if (f.y > H) f.y = 0 }
    ctx.fillRect(f.x + (!alive ? Math.sin(t * .5 + f.ph) * 1.2 : 0), f.y, f.s, f.s)
  }
}
function drawFairFront(beat, alive, t) { for (const [x, z] of STALLS) if (z <= 4) drawStall(x, z, alive, beat, t) }

/* ========== STORY ========== */
async function runIntro() {
  const t = startStory(() => startLevel())
  state = 'intro'; show(null); fade(false)
  room = newRoom(); setSat(1); sat = 1
  music('calm', CFG.calmBpm, CFG.calmOffset)
  try {
    await narr(t, 'In this town, every kid gets a letter before Christmas Eve.')
    await cut(t, 'town')
    await sub(t, 'A list of chores from the North Pole. Nobody knows who writes them.')
    await sub(t, 'Finish your list before midnight, and you\'re on the Nice List.')
    await sub(t, 'Don\'t... and you end up on the Naughty List.')
    await sub(t, 'Nobody says what happens after that. Nobody has to.')

    await cut(t, 'bedroom', ['You'])
    room.expr.You = 'happy'
    await sub(t, `My name is ${CFG.playerName}. And today is Christmas Eve.`)
    room.expr.You = 'worried'
    await sub(t, 'Everyone in my class already got their letter.')
    await sub(t, 'Everyone.')
    await sub(t, 'Except me.')

    await cut(t, 'hall', ['Zara', 'You', 'Leo'])
    room.expr = { Zara: 'shocked', You: 'calm', Leo: 'calm' }
    await say(t, 'Zara', 'Wait, you STILL didn\'t get your list??')
    await say(t, 'You', 'Nope.')
    room.expr.Leo = 'shocked'
    await say(t, 'Leo', 'Bro. Nobody DOESN\'T get a list.')
    room.expr.Zara = 'worried'; room.expr.Leo = 'calm'
    await say(t, 'Zara', 'My cousin skipped one chore once. Just one.')
    await say(t, 'Leo', 'And?')
    room.expr.Zara = 'sad'
    await say(t, 'Zara', 'He won\'t talk about that Christmas. Ever.')
    room.expr.You = 'worried'
    await say(t, 'You', '...So what do I do?')
    await say(t, 'Leo', 'Do every chore in the house. And pray.')
    await sub(t, 'I thought they were just messing with me.')
    await sub(t, 'I was wrong.')

    await cut(t, 'living', ['Mom', 'You'])
    room.h = 11; room.m = 55; room.expr = { Mom: 'pleased', You: 'happy' }
    await say(t, 'Mom', 'Cookies for Santa are out! Did you finish your list, sweetie?')
    room.expr.You = 'calm'
    await say(t, 'You', '...Yeah. All done.')
    room.expr.You = 'worried'
    await sub(t, 'I lied. I never even got one.')
    await say(t, 'You', 'Mom... what happens to kids on the Naughty List?')
    room.expr.Mom = 'blank'; room.momLook = .15; room.creep = .2; setSat(.75)
    await say(t, 'Mom', '...Why would you ask that?')
    await say(t, 'You', 'No reason.')
    room.expr.Mom = 'happy'; room.momLook = 0
    await say(t, 'Mom', 'Drink your cocoa, honey. It\'s almost midnight.')
    await sub(t, 'She didn\'t answer.')

    hideDialog(); await onBeat(t, 4)
    room.m = 58; tick(); setRate(.9); room.creep = .4; setSat(.55)
    await sub(t, 'I kept checking the door. Nothing.')
    hideDialog(); await onBeat(t, 4)
    room.m = 59; tick(); setRate(.74); room.creep = .7; setSat(.35)
    await sub(t, 'Then I heard it.')
    hideDialog(); sfx('bells', .6)
    room.expr.You = 'scared'
    await say(t, 'You', '...Mom, do you hear bells?')
    room.expr.Mom = 'blank'; room.momLook = -.2
    await say(t, 'Mom', 'Bells?')

    hideDialog(); await onBeat(t, 4)
    room.h = 12; room.m = 0; sfx('chime'); room.flicker = true; sfx('glitch')
    for (let i = 0; i < 10; i++) { setRate(rand(.35, 1.1)); tick(.15); await wait(130); guard(t) } // music going crazy
    stopMusic(1.8)
    room.cast = ['You']; room.flicker = false; room.lights = .35; room.fire = false; setSat(.2)
    room.expr.You = 'shocked'
    await say(t, 'You', 'Mom?')
    await say(t, 'You', 'MOM??')
    room.expr.You = 'scared'
    hideDialog(); room.glitch = 1; room.shake = 8; sfx('bells')
    await sub(t, 'No letter. No list. No warning.')
    hideDialog(); room.glitch = 0; room.shake = 0
    await cut(t, 'fairNow'); setSat(.5)
    await sub(t, 'I was somewhere else. An old fair, frozen under the snow.')
    await sub(t, 'The clock said 11:59. And the second hand was moving.')
    await sub(t, 'Then the music started. And they came out dancing.')
    music('dramatic', CFG.fairBpm, CFG.fairOffset, 1, .3)
    await titleCard(t, 'NO WARNING')
    startLevel()
  } catch (e) { if (!(e instanceof Abort)) throw e }
}

// after the key
async function runGrotto() {
  const t = startStory(() => startBoss())
  state = 'ending'; show(null); SND.bells.a.pause()
  music('creepy', CFG.creepyBpm, CFG.creepyOffset, 1, 3)
  fade(true)
  try {
    await wait(700); guard(t)
    room = newRoom(); room.scene = 'grotto'; room.form = 'masked'; room.expr = { Santa: 'calm' }
    setSat(.6); sat = .6; fade(false)
    await sub(t, 'The key opened the gingerbread house.')
    await sub(t, 'Inside, there were letters everywhere. Thousands of them. Never sent.')
    await say(t, 'Santa', '...You came. You\'re not supposed to be here.')
    await say(t, 'You', 'Who are you?')
    await say(t, 'Santa', 'Thirty years ago, I was a kid at this fair. Just like you.')

    await cut(t, 'fairPast'); setSat(.85); room.freeze = false
    await say(t, 'Santa', 'It was Christmas Eve. The jesters were dancing. Everyone was laughing.')
    await say(t, 'Santa', 'At 11:59, I went inside the gingerbread house to see Santa...')
    room.freeze = true; setSat(.15); sfx('glitch', .6); room.flash = .6
    await say(t, 'Santa', '...and the whole fair froze. With me inside it.')
    await say(t, 'Santa', 'Everyone outside forgot it was ever here.')

    room.freeze = false
    await cut(t, 'grotto'); room.warm = 1; room.form = 'young'; room.expr.Santa = 'calm'; setSat(.9)
    await say(t, 'Santa', 'I grew up in here. I couldn\'t leave, so I put on the suit.')
    await say(t, 'Santa', 'I wrote the letters. Chores, lists, anything to keep kids home and safe by midnight.')
    room.expr.Santa = 'pleased'
    await say(t, 'Santa', 'Every year, I was Santa.')
    room.expr.Santa = 'scared'; room.warm = 0; setSat(.5)
    await say(t, 'Santa', 'Then one year, something started whispering to me. From inside.')
    room.inf = .4; room.glitch = .5; sfx('glitch', .5)
    await say(t, 'Santa', 'It wanted the strings. It wanted the jesters.')
    room.inf = 1; room.glitch = 0; room.shake = 4; sfx('roar', .4)
    await say(t, 'Santa', 'It wanted ME.')
    room.shake = 0

    await cut(t, 'grotto'); room.form = 'masked'; room.inf = 0; setSat(.55)
    await say(t, 'Santa', 'I wear this mask so nobody has to see what it did to my face.')
    await say(t, 'Santa', 'This year it got stronger. It took the jesters. It took your letter.')
    await say(t, 'You', 'How do I stop it?')
    await say(t, 'Santa', 'You don\'t. You run. It\'s waking up. It can see you thr...')
    hideDialog(); sfx('glitch')
    for (let i = 0; i <= 20; i++) { room.hands = i / 20; room.glow = i / 20; await wait(50); guard(t) }
    room.shake = 3
    await say(t, 'Santa', '...it\'s here.')
    hideDialog(); room.shake = 8; sfx('roar', .7)
    for (let i = 0; i <= 30; i++) { room.split = i / 30; await wait(50); guard(t) }
    room.glitch = 1; room.shake = 14; await wait(600); guard(t)
    room.form = 'puppeteer'; room.glitch = 0; room.shake = 0; room.hands = 0; room.glow = 0; room.split = 0; setSat(.35)
    await say(t, 'Puppeteer', 'Ahh. An audience. Finally.')
    await say(t, 'Puppeteer', 'Thirty years I lived inside him. Pulling his strings. Pulling theirs.')
    await say(t, 'You', 'Let him go!')
    await say(t, 'Puppeteer', 'Every puppet needs strings. And you, little one, have none.')
    await say(t, 'Puppeteer', 'Let me show you my REAL face.')
    hideDialog(); room.glitch = 1; room.shake = 14; sfx('roar'); stopMusic(1.5)
    room.form = 'krampus'
    for (let i = 0; i < 24; i++) { room.grow = i / 24; await wait(60); guard(t) }
    room.glitch = 0; room.shake = 0
    await titleCard(t, 'THE PUPPETEER')
    startBoss()
  } catch (e) { if (!(e instanceof Abort)) throw e }
}

async function runFinale() {
  const t = startStory(null)
  state = 'ending'; show(null); stopMusic(2); SND.bells.a.pause()
  const g = G
  room = newRoom(); room.scene = 'grotto'; room.form = 'freed'; room.expr = { Santa: 'shocked' }; room.warm = 1
  setSat(.9)
  try {
    sfx('win')
    await sub(t, 'The Puppeteer screamed. Then it turned to dust, and the north wind carried it away.')
    room.expr.Santa = 'happy'
    await say(t, 'Santa', '...You cut the strings.')
    await say(t, 'Santa', 'It\'s gone. I can feel it.')
    await say(t, 'You', 'Can you come home now?')
    room.expr.Santa = 'pleased'
    await say(t, 'Santa', 'No. Somebody has to send the letters.')
    await say(t, 'Santa', 'But tonight, the clock finally gets to hit midnight.')
    hideDialog(); room.clock = 1; sfx('chime')
    await wait(1200); guard(t)
    music('calm', CFG.calmBpm, CFG.calmOffset)
    await cut(t, 'fairPast'); room.clock = 1; setSat(1)
    await sub(t, 'The fair woke up. The jesters were just jesters again. Dancing.')
    await sub(t, 'Thirty years of Christmas, all at once.')
    fade(true); await wait(800); guard(t)
    room = newRoom(); room.scene = 'living'; room.day = true; room.fire = false; room.h = 8; room.m = 0
    room.cast = ['Mom', 'You']; room.expr = { Mom: 'pleased', You: 'shocked' }
    fade(false)
    await say(t, 'Mom', 'Merry Christmas, sweetie! You fell asleep by the tree.')
    room.expr.You = 'happy'
    await say(t, 'You', '...Merry Christmas, Mom.')
    hideDialog(); sfx('door'); room.letter = 0
    await wait(1600); guard(t)
    await sub(t, 'My letter. Finally.')
    room.expr.You = 'pleased'
    await say(t, 'You', '"Sorry this one is late. Thank you. Merry Christmas. S."')
    await sub(t, 'Christmas was back.')
    room.creep = .15
    await sub(t, '...mostly.')
    hideDialog()
    state = 'win'
    $('winStats').innerHTML = `Jesters popped: ${g.kills}<br>Fair loops: ${g.loop}<br>Boss tries: ${g.bossTries + 1}<br>Accuracy: ${g.shots ? Math.round(g.hitsLanded / g.shots * 100) : 0}%`
    show('win')
  } catch (e) { if (!(e instanceof Abort)) throw e }
}

async function runLoop(boss) {
  const t = startStory(null)
  state = 'ending'; show(null)
  room = newRoom()
  try {
    if (boss) {
      await narr(t, 'You bounced back to the door.')
      G.bossTries++
      startBoss()
    } else {
      await narr(t, '11:59.')
      await narr(t, G.loop === 0 ? 'You bounced back. The music starts again.' : 'Again.')
      G.loop++
      startRound()
    }
  } catch (e) { if (!(e instanceof Abort)) throw e }
}

/* ========== GAME ========== */
let G = null
const mouse = { x: W / 2, y: H / 2, down: false }
function newGame() { G = { loop: 0, kills: 0, shots: 0, hitsLanded: 0, bossTries: 0 } }
function startLevel() {
  // console.log('start level')
  stopStory(); newGame(); startRound()
}
function baseRound() {
  Object.assign(G, {
    time: 0, hp: CFG.hearts, ammo: CFG.ammo, reload: 0, cd: 0, elves: [], fx: [], dust: [], balls: [], orbs: [],
    spawnT: 1, shake: 0, hurtT: 0, recoil: 0, msgT: 0, msg: '', key: null,
  })
}
function startRound() {
  stopStory()
  room = room || newRoom()
  baseRound()
  G.phase = 'fair'
  state = 'play'; show('hud'); fade(false)
  setSat(.55); sat = satTarget
  music('dramatic', CFG.fairBpm, CFG.fairOffset, 1, .3)
  if (!muted) { SND.bells.a.loop = true; SND.bells.a.volume = 0; SND.bells.a.play().catch(() => {}) }
  say2(G.loop ? `Loop ${G.loop}. Hold on till midnight.` : (isTouch ? 'Tap to throw, hold for rapid fire.' : 'Survive till midnight. Click to throw, hold for rapid fire.'), 4)
}
function startBoss() {
  stopStory()
  baseRound()
  room = newRoom(); room.scene = 'grotto'
  G.ammo = CFG.bossAmmo
  Object.assign(G, { phase: 'boss', finale: false, bossDead: false, deadT: 0, bossHp: CFG.bossHp, bossHurt: 0, orbT: 2.5, minionT: 7, bossOpen: 0, phase2: false })
  state = 'play'; show('hud'); fade(false)
  setSat(.5); sat = .5
  music('dramatic', CFG.fairBpm, CFG.fairOffset, 1.1)
  say2('Shoot its ornaments to bounce them back!', 4)
}
function say2(text, time = 3) { G.msg = text; G.msgT = time }

// how much easier it gets after bouncing back
const help = () => G.phase === 'boss' ? G.bossTries * CFG.mercy : G.loop * CFG.mercy
function spawnElf(opts = {}) {
  const fromHouse = opts.house ?? Math.random() < .55
  const prog = G.phase === 'fair' ? G.time / CFG.fairTime : .5
  const crawl = opts.crawl ?? Math.random() < .22
  const e = {
    x: fromHouse ? rand(-.05, .05) : (Math.random() < .5 ? -1 : 1) * rand(1.1, 1.6),
    z: fromHouse ? 9 : rand(5.5, 7.5),
    tx: rand(-.4, .4), hp: prog > .65 && Math.random() < .25 ? 3 : prog > .3 && Math.random() < .35 ? 2 : 1, crawl,
    speed: (rand(CFG.elfSpeed[0], CFG.elfSpeed[1]) + prog * .5 + (crawl ? .2 : 0)) * (1 - Math.min(.35, help() * .7)),
    t: 0, off: irand(0, 1) * Math.PI / 4, stun: 0, kb: 0, pop: fromHouse ? 1 : 0, freeze: 0, lunge: 0,
    look: jesterLook(), dead: false, box: null, ...opts,
  }
  G.elves.push(e)
  return e
}
// dust that blows into the house door. north wind
function dustAway(x, y, size) {
  sfx('wind', .5)
  for (let i = 0; i < 46; i++) {
    const sx = x + rand(-size, size), sy = y + rand(-size * 2, 0)
    G.dust.push({ sx, sy, cx: lerp(sx, DOOR.x, .3) + rand(-160, 160), cy: Math.min(sy, DOOR.y) - rand(80, 220), u: -rand(0, .3), sp: rand(.5, .9), s: rand(1.5, 4), col: Math.random() < .5 ? '#e8eef6' : '#b8c0d0' })
  }
}
const KB_TIME = .55
const maxAmmo = () => G && G.phase === 'boss' ? CFG.bossAmmo : CFG.ammo
const reloadTime = () => G && G.phase === 'boss' ? CFG.bossReload : CFG.reloadTime
function shoot() {
  const g = G
  if (g.phase === 'key' && g.key && g.key.ready) { // click the key
    if (Math.hypot(mouse.x - g.key.x, mouse.y - (g.key.y - 20)) < 60) { sfx('key'); mouse.down = false; runGrotto(); return }
  }
  if (g.bossDead) return
  if (g.reload > 0 || g.cd > 0) return
  if (g.ammo <= 0) { startReload(); return }
  g.ammo--; g.cd = CFG.fireRate; g.recoil = 1; g.shots++
  sfx('throw', .6)
  g.balls.push({ x0: 790, y0: 560, x1: mouse.x, y1: mouse.y, t: 0 })
  // ornaments first (boss)
  for (const o of g.orbs) {
    if (o.back || o.t < .12) continue
    const p = orbPos(o)
    if (Math.hypot(mouse.x - p.x, mouse.y - p.y) < p.r + (usingTouch ? 34 : 14)) {
      o.back = true; o.bt = 0; o.bx = p.x; o.by = p.y; o.br = p.r; g.hitsLanded++
      sfx('hit', .9); puff(p.x, p.y, 12, ['#fff', '#ffd23f'])
      return
    }
  }
  let hit = null
  for (const e of g.elves) {
    if (e.dead || !e.box || e.noHit) continue
    const b = e.box, pad = usingTouch ? 28 : 0
    if (mouse.x > b.x0 - pad && mouse.x < b.x1 + pad && mouse.y > b.y0 - pad && mouse.y < b.y1 + pad && (!hit || e.z < hit.z)) hit = e
  }
  if (hit) {
    g.hitsLanded++
    hit.hp--
    // BOUNCE BACK. they fly back across the ice in an arc and land further away
    hit.kb = KB_TIME; hit.kbFrom = hit.z; hit.kbTo = Math.min(9.5, hit.z + (hit.hp <= 0 ? 3 : 2.4)); hit.kbDir = mouse.x < sxOf(hit.x, hit.z) ? 1 : -1
    hit.freeze = 0; hit.lunge = 0
    sfx('hit', .8)
    puff(mouse.x, mouse.y, 10, ['#fff', '#dfe9f5'])
    if (hit.hp <= 0) { hit.dying = true; hit.noHit = true; g.kills++ } // turns to dust when it lands
  } else if (g.phase === 'boss' && g.bossBox) {
    const b = g.bossBox
    if (mouse.x > b.x0 && mouse.x < b.x1 && mouse.y > b.y0 && mouse.y < b.y1) { hurtBoss(1); g.hitsLanded++; puff(mouse.x, mouse.y, 8, ['#fff']) }
    else puff(mouse.x, mouse.y, 6, ['#fff'])
  } else puff(mouse.x, mouse.y, 6, ['#fff'])
  if (g.ammo <= 0) startReload()
}
function startReload() { if (G.reload > 0 || G.ammo === maxAmmo()) return; G.reload = reloadTime(); sfx('reload', .6) }
function puff(x, y, n, cols) { for (let i = 0; i < n; i++) G.fx.push({ x, y, vx: rand(-220, 220), vy: rand(-220, 120), life: rand(.4, .9), col: cols[irand(0, cols.length - 1)] }) }
function hurtPlayer() {
  const g = G
  g.hp--; g.hurtT = 1; g.shake = 18; sfx('hurt'); sfx('laugh', .7)
  if (g.hp <= 0) caught()
}
function hurtBoss(n) {
  const g = G
  g.bossHp -= n; g.bossHurt = .15
  if (!g.phase2 && g.bossHp <= CFG.bossHp / 2) { g.phase2 = true; g.shake = 14; sfx('roar'); say2('It\'s angry now!', 3); setSat(.35) }
  if (g.bossHp <= 0) {
    g.bossHp = 0
    for (const e of g.elves) if (!e.dead) { e.dead = true; dustAway(sxOf(e.x, e.z), groundY(e.z) - 60 / e.z, 20) }
    for (let i = 0; i < 6; i++) dustAway(rand(300, 660), rand(150, 380), 60)
    if (g.bossDead) return
    g.bossDead = true; g.deadT = 0; g.orbs = []; sfx('roar')
  }
}

// ornament the boss throws. t 0..1 towards you
function orbPos(o) {
  if (o.back) { const u = o.bt; return { x: lerp(o.bx, 480, u), y: lerp(o.by, 240, u) - Math.sin(u * Math.PI) * 60, r: lerp(o.br, 12, u) } }
  const u = o.t * o.t
  return { x: lerp(o.x0, o.x1, u) + Math.sin(o.t * o.wob) * 22 * o.t, y: lerp(o.y0, o.y1, u) - Math.sin(o.t * Math.PI) * 80, r: lerp(18, 62, u) } // they wobble so theyre harder to hit
}
function throwOrb() {
  const side = Math.random() < .5 ? -1 : 1
  G.orbs.push({ x0: side > 0 ? 720 : rand(300, 660), y0: side > 0 ? 160 : rand(220, 300), x1: rand(220, 740), y1: rand(400, 500), t: 0, wob: G.phase2 ? rand(5, 8) : rand(3, 5), dur: (G.phase2 ? 1.55 : 1.95) + help() * 2, col: BULB[irand(0, 4)] })
  G.bossOpen = .5; sfx('throw', .4)
}

function update(dt) {
  const g = G
  g.time += dt
  g.cd -= dt
  if (g.reload > 0) { g.reload -= dt; if (g.reload <= 0) { g.reload = 0; g.ammo = maxAmmo() } }
  if (mouse.down) shoot()
  if (state !== 'play') return
  g.recoil = Math.max(0, g.recoil - dt * 6)

  if (g.phase === 'fair') {
    const prog = Math.min(1, g.time / CFG.fairTime)
    g.spawnT -= dt
    if (g.spawnT <= 0 && g.elves.filter(e => !e.dead).length < CFG.maxElves) {
      spawnElf()
      g.spawnT = lerp(CFG.spawnStart, CFG.spawnEnd, prog) * (1 + help() * 1.5) * rand(.8, 1.2)
    }
    if (prog >= .5 && !g.half) { g.half = true; say2('30 seconds left!', 2) }
    if (g.time >= CFG.fairTime) { // MIDNIGHT
      g.phase = 'key'; g.keyT = 0; sfx('chime'); stopMusic(2.5); SND.bells.a.pause()
      for (const e of g.elves) if (!e.dead) { e.dead = true; dustAway(sxOf(e.x, e.z), groundY(e.z) - 80 / e.z, 70 / e.z) }
      say2('Midnight. The jesters fell apart...', 3)
      g.keyElf = null
    }
  } else if (g.phase === 'key') {
    g.keyT += dt
    if (g.keyT > 1.5 && !g.keyElf && !g.key) { g.keyElf = spawnElf({ house: true, crawl: true, x: 0, tx: 0, speed: 1, noHit: true, keyGuy: true }); say2('...except one.', 3) }
  } else if (g.phase === 'boss' && g.bossDead) {
    g.deadT += dt
    // FIXME (fixed?) used to be a setTimeout, pausing during it broke the ending
    if (g.deadT > 2.2 && !g.finale) { g.finale = true; mouse.down = false; runFinale(); return }
  } else if (g.phase === 'boss') {
    g.bossHurt -= dt; g.bossOpen = Math.max(0, g.bossOpen - dt)
    g.orbT -= dt
    if (g.orbT <= 0) { throwOrb(); if (g.phase2 && Math.random() < .4) setTimeout(() => G && G.phase === 'boss' && !G.bossDead && throwOrb(), 350); g.orbT = (g.phase2 ? 1.05 : 1.55) * (1 + help()) }
    g.minionT -= dt
    if (g.minionT <= 0) {
      g.minionT = (g.phase2 ? 7 : 9) * (1 + help())
      for (const d of [-1, 1]) if (g.elves.filter(e => !e.dead).length < 4) spawnElf({ house: false, x: d * rand(.8, 1.3), z: 6, tx: d * .2 })
    }
    for (const o of g.orbs) {
      if (o.back) { o.bt += dt * 2; if (o.bt >= 1) { o.dead = true; hurtBoss(CFG.reflectDmg); g.shake = 8; sfx('pop'); const p = orbPos(o); puff(p.x, p.y, 26, [o.col, '#fff', '#ffd23f']) } }
      else { o.t += dt / o.dur; if (o.t >= 1) { o.dead = true; puff(o.x1, o.y1, 20, [o.col, '#fff']); hurtPlayer() } }
    }
    g.orbs = g.orbs.filter(o => !o.dead)
    if (state !== 'play') return
  }

  // jesters. everything they do is on the beat
  let nearest = 99
  const beats = (mTime() - musicOff) / (60 / musicBpm), onBeat = pulse()
  for (const e of g.elves) {
    if (e.dead) continue
    if (e.freeze <= 0) e.t = beats * Math.PI / 4 + e.off // legs swap every beat, land on it
    e.pop = Math.max(0, e.pop - dt * .8)
    if (e.kb > 0) { // mid bounce
      e.kb -= dt
      const u = 1 - Math.max(0, e.kb) / KB_TIME
      e.z = lerp(e.kbFrom, e.kbTo, 1 - (1 - u) * (1 - u))
      if (e.kb <= 0 && e.dying) { e.dead = true; sfx('pop'); dustAway(sxOf(e.x, e.z), groundY(e.z) - 140 / e.z, 60 / e.z) }
      continue
    }
    if (e.keyGuy && e.z <= 2.8) { // drops the key and crumbles
      e.dead = true
      g.key = { x: sxOf(e.x, e.z), y: groundY(e.z) - 10, t: 0, ready: false }
      dustAway(g.key.x, g.key.y - 40, 50)
      say2('It dropped something. Click the key.', 99)
      continue
    }
    // creepy pause then lunge
    if (e.freeze > 0) { e.freeze -= dt; if (e.freeze <= 0) e.lunge = .4; continue }
    if (!e.keyGuy && e.lunge <= 0 && e.z < 6 && Math.random() < dt * .35) e.freeze = rand(.3, .7)
    let sp = e.speed * (e.lunge > 0 ? 2.8 : .2 + onBeat * 3.2) // lurch forward on each beat
    if (e.lunge > 0) e.lunge -= dt
    e.z -= sp * dt
    e.x += (e.tx - e.x) * dt * .5
    nearest = Math.min(nearest, e.z)
    if (e.z <= 1.15) { e.dead = true; hurtPlayer(); if (state !== 'play') return }
  }
  g.elves = g.elves.filter(e => !e.dead)
  if (g.key) { g.key.t += dt; if (g.key.t > .6) g.key.ready = true }
  if (!muted) SND.bells.a.volume = clamp((6 - nearest) / 5, 0, 1) * .7

  for (const f of g.fx) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 500 * dt; f.life -= dt }
  g.fx = g.fx.filter(f => f.life > 0)
  for (const d of g.dust) d.u += dt * d.sp
  g.dust = g.dust.filter(d => d.u < 1)
  for (const b of g.balls) b.t += dt * 7
  g.balls = g.balls.filter(b => b.t < 1)
  g.shake = Math.max(0, g.shake - dt * 50); g.hurtT = Math.max(0, g.hurtT - dt * 1.5)
  if (g.msgT > 0) g.msgT -= dt
}

let scare = null
function caught() {
  state = 'scare'; stopMusic(.4); SND.bells.a.pause(); sfx('caught')
  scare = { t: 0, look: jesterLook(), line: [0, 1, 2, 3, 4, 5].map(() => jesterLook()), boss: G.phase === 'boss' }
  show(null); setSat(0)
}

// draw
function drawElfFPS(e, t) {
  const s = 11 / e.z
  const x = sxOf(e.x, e.z) + (e.freeze > 0 ? rand(-1.5, 1.5) : 0)
  // dance bounce on the ice. hits make them bounce back up
  const ku = e.kb > 0 ? 1 - e.kb / KB_TIME : 0
  // dance bounce on the beat + the big bounce back arc when hit
  const hop = ((e.crawl || ku ? 0 : Math.abs(Math.sin(e.t * 4)) * 34) + e.pop * 120 + (ku ? Math.sin(ku * Math.PI) * 260 + Math.abs(Math.sin(ku * Math.PI * 3)) * 40 * (1 - ku) : 0)) / e.z
  const feet = groundY(e.z) - hop
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, groundY(e.z), (e.crawl ? 9 : 5) * s, 1.4 * s, 0, 0, 7); ctx.fill()
  ctx.save()
  if (ku) { ctx.translate(x, feet - 20 * s); ctx.rotate(e.kbDir * Math.sin(ku * Math.PI) * .9); ctx.translate(-x, -(feet - 20 * s)) } // tumble
  if (e.dying) ctx.globalAlpha = 1 - ku * .5
  const wide = e.z < 3 || e.lunge > 0 || e.crawl
  const j = drawJester(ctx, x, feet, s, e.look, e.t, e.crawl ? 'crawl' : 'dance', wide)
  strings(ctx, [...j.hands, j.head], 0, .4)
  ctx.restore()
  e.box = e.crawl ? { x0: x - 10 * s, x1: x + 10 * s, y0: feet - 18 * s, y1: feet + 2 * s } : { x0: x - 6.5 * s, x1: x + 6.5 * s, y0: feet - 44 * s, y1: feet }
  e.eye = null
}
function drawHand(g) {
  const r = g.recoil, rl = g.reload > 0 ? Math.sin((1 - g.reload / reloadTime()) * Math.PI) : 0
  const x = 800 + r * 10, y = 560 + r * 30 + rl * 120
  ctx.strokeStyle = '#111'; ctx.lineWidth = 5
  ctx.fillStyle = '#d8333f'; ctx.beginPath(); ctx.roundRect(x - 40, y + 20, 110, 100, 30); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - 46, y + 80, 122, 34, 12); ctx.fill(); ctx.stroke()
  if (g.ammo > 0 && g.reload <= 0 && r < .5) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 10, y + 6, 30, 0, 7); ctx.fill(); ctx.stroke() }
}
function drawGame() {
  const g = G; if (!g || g.hp === undefined) return
  const beat = pulse()
  if (!room) room = newRoom()
  room.t += 1 / 60
  ctx.save()
  if (g.shake > 0) ctx.translate(rand(-g.shake, g.shake), rand(-g.shake, g.shake))
  if (g.phase === 'boss') {
    drawGrotto(1 / 60, beat, false)
    if (g.bossDead) { ctx.globalAlpha = Math.max(0, 1 - g.deadT / 1.6); ctx.save(); ctx.translate(rand(-8, 8), 0) }
    g.bossBox = drawKrampus(ctx, 480, 300 + Math.sin(room.t * 1.5) * 10, .95 - (g.deadT || 0) * .2, room.t, { open: g.bossOpen * 2, hurt: g.bossHurt, phase2: g.phase2 })
    if (g.bossDead) { ctx.restore(); ctx.globalAlpha = 1 }
  } else {
    const frac = g.phase === 'fair' ? Math.min(1, g.time / CFG.fairTime) : 1
    drawFairBg(1 / 60, false, false, beat, frac)
  }
  const sorted = g.elves.filter(e => !e.dead).sort((a, b) => b.z - a.z)
  const near = []
  for (const e of sorted) { if (e.z > 4 || g.phase === 'boss') drawElfFPS(e); else near.push(e) }
  if (g.phase !== 'boss') drawFairFront(beat, false, room.t)
  for (const e of near) drawElfFPS(e)
  // ornaments
  for (const o of g.orbs) {
    const p = orbPos(o)
    ctx.fillStyle = o.col; ctx.strokeStyle = '#111'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(p.x - p.r * .3, p.y - p.r - p.r * .3, p.r * .6, p.r * .35)
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .25, 0, 7); ctx.fill()
    if (!o.back && o.t > .5) { ctx.strokeStyle = `rgba(255,60,60,${(o.t - .5) * 2})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 8, 0, 7); ctx.stroke() }
  }
  // the key
  if (g.key) {
    const k = g.key, bob = Math.sin(k.t * 3) * 6
    ctx.save(); ctx.translate(k.x, k.y - 20 + bob); ctx.rotate(Math.sin(k.t * 2) * .2)
    ctx.globalCompositeOperation = 'lighter'; glowL(ctx, 0, 0, 70, 'rgba(255,220,120,A)', .4 + Math.sin(k.t * 5) * .15); ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(-18, 0, 12, 0, 7); ctx.fill(); ctx.stroke()
    ctx.fillRect(-6, -4, 36, 8); ctx.strokeRect(-6, -4, 36, 8); ctx.fillRect(20, 4, 6, 10); ctx.fillRect(28, 4, 5, 7)
    ctx.fillStyle = '#c8202c'; ctx.beginPath(); ctx.arc(-18, 0, 5, 0, 7); ctx.fill()
    ctx.restore()
  }
  ctx.restore()
  // dust blowing into the house
  for (const d of g.dust) {
    if (d.u < 0) continue
    const u = d.u, tx = g.phase === 'boss' ? 480 : DOOR.x, ty = g.phase === 'boss' ? -40 : DOOR.y
    const x = (1 - u) * (1 - u) * d.sx + 2 * u * (1 - u) * d.cx + u * u * tx
    const y = (1 - u) * (1 - u) * d.sy + 2 * u * (1 - u) * d.cy + u * u * ty
    ctx.globalAlpha = Math.min(1, (1 - u) * 1.6); ctx.fillStyle = d.col
    ctx.fillRect(x, y, d.s * (1 - u * .6), d.s * (1 - u * .6))
  }
  ctx.globalAlpha = 1
  // darkness, light where you aim
  const dg = ctx.createRadialGradient(mouse.x, mouse.y, 60, mouse.x, mouse.y, 230)
  dg.addColorStop(0, 'rgba(2,3,10,0)'); dg.addColorStop(1, `rgba(2,3,10,${g.phase === 'boss' ? .35 : .45})`)
  ctx.fillStyle = dg; ctx.fillRect(0, 0, W, H)
  for (const e of sorted) {
    if (!e.eye) continue
    const s = e.eye.s
    ctx.fillStyle = 'rgba(255,246,192,.4)'
    ctx.fillRect(e.eye.x - 1.5 * s - .2 * s, e.eye.y - .2 * s, .4 * s, .4 * s); ctx.fillRect(e.eye.x + 1.5 * s - .2 * s, e.eye.y - .2 * s, .4 * s, .4 * s)
  }
  for (const b of g.balls) {
    const x = b.x0 + (b.x1 - b.x0) * b.t, y = b.y0 + (b.y1 - b.y0) * b.t - Math.sin(b.t * Math.PI) * 40
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 22 * (1 - b.t * .8), 0, 7); ctx.fill(); ctx.stroke()
  }
  for (const f of g.fx) { ctx.globalAlpha = Math.max(0, f.life); ctx.fillStyle = f.col; ctx.fillRect(f.x, f.y, 5, 5) }
  ctx.globalAlpha = 1
  drawHand(g)
  const nz = Math.min(...g.elves.filter(e => !e.dead).map(e => e.z), 9)
  if (nz < 3 || g.hurtT > 0) {
    const a = Math.max((3 - nz) / 3 * .45, g.hurtT * .6)
    const vg = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 560); vg.addColorStop(0, 'rgba(160,0,0,0)'); vg.addColorStop(1, `rgba(160,0,0,${a})`)
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
  }
  drawHud(g)
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 13, 0, 7); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(mouse.x - 20, mouse.y); ctx.lineTo(mouse.x - 7, mouse.y); ctx.moveTo(mouse.x + 7, mouse.y); ctx.lineTo(mouse.x + 20, mouse.y)
  ctx.moveTo(mouse.x, mouse.y - 20); ctx.lineTo(mouse.x, mouse.y - 7); ctx.moveTo(mouse.x, mouse.y + 7); ctx.lineTo(mouse.x, mouse.y + 20); ctx.stroke()
  if (DEBUG) {
    ctx.fillStyle = '#0f0'; ctx.font = '13px monospace'; ctx.textAlign = 'left'
    ctx.fillText(`elves ${g.elves.length} t ${g.time.toFixed(1)} phase ${g.phase}`, 10, H - 40)
  }
}
function drawHud(g) {
  ctx.lineWidth = 5; ctx.strokeStyle = '#000'
  for (let i = 0; i < CFG.hearts; i++) { // cookies = lives
    const x = 30 + i * 36, y = 60;
    ctx.fillStyle = i < g.hp ? '#c88a4a' : 'rgba(255,255,255,.15)'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); ctx.stroke();
    if (i < g.hp) { ctx.fillStyle = '#4a2a14'; for (const [dx, dy] of [[-5, -4], [4, -2], [-2, 5], [6, 6]]) ctx.fillRect(x + dx, y + dy, 3, 3) }
  }
  ctx.textAlign = 'left'; ctx.font = 'bold 16px monospace'; ctx.fillStyle = '#9fffb0';
  ctx.fillText(`Popped ${g.kills}`, 16, 28);
  // ammo pips bottom left
  for (let i = 0; i < maxAmmo(); i++) { ctx.fillStyle = i < g.ammo ? '#ffd23f' : 'rgba(255,255,255,.18)'; ctx.fillRect(16 + i * 9, H - 64, 6, 18) }
  if (g.reload > 0) { ctx.fillStyle = '#9fffb0'; ctx.font = 'bold 13px monospace'; ctx.fillText('Reloading', 16, H - 72) }
  ctx.lineWidth = 5; ctx.strokeStyle = '#2a0010'; ctx.textAlign = 'center';
  if (g.phase === 'fair') {
    const secs = Math.max(0, Math.ceil(CFG.fairTime - g.time));
    ctx.font = 'bold 40px Trebuchet MS'; ctx.strokeText(`0:${String(secs).padStart(2, '0')}`, W / 2, 44); ctx.fillStyle = '#ff4f8a'; ctx.fillText(`0:${String(secs).padStart(2, '0')}`, W / 2, 44);
    if (g.time < 3) { // start banner
      ctx.globalAlpha = Math.min(1, 3 - g.time); ctx.font = 'bold 54px Trebuchet MS';
      ctx.strokeText('HOLD ON TILL MIDNIGHT', W / 2, 230); ctx.fillStyle = '#ff4f8a'; ctx.fillText('HOLD ON TILL MIDNIGHT', W / 2, 230);
      ctx.font = 'bold 18px Trebuchet MS'; ctx.fillStyle = '#d8fff0'; ctx.fillText('Survive 1:00. Bounce them back.', W / 2, 262); ctx.globalAlpha = 1;
    }
  }
  if (g.phase === 'boss') {
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(W / 2 - 200, 16, 400, 18);
    ctx.fillStyle = g.phase2 ? '#ff2a2a' : '#c8202c'; ctx.fillRect(W / 2 - 200, 16, 400 * g.bossHp / CFG.bossHp, 18);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 200, 16, 400, 18);
    ctx.font = 'bold 15px Trebuchet MS'; ctx.fillStyle = '#fff'; ctx.fillText('THE PUPPETEER', W / 2, 52);
  }
  if (g.msgT > 0 && !(g.phase === 'fair' && g.time < 3)) {
    ctx.globalAlpha = Math.min(1, g.msgT); ctx.font = 'bold 24px Trebuchet MS'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
    ctx.strokeText(g.msg, W / 2, H - 90); ctx.fillStyle = '#fff'; ctx.fillText(g.msg, W / 2, H - 90); ctx.globalAlpha = 1;
  }
}

function drawScare(dt) {
  scare.t += dt
  const t = scare.t
  // quick jumpscare first, then YOU GOT BOUNCED w/ them dancing
  if (t < .5) {
    ctx.fillStyle = Math.random() < .3 ? '#300' : '#000'; ctx.fillRect(0, 0, W, H)
    ctx.save(); ctx.translate(rand(-16, 16), rand(-16, 16))
    if (scare.boss) drawKrampus(ctx, W / 2, H / 2 + 120, 1.8 + t * 2, t * 6, { open: 1, phase2: true })
    else drawJesterHead(ctx, W / 2, H / 2 + 40, 34 + t * 40, scare.look, true, 7, Math.sin(t * 30) * .1, t)
    ctx.restore()
  } else {
    if (!scare.colour) { scare.colour = true; setSat(1); sat = 1 }
    const g = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 560)
    g.addColorStop(0, '#5a1430'); g.addColorStop(1, '#14040c'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 470, W, 130)
    if (scare.boss) drawKrampus(ctx, W / 2, 360, .7, t, { open: Math.abs(Math.sin(t * 4)), phase2: true })
    else {
      for (let i = 0; i < 6; i++) { // conga line
        const x = 110 + i * 150 + (i >= 3 ? 40 : -40), hop = Math.abs(Math.sin(t * 5 + i)) * 14
        drawJester(ctx, x, 540 - hop, 2.2, scare.line[i], t + i * .4)
      }
      drawJester(ctx, W / 2, 575 - Math.abs(Math.sin(t * 5)) * 20, 5.4, scare.look, t, 'dance', true)
    }
    ctx.textAlign = 'center'; ctx.font = 'bold 64px Trebuchet MS'
    ctx.lineWidth = 8; ctx.strokeStyle = '#2a0010'; ctx.strokeText('YOU GOT BOUNCED', W / 2, 96)
    ctx.fillStyle = '#ff4f8a'; ctx.fillText('YOU GOT BOUNCED', W / 2, 96)
    ctx.font = 'bold 18px Trebuchet MS'; ctx.fillStyle = '#fff'
    ctx.fillText(scare.boss ? 'The Puppeteer got you' : 'a jester got you', W / 2, 128)
  }
  if (t > 3) { state = 'ending'; runLoop(scare.boss) }
}

function drawTitleBg(dt) {
  if (!room) room = newRoom()
  room.t += dt
  drawTown(dt, pulse())
  ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.fillRect(0, 0, W, H)
}

// main loop
let last = performance.now()
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now
  sat += (satTarget - sat) * Math.min(1, dt * 1.5)
  cv.style.filter = sat > .99 ? 'none' : `saturate(${sat.toFixed(2)})`
  if (state === 'title') drawTitleBg(dt)
  else if (state === 'play') { update(dt); if (state === 'play') drawGame() }
  else if (state === 'intro' || state === 'ending') drawRoom(dt)
  else if (state === 'scare') drawScare(dt)
  else if (state === 'paused') drawGame()
  else if (state === 'win') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H) }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

/* ========== INPUT ========== */
function pause() {
  if (state !== 'play') return
  state = 'paused'; show('pause'); mouse.down = false
  musicPause()
  SND.bells.a.pause()
}
function resume() {
  state = 'play'; show('hud')
  if (!muted) { musicResume(); SND.bells.a.play().catch(() => {}) }
}
function restartPart() { if (G && G.phase === 'boss') startBoss(); else startLevel() }
function toTitle() {
  stopStory(); stopMusic(); SND.bells.a.pause()
  fade(false); setSat(1); state = 'title'; show('title'); music('calm', CFG.calmBpm, CFG.calmOffset)
}

addEventListener('keydown', e => {
  if (e.code === 'KeyM') toggleMute()
  if (state === 'intro' || state === 'ending') {
    if (e.code === 'Space' || e.code === 'Enter') advance()
    if ((e.code === 'Escape' || e.code === 'KeyP') && skipTo) skipTo()
  } else if (state === 'play') {
    if (e.code === 'Escape' || e.code === 'KeyP') pause()
    if (e.code === 'KeyR') startReload()
  } else if (state === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) resume()
  if (e.code === 'Space') e.preventDefault()
})
addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
// pointer events = mouse + touch in one go
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window
if (isTouch) document.body.classList.add('touch')
let usingTouch = false
function aimAt(e) {
  const r = cv.getBoundingClientRect()
  mouse.x = (e.clientX - r.left) * W / r.width; mouse.y = (e.clientY - r.top) * H / r.height
}
cv.addEventListener('pointermove', e => { aimAt(e) })
cv.addEventListener('pointerdown', e => {
  usingTouch = e.pointerType === 'touch'
  aimAt(e); mouse.down = true
  if (state === 'play') shoot()
})
addEventListener('pointerup', () => mouse.down = false)
addEventListener('pointercancel', () => mouse.down = false)
document.addEventListener('contextmenu', e => e.preventDefault())
document.addEventListener('gesturestart', e => e.preventDefault()) // stops pinch zoom on iphone
$('rotate').addEventListener('click', () => document.body.classList.add('anyway'))
$('wrap').addEventListener('click', () => { if (state === 'intro' || state === 'ending') advance() })

const on = (id, f) => $(id).addEventListener('click', e => { e.stopPropagation(); f() })
on('playBtn', runIntro)
on('howBtn', () => { howBack = 'title'; show('howto') })
on('howBtn2', () => { howBack = 'pause'; show('howto') })
on('howBack', () => show(howBack))
on('resumeBtn', resume)
on('restartBtn', restartPart)
on('quitBtn', toTitle)
on('againBtn', runIntro)
on('winTitleBtn', toTitle)
on('skipBtn', () => skipTo && skipTo())
on('muteBtn', toggleMute)
on('pauseBtn', pause)
on('reloadBtn', () => state === 'play' && startReload())
// phones: go fullscreen + landscape when you hit play (android does it, iphone just ignores it)
function goBig() {
  if (!isTouch) return
  const el = document.documentElement
  const fs = el.requestFullscreen || el.webkitRequestFullscreen
  if (fs && !document.fullscreenElement) {
    Promise.resolve(fs.call(el)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {})
  }
}
$('playBtn').addEventListener('click', goBig)
// chrome wont play audio til you click
addEventListener('pointerdown', () => { if (state === 'title' && !want) music('calm', CFG.calmBpm, CFG.calmOffset) }, { once: true })

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H)
  $('wrap').style.transform = `translate(-50%,-50%) scale(${s})`
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 200)); fit()