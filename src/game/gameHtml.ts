/**
 * Self-contained, 100% offline HTML5 Canvas + custom 120 Hz 2D physics engine +
 * procedural Web Audio synthesizer for "Yoxuş" (Phase 3B).
 *
 * ZERO external CDN links, fonts, images, MP3s, or network calls.
 * Features:
 * - Phase 3A audit fixes: strictly above-ground coins (>= 26px above road), screen-clamped
 *   floating popups (x in [90, viewW - 90]), Bulvar Yatmış polis + jump ramps, Niva +20% torque
 * - 4 Vehicles: Klassik 07, Dağ Nivası 4x4, Bənövşəyi Taksi, Kuryer Mopedi
 * - 4 Baku Maps: Dağüstü Park, Bakı Bulvarı (Xəzri), İçərişəhər (cobblestones), Qobustan (mud)
 * - Custom Azerbaijani license plate detail on vehicles
 * - 100% offline procedural Web Audio API sound engine (engine hum, coin combo chimes,
 *   fuel refill, Armudu turbo/stunt chords, Xəzri wind swoosh, crash thud)
 */

import { SPRITES_DATA } from './spritesData';

const SERIALIZED_SPRITES = JSON.stringify(SPRITES_DATA);

export const GAME_HTML = `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover"
  />
  <title>Yoxuş — Bakı</title>
  <style>
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    html, body {
      width: 100vw;
      height: 100vh;
      width: 100dvw;
      height: 100dvh;
      overflow: hidden;
      background-color: #10192e;
      touch-action: none;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    }
    #stage {
      display: block;
      width: 100%;
      height: 100%;
      content-visibility: auto;
      contain-intrinsic-size: auto 800px auto 450px;
    }
  </style>
</head>
<body>
  <canvas id="stage"></canvas>
  <script>
    (function () {
      'use strict';

      // =========================================================================
      // 0. STUDIO 2D SPRITE PRELOADER (100% OFFLINE BASE64 DATA URIS)
      // =========================================================================
      var SPRITES_DATA = ${SERIALIZED_SPRITES};
      var spriteImages = {};

      if (typeof Image === 'function') {
        for (var spKey in SPRITES_DATA) {
          if (Object.prototype.hasOwnProperty.call(SPRITES_DATA, spKey)) {
            var spImg = new Image();
            spImg.decoding = 'async';
            spImg.src = SPRITES_DATA[spKey];
            spriteImages[spKey] = spImg;
          }
        }
      }

      function getSprite(key) {
        var img = spriteImages[key];
        return img && img.complete && img.naturalWidth > 0 ? img : null;
      }

      // Pixel-verified chassis, wheel arch, driver window, and lighting coordinates
      var VEHICLE_SPRITE_LAYOUTS = {
        vaz07: {
          chassisKey: 'car_07_chassis',
          wheelKey: 'car_07_wheel',
          uRear: 0.268,
          uFront: 0.818,
          vWheel: 0.755,
          drvU: 0.562,
          drvV: 0.455,
          drvSizeFrac: 0.212,
          wheelScale: 2.26,
          headlightU: 0.945,
          headlightV: 0.605,
          taillightU: 0.055,
          taillightV: 0.595,
          plateU: 0.52,
          plateV: 0.72,
          hasArches: true
        },
        niva4x4: {
          chassisKey: 'car_niva_chassis',
          wheelKey: 'car_niva_wheel',
          uRear: 0.262,
          uFront: 0.824,
          vWheel: 0.905,
          drvU: 0.525,
          drvV: 0.530,
          drvSizeFrac: 0.232,
          wheelScale: 2.26,
          headlightU: 0.955,
          headlightV: 0.775,
          taillightU: 0.095,
          taillightV: 0.765,
          plateU: 0.51,
          plateV: 0.82,
          hasArches: true
        },
        baku_taxi: {
          chassisKey: 'car_taxi_chassis',
          wheelKey: 'car_taxi_wheel',
          uRear: 0.222,
          uFront: 0.818,
          vWheel: 0.810,
          drvU: 0.570,
          drvV: 0.460,
          drvSizeFrac: 0.208,
          wheelScale: 2.28,
          headlightU: 0.948,
          headlightV: 0.625,
          taillightU: 0.052,
          taillightV: 0.620,
          plateU: 0.51,
          plateV: 0.76,
          hasArches: true
        },
        courier_moped: {
          chassisKey: 'car_moped_chassis',
          wheelKey: 'car_moped_wheel',
          uRear: 0.272,
          uFront: 0.810,
          vWheel: 0.795,
          drvU: 0.505,
          drvV: 0.295,
          drvSizeFrac: 0.375,
          wheelScale: 2.26,
          headlightU: 0.695,
          headlightV: 0.245,
          taillightU: 0.160,
          taillightV: 0.560,
          plateU: 0.215,
          plateV: 0.34,
          hasArches: false
        }
      };

      // =========================================================================
      // 1. CANVAS & VIEWPORT SETUP
      // =========================================================================
      var canvas = document.getElementById('stage');
      var ctx = canvas.getContext('2d', { alpha: false });

      var viewW = 800;
      var viewH = 450;
      var dpr = 1;

      function resizeCanvas() {
        dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        viewW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
        viewH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 450);
        canvas.width = Math.round(viewW * dpr);
        canvas.height = Math.round(viewH * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      window.addEventListener('resize', resizeCanvas, { passive: true });
      resizeCanvas();

      // =========================================================================
      // 2. REACT NATIVE <-> WEBVIEW BRIDGE
      // =========================================================================
      function sendToRN(messageObj) {
        var serialized = JSON.stringify(messageObj);
        if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
          window.ReactNativeWebView.postMessage(serialized);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(serialized, '*');
        }
      }

      var controls = {
        throttle: 0,
        brake: 0
      };

      var externalPaused = false;

      // =========================================================================
      // 3. ACTIVE RUN CONFIGURATION (4 VEHICLES, 4 MAPS, PLATE, AUDIO)
      // =========================================================================
      var activeConfig = {
        vehicleId: 'vaz07',
        mapId: 'dagustu_park',
        licensePlate: '10-YX-007',
        soundMuted: false,
        hasXezriWind: false,
        hasMudPatches: false,
        upgrades: {
          engine: 1,
          suspension: 1,
          tires: 1,
          fuel: 1
        },
        stats: {
          mass: 1180,
          inertia: 1380,
          wheelRadius: 0.38,
          rearMountX: -1.14,
          frontMountX: 1.20,
          mountY: 0.06,
          strutMin: 0.19,
          strutRest: 0.27,
          strutMax: 0.35,
          springK: 86000,
          damperBump: 7600,
          damperRebound: 12800,
          maxForwardSpeed: 16.8,
          maxReverseSpeed: 8.5,
          enginePeakForce: 22600,
          brakePeakForce: 17200,
          reversePeakForce: 11000,
          rearDriveShare: 0.86,
          frontDriveShare: 0.14,
          drivePitchArm: 0.68,
          rwdAxleReaction: 6100,
          brakePitchArm: 0.28,
          airPitchTorque: 14200,
          maxOmega: 6.3,
          gripBase: 2200,
          gripNormalFactor: 1.52,
          fuelIdleDrain: 2.75,
          fuelThrottleDrain: 5.20
        }
      };

      // =========================================================================
      // 4. 100% OFFLINE PROCEDURAL WEB AUDIO SYNTHESIZER (ZERO EXTERNAL MP3s)
      // =========================================================================
      var AudioCtxCtor = window.AudioContext || window.webkitAudioContext || null;

      var soundEngine = (function () {
        var ac = null;
        var masterGain = null;
        var engineOsc1 = null;
        var engineOsc2 = null;
        var engineFilter = null;
        var engineGain = null;
        var windFilter = null;
        var windGain = null;
        var noiseBuffer = null;
        var initialized = false;
        var muted = false;
        var coinStreak = 0;
        var lastCoinTimeMs = 0;

        function createWhiteNoiseBuffer(audioCtx) {
          var len = Math.floor(audioCtx.sampleRate * 1.5);
          var buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
          var data = buf.getChannelData(0);
          for (var i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          return buf;
        }

        function initIfNeeded() {
          if (initialized || !AudioCtxCtor) return;
          try {
            ac = new AudioCtxCtor();
            masterGain = ac.createGain();
            masterGain.gain.value = muted ? 0 : 0.24;
            masterGain.connect(ac.destination);

            noiseBuffer = createWhiteNoiseBuffer(ac);

            // Continuous vehicle engine synthesizer (dual oscillator + warm lowpass)
            engineOsc1 = ac.createOscillator();
            engineOsc2 = ac.createOscillator();
            engineFilter = ac.createBiquadFilter();
            engineGain = ac.createGain();

            engineOsc1.type = 'sawtooth';
            engineOsc2.type = 'triangle';
            engineOsc1.frequency.value = 60;
            engineOsc2.frequency.value = 30;

            engineFilter.type = 'lowpass';
            engineFilter.frequency.value = 280;
            engineFilter.Q.value = 1.6;

            engineGain.gain.value = 0.0001;

            engineOsc1.connect(engineFilter);
            engineOsc2.connect(engineFilter);
            engineFilter.connect(engineGain);
            engineGain.connect(masterGain);

            engineOsc1.start();
            engineOsc2.start();

            // Continuous filtered white-noise Xəzri wind loop
            var windSrc = ac.createBufferSource();
            windSrc.buffer = noiseBuffer;
            windSrc.loop = true;

            windFilter = ac.createBiquadFilter();
            windFilter.type = 'bandpass';
            windFilter.frequency.value = 420;
            windFilter.Q.value = 1.2;

            windGain = ac.createGain();
            windGain.gain.value = 0.0001;

            windSrc.connect(windFilter);
            windFilter.connect(windGain);
            windGain.connect(masterGain);
            windSrc.start();

            initialized = true;
          } catch (_err) {
            initialized = false;
          }
        }

        function unlock() {
          if (!AudioCtxCtor) return;
          if (!initialized) initIfNeeded();
          if (ac && ac.state === 'suspended') {
            try { ac.resume(); } catch (_err) {}
          }
        }

        function setMuted(isMuted) {
          muted = !!isMuted;
          if (initialized && ac && masterGain) {
            var now = ac.currentTime;
            masterGain.gain.cancelScheduledValues(now);
            masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.24, now, 0.04);
          }
        }

        function getEngineVoiceProfile(vehId) {
          if (vehId === 'niva4x4') {
            return { base: 46, span: 88, type1: 'sawtooth', filtMin: 210, filtMax: 680 };
          }
          if (vehId === 'baku_taxi') {
            return { base: 42, span: 72, type1: 'triangle', filtMin: 190, filtMax: 520 };
          }
          if (vehId === 'courier_moped') {
            return { base: 98, span: 158, type1: 'sawtooth', filtMin: 360, filtMax: 1220 };
          }
          return { base: 58, span: 108, type1: 'sawtooth', filtMin: 250, filtMax: 840 };
        }

        function updateContinuous(speedRatio, throttleOn, turboOn, isDead, paused, windMag, vehId) {
          if (!initialized || !ac || ac.state !== 'running') return;
          var now = ac.currentTime;

          if (paused || muted) {
            engineGain.gain.setTargetAtTime(0.0001, now, 0.05);
            windGain.gain.setTargetAtTime(0.0001, now, 0.05);
            return;
          }

          var prof = getEngineVoiceProfile(vehId);
          if (engineOsc1.type !== prof.type1) {
            engineOsc1.type = prof.type1;
          }

          var rpmNorm = clamp(speedRatio * 0.78 + (throttleOn ? 0.22 : 0) + (turboOn ? 0.28 : 0), 0, 1.35);
          var targetFreq = prof.base + prof.span * rpmNorm;
          var targetFilter = prof.filtMin + (prof.filtMax - prof.filtMin) * clamp(rpmNorm, 0, 1.2);
          var targetGain = isDead ? 0.0001 : (0.055 + (throttleOn ? 0.065 : 0) + (turboOn ? 0.045 : 0));

          engineOsc1.frequency.setTargetAtTime(targetFreq, now, 0.045);
          engineOsc2.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.045);
          engineFilter.frequency.setTargetAtTime(targetFilter, now, 0.05);
          engineGain.gain.setTargetAtTime(targetGain, now, 0.05);

          // Xəzri wind swoosh
          var wTarget = windMag > 0.05 ? clamp(windMag * 0.16, 0, 0.18) : 0.0001;
          windGain.gain.setTargetAtTime(wTarget, now, 0.12);
          windFilter.frequency.setTargetAtTime(340 + windMag * 560, now, 0.12);
        }

        function playTone(freqStart, freqEnd, duration, type, vol, delaySec) {
          if (!initialized || !ac || muted || ac.state !== 'running') return;
          var t0 = ac.currentTime + (delaySec || 0);
          var osc = ac.createOscillator();
          var g = ac.createGain();
          osc.type = type || 'sine';
          osc.frequency.setValueAtTime(freqStart, t0);
          if (freqEnd && freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
          }
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
          osc.connect(g);
          g.connect(masterGain);
          osc.start(t0);
          osc.stop(t0 + duration + 0.02);
        }

        function playCoin() {
          if (!initialized || !ac || muted) return;
          var nowMs = performance.now();
          if (nowMs - lastCoinTimeMs < 650) {
            coinStreak = Math.min(10, coinStreak + 1);
          } else {
            coinStreak = 0;
          }
          lastCoinTimeMs = nowMs;
          var semitoneMul = Math.pow(2, coinStreak / 12);
          var base = 880 * semitoneMul;
          playTone(base, base * 1.01, 0.09, 'triangle', 0.22, 0);
          playTone(base * 1.5, base * 1.52, 0.13, 'sine', 0.14, 0.035);
        }

        function playFuel() {
          if (!initialized || !ac || muted) return;
          // Crisp glug + rising bright triad refill chime
          playTone(210, 320, 0.08, 'sine', 0.24, 0);
          playTone(260, 410, 0.09, 'sine', 0.24, 0.07);
          playTone(523.25, 523.25, 0.14, 'triangle', 0.20, 0.14);
          playTone(659.25, 659.25, 0.16, 'triangle', 0.20, 0.21);
          playTone(783.99, 783.99, 0.22, 'triangle', 0.22, 0.28);
        }

        function playTurboOrStunt(isTurbo) {
          if (!initialized || !ac || muted) return;
          var notes = isTurbo ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25, 880];
          for (var i = 0; i < notes.length; i++) {
            playTone(notes[i], notes[i] * 1.02, 0.26, 'triangle', 0.17, i * 0.045);
          }
          // Energetic filtered whoosh burst
          if (noiseBuffer && ac.state === 'running') {
            var src = ac.createBufferSource();
            src.buffer = noiseBuffer;
            var filt = ac.createBiquadFilter();
            filt.type = 'bandpass';
            var t0 = ac.currentTime;
            filt.frequency.setValueAtTime(300, t0);
            filt.frequency.exponentialRampToValueAtTime(isTurbo ? 1800 : 1200, t0 + 0.35);
            var g = ac.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(0.18, t0 + 0.06);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
            src.connect(filt);
            filt.connect(g);
            g.connect(masterGain);
            src.start(t0);
            src.stop(t0 + 0.42);
          }
        }

        function playCrash() {
          if (!initialized || !ac || muted) return;
          // Deep impact thud + short metallic noise crunch
          playTone(138, 36, 0.28, 'sine', 0.42, 0);
          playTone(92, 28, 0.22, 'triangle', 0.26, 0.01);
          if (noiseBuffer && ac.state === 'running') {
            var src = ac.createBufferSource();
            src.buffer = noiseBuffer;
            var filt = ac.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.value = 460;
            var t0 = ac.currentTime;
            var g = ac.createGain();
            g.gain.setValueAtTime(0.26, t0);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
            src.connect(filt);
            filt.connect(g);
            g.connect(masterGain);
            src.start(t0);
            src.stop(t0 + 0.25);
          }
        }

        return {
          unlock: unlock,
          setMuted: setMuted,
          updateContinuous: updateContinuous,
          playCoin: playCoin,
          playFuel: playFuel,
          playTurbo: function () { playTurboOrStunt(true); },
          playStunt: function () { playTurboOrStunt(false); },
          playCrash: playCrash
        };
      })();

      window.addEventListener('touchstart', soundEngine.unlock, { passive: true });
      window.addEventListener('pointerdown', soundEngine.unlock, { passive: true });
      window.addEventListener('keydown', soundEngine.unlock, { passive: true });

      // =========================================================================
      // 5. MATH HELPERS & 4-MAP PROCEDURAL TERRAIN GENERATORS (y = f(x))
      // =========================================================================
      function clamp(v, min, max) {
        return v < min ? min : (v > max ? max : v);
      }

      function smoothstep(edge0, edge1, x) {
        var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
      }

      function hash01(seed) {
        var s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
        return s - Math.floor(s);
      }

      // ---- MAP 1: Dağüstü Park ----
      function terrainHeightDagustu(x) {
        var backstop = 0;
        if (x < -7.0) {
          var bx = -7.0 - x;
          backstop = Math.min(22.0, 0.16 * bx * bx);
        }
        var startBlend = smoothstep(7.0, 25.0, x);
        if (startBlend <= 0.0001) return backstop;

        var prog = Math.max(0, (x - 130.0) / 760.0);
        var diff = Math.min(1.0, prog) + Math.max(0, prog - 1.0) * 0.30;

        var amp1 = 1.30 + diff * 5.10;
        var wave1 = Math.sin(x * 0.062 - 0.35) * 0.65 + Math.cos(x * 0.038 + 0.85) * 0.35;

        var amp2 = 0.90 + diff * 3.10;
        var packet2 = 0.64 + 0.36 * Math.sin(x * 0.028 - 0.4);
        var wave2 = Math.sin(x * 0.238 - 0.8) * packet2;

        var ridgeBlend = smoothstep(85.0, 240.0, x);
        var amp3 = ridgeBlend * (0.24 + diff * 0.96);
        var wave3 = Math.cos(x * 0.435 + 1.15) * (0.55 + 0.45 * Math.sin(x * 0.079 + 0.3));

        var roughGate = Math.max(0, Math.sin(x * 0.051 + 1.9));
        var amp4 = smoothstep(50.0, 180.0, x) * roughGate * (0.05 + diff * 0.18);
        var wave4 = Math.sin(x * 1.01 + 0.4);

        var macroClimb = smoothstep(25.0, 125.0, x) * Math.max(0, x - 25.0) * (0.016 + 0.014 * Math.min(1.3, diff));
        return backstop + startBlend * (amp1 * wave1 + amp2 * wave2 + amp3 * wave3 + amp4 * wave4 + macroClimb);
      }

      // ---- MAP 2: Bakı Bulvarı (Xəzri) with Yatmış Polis + Seaside Jump Ramps ----
      // Periodic segments every 210m (actual feature center varies within 180-240m intervals)
      var BULVAR_PERIOD = 210.0;
      var bulvarFeatureScratch = { type: 0, bumpY: 0, startX: 0, endX: 0 };

      /**
       * Evaluates Bulvar special road features at x:
       * - type 1: Yellow-black "Yatmış polis" speed bump (~2.4m wide, 0.24m high)
       * - type 2: Gentle seaside jump ramp (~6.6m wide, 0.95m launch crest for mid-air Xəzri play!)
       */
      function evalBulvarFeature(x, out) {
        out.type = 0;
        out.bumpY = 0;
        if (x < 48) return out;

        var seg = Math.floor(x / BULVAR_PERIOD);
        var segStart = seg * BULVAR_PERIOD;

        // Feature A inside segment: Yatmış polis speed bump around +68..+94m
        var bumpCenter = segStart + 72 + hash01(seg * 13.7 + 1.1) * 20;
        var bumpHalf = 1.25;
        if (x >= bumpCenter - bumpHalf && x <= bumpCenter + bumpHalf) {
          var bt = (x - (bumpCenter - bumpHalf)) / (bumpHalf * 2);
          var s = Math.sin(bt * Math.PI);
          out.type = 1;
          out.bumpY = 0.24 * s * s;
          out.startX = bumpCenter - bumpHalf;
          out.endX = bumpCenter + bumpHalf;
          return out;
        }

        // Feature B inside segment: Seaside jump ramp around +165..+195m (every ~180-240m!)
        var rampCenter = segStart + 168 + hash01(seg * 23.1 + 4.3) * 24;
        var rampStart = rampCenter - 4.4;
        var rampEnd = rampCenter + 2.4;
        if (x >= rampStart && x <= rampEnd) {
          var rt = (x - rampStart) / (rampEnd - rampStart);
          // Smooth asymmetric launch ramp: rises cleanly up to rt=0.72, drops smoothly behind lip
          var hRamp = 0;
          if (rt <= 0.72) {
            var u = rt / 0.72;
            hRamp = 0.96 * u * u * (3 - 2 * u);
          } else {
            var d = (rt - 0.72) / 0.28;
            hRamp = 0.96 * (1 - d * d * (3 - 2 * d));
          }
          out.type = 2;
          out.bumpY = hRamp;
          out.startX = rampStart;
          out.endX = rampEnd;
          return out;
        }

        return out;
      }

      function terrainHeightBulvar(x) {
        var backstop = 0;
        if (x < -7.0) {
          var bx = -7.0 - x;
          backstop = Math.min(22.0, 0.16 * bx * bx);
        }
        var startBlend = smoothstep(7.0, 26.0, x);
        if (startBlend <= 0.0001) return backstop;

        var prog = Math.max(0, (x - 140.0) / 860.0);
        var diff = Math.min(1.0, prog) + Math.max(0, prog - 1.0) * 0.22;

        var amp1 = 1.00 + diff * 3.25;
        var wave1 = Math.sin(x * 0.052 + 0.25) * 0.62 + Math.cos(x * 0.031 - 0.65) * 0.38;

        var amp2 = 0.80 + diff * 2.20;
        var packet2 = 0.60 + 0.40 * Math.sin(x * 0.024 + 0.6);
        var wave2 = Math.sin(x * 0.196 - 0.5) * packet2;

        var ridgeBlend = smoothstep(100.0, 280.0, x);
        var amp3 = ridgeBlend * (0.14 + diff * 0.55);
        var wave3 = Math.cos(x * 0.375 + 0.7) * (0.55 + 0.45 * Math.sin(x * 0.068));

        var coastalRise = smoothstep(30.0, 140.0, x) * Math.max(0, x - 30.0) * 0.006;

        evalBulvarFeature(x, bulvarFeatureScratch);
        return backstop + startBlend * (amp1 * wave1 + amp2 * wave2 + amp3 * wave3 + coastalRise) + bulvarFeatureScratch.bumpY;
      }

      // ---- MAP 3: İçərişəhər (Old City Cobblestone Micro-Bumps -> Rewards Asqı!) ----
      function terrainHeightIceriseher(x) {
        var backstop = 0;
        if (x < -7.0) {
          var bx = -7.0 - x;
          backstop = Math.min(22.0, 0.16 * bx * bx);
        }
        var startBlend = smoothstep(7.0, 24.0, x);
        if (startBlend <= 0.0001) return backstop;

        var prog = Math.max(0, (x - 115.0) / 720.0);
        var diff = Math.min(1.0, prog) + Math.max(0, prog - 1.0) * 0.26;

        // Steep historic narrow alley climbs & terraces
        var amp1 = 1.25 + diff * 4.45;
        var wave1 = Math.sin(x * 0.068 + 0.4) * 0.6 + Math.cos(x * 0.041 - 0.5) * 0.4;

        var amp2 = 0.88 + diff * 2.75;
        var wave2 = Math.sin(x * 0.252 + 0.3) * (0.62 + 0.38 * Math.sin(x * 0.033));

        // Signature cobblestone micro-bumps (wavelength ~1.9m - 3.6m) that test suspension!
        var cobbleAmp = 0.065 + diff * 0.075;
        var cobbles = cobbleAmp * (0.65 * Math.sin(x * 2.65) + 0.35 * Math.cos(x * 1.75 + 0.8));

        var oldCityClimb = smoothstep(20.0, 110.0, x) * Math.max(0, x - 20.0) * (0.015 + 0.012 * Math.min(1.2, diff));
        return backstop + startBlend * (amp1 * wave1 + amp2 * wave2 + cobbles + oldCityClimb);
      }

      // ---- MAP 4: Qobustan (Steep Rocky Canyon Hills + Palçıq Mud Patches) ----
      function terrainHeightQobustan(x) {
        var backstop = 0;
        if (x < -7.0) {
          var bx = -7.0 - x;
          backstop = Math.min(22.0, 0.16 * bx * bx);
        }
        var startBlend = smoothstep(7.0, 24.0, x);
        if (startBlend <= 0.0001) return backstop;

        var prog = Math.max(0, (x - 100.0) / 680.0);
        var diff = Math.min(1.0, prog) + Math.max(0, prog - 1.0) * 0.32;

        // Dramatic steep desert canyon ridges & rocky steps
        var amp1 = 1.55 + diff * 5.65;
        var wave1 = Math.sin(x * 0.066 - 0.6) * 0.65 + Math.cos(x * 0.043 + 0.9) * 0.35;

        var amp2 = 1.08 + diff * 3.45;
        var wave2 = Math.sin(x * 0.244 - 0.2) * (0.66 + 0.34 * Math.sin(x * 0.031 + 0.7));

        var ridgeBlend = smoothstep(65.0, 210.0, x);
        var amp3 = ridgeBlend * (0.34 + diff * 1.15);
        var wave3 = Math.cos(x * 0.455 + 0.6) * (0.58 + 0.42 * Math.sin(x * 0.084));

        var rockClimb = smoothstep(20.0, 100.0, x) * Math.max(0, x - 20.0) * (0.020 + 0.016 * Math.min(1.3, diff));
        return backstop + startBlend * (amp1 * wave1 + amp2 * wave2 + amp3 * wave3 + rockClimb);
      }

      /**
       * Qobustan Palçıq (Mud) Patch detector: deterministic 13-17m mud zones every ~112m.
       */
      function isMudPatchAt(x) {
        if (!activeConfig.hasMudPatches || x < 58) return false;
        var period = 112.0;
        var seg = Math.floor(x / period);
        var segStart = seg * period;
        var mudStart = segStart + 58 + hash01(seg * 17.3 + 2.7) * 26;
        var mudLen = 13.5 + hash01(seg * 31.1) * 4.5;
        return x >= mudStart && x <= mudStart + mudLen;
      }

      function terrainHeight(x) {
        var m = activeConfig.mapId;
        if (m === 'baku_bulvar') return terrainHeightBulvar(x);
        if (m === 'iceriseher') return terrainHeightIceriseher(x);
        if (m === 'qobustan') return terrainHeightQobustan(x);
        return terrainHeightDagustu(x);
      }

      function terrainSafePeak(x, halfSpan) {
        var h0 = terrainHeight(x);
        var hL = terrainHeight(x - halfSpan);
        var hR = terrainHeight(x + halfSpan);
        var hML = terrainHeight(x - halfSpan * 0.5);
        var hMR = terrainHeight(x + halfSpan * 0.5);
        return Math.max(h0, hL, hR, hML, hMR);
      }

      function terrainSlope(x) {
        var eps = 0.025;
        return (terrainHeight(x + eps) - terrainHeight(x - eps)) / (2 * eps);
      }

      function terrainNormal(x, out) {
        var slope = terrainSlope(x);
        var inv = 1.0 / Math.hypot(1.0, slope);
        out.nx = -slope * inv;
        out.ny = inv;
        out.tx = inv;
        out.ty = slope * inv;
        out.slope = slope;
        return out;
      }

      var scratchNormal = { nx: 0, ny: 1, tx: 1, ty: 0, slope: 0 };
      var WHEEL_SAMPLE_FRACS = [-0.84, -0.58, -0.32, 0.0, 0.32, 0.58, 0.84];

      function solveWheelFloor(wx, radius, out) {
        var bestFloorY = -1e9;
        var bestOffset = 0;

        for (var i = 0; i < WHEEL_SAMPLE_FRACS.length; i++) {
          var off = WHEEL_SAMPLE_FRACS[i] * radius;
          var vertCircle = Math.sqrt(Math.max(0, radius * radius - off * off));
          var candidateY = terrainHeight(wx + off) + vertCircle;
          if (candidateY > bestFloorY) {
            bestFloorY = candidateY;
            bestOffset = off;
          }
        }

        var step = radius * 0.14;
        for (var r = -1; r <= 1; r += 2) {
          var roff = clamp(bestOffset + r * step, -0.94 * radius, 0.94 * radius);
          var rVert = Math.sqrt(Math.max(0, radius * radius - roff * roff));
          var rCand = terrainHeight(wx + roff) + rVert;
          if (rCand > bestFloorY) {
            bestFloorY = rCand;
            bestOffset = roff;
          }
        }

        var contactX = wx + bestOffset;
        var contactY = terrainHeight(contactX);
        terrainNormal(contactX, scratchNormal);

        out.floorY = bestFloorY;
        out.contactX = contactX;
        out.contactY = contactY;
        out.nx = scratchNormal.nx;
        out.ny = scratchNormal.ny;
        out.tx = scratchNormal.tx;
        out.ty = scratchNormal.ty;
        return out;
      }

      var wheelFloorScratch = {
        floorY: 0,
        contactX: 0,
        contactY: 0,
        nx: 0,
        ny: 1,
        tx: 1,
        ty: 0
      };

      // =========================================================================
      // 6. PHYSICS CONSTANTS & 4-VEHICLE COLLIDERS
      // =========================================================================
      var FIXED_DT = 1 / 120;
      var SUBSTEPS = 2;
      var GRAVITY = 13.4;

      var TURBO_DURATION = 3.0;
      var TURBO_POWER_MULT = 1.35;
      var TURBO_SPEED_MULT = 1.18;

      var debugOptions = {
        showHitboxes: false
      };

      var VEHICLE_COLLIDERS = {
        vaz07: {
          body: [
            { lx: -1.72, ly: -0.10 }, { lx: -1.70, ly: 0.28 },
            { lx: 0.0,   ly: -0.21 }, { lx: 1.72,  ly: -0.10 }, { lx: 1.70, ly: 0.22 }
          ],
          roof: [
            { lx: -0.78, ly: 0.74 }, { lx: -0.16, ly: 0.79 }, { lx: 0.48, ly: 0.74 }
          ]
        },
        niva4x4: {
          body: [
            { lx: -1.52, ly: -0.08 }, { lx: -1.48, ly: 0.34 },
            { lx: 0.0,   ly: -0.20 }, { lx: 1.54,  ly: -0.08 }, { lx: 1.52, ly: 0.28 }
          ],
          roof: [
            { lx: -1.16, ly: 0.84 }, { lx: -0.22, ly: 0.87 }, { lx: 0.48, ly: 0.83 }
          ]
        },
        baku_taxi: {
          body: [
            { lx: -1.86, ly: -0.10 }, { lx: -1.80, ly: 0.34 },
            { lx: 0.0,   ly: -0.21 }, { lx: 1.88,  ly: -0.10 }, { lx: 1.84, ly: 0.28 }
          ],
          roof: [
            { lx: -1.10, ly: 0.92 }, { lx: -0.15, ly: 0.96 }, { lx: 0.56, ly: 0.91 }
          ]
        },
        courier_moped: {
          body: [
            { lx: -1.18, ly: -0.04 }, { lx: -1.16, ly: 0.48 },
            { lx: 0.0,   ly: -0.14 }, { lx: 1.06,  ly: -0.04 }, { lx: 0.96, ly: 0.42 }
          ],
          roof: [
            { lx: -0.26, ly: 0.96 }, { lx: 0.08, ly: 1.02 }, { lx: 0.44, ly: 0.90 }
          ]
        }
      };

      function getActiveColliders() {
        return VEHICLE_COLLIDERS[activeConfig.vehicleId] || VEHICLE_COLLIDERS.vaz07;
      }

      // =========================================================================
      // 7. POOLED PARTICLES (DUST / MUD / GOLDEN TURBO), POPUPS & PICKUPS
      // =========================================================================
      var MAX_DUST = 52;
      var dustPool = [];
      for (var d = 0; d < MAX_DUST; d++) {
        dustPool.push({
          active: false,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          life: 0,
          maxLife: 1,
          r: 0.1,
          kind: 0 // 0=dust, 1=gold turbo, 2=mud splatter
        });
      }
      var dustCursor = 0;

      function spawnParticle(x, y, vx, vy, radius, kind) {
        var p = dustPool[dustCursor];
        dustCursor = (dustCursor + 1) % MAX_DUST;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = 0;
        p.maxLife = kind === 1 ? (0.20 + Math.random() * 0.18) : (0.28 + Math.random() * 0.24);
        p.r = radius;
        p.kind = kind || 0;
      }

      var MAX_POPUPS = 18;
      var popupPool = [];
      for (var pp = 0; pp < MAX_POPUPS; pp++) {
        popupPool.push({
          active: false,
          x: 0,
          y: 0,
          vy: 1.4,
          life: 0,
          maxLife: 1.0,
          text: '',
          color: '#ffd86b',
          isBanner: false
        });
      }
      var popupCursor = 0;

      function spawnPopup(x, y, text, color, isBanner) {
        var item = popupPool[popupCursor];
        popupCursor = (popupCursor + 1) % MAX_POPUPS;
        item.active = true;
        item.x = x;
        item.y = y;
        item.vy = isBanner ? 1.75 : 1.35;
        item.life = 0;
        item.maxLife = isBanner ? 1.35 : 0.9;
        item.text = text;
        item.color = color;
        item.isBanner = !!isBanner;
      }

      var MAX_WIND_STREAKS = 26;
      var windStreaks = [];
      for (var ws = 0; ws < MAX_WIND_STREAKS; ws++) {
        windStreaks.push({
          x: Math.random() * 900,
          y: Math.random() * 450,
          len: 55 + Math.random() * 85,
          speed: 480 + Math.random() * 320,
          alpha: 0.2 + Math.random() * 0.35
        });
      }

      var windState = {
        phase: 'CALM',
        timer: 6.5,
        strength: 0
      };

      var fuelCanisters = [];
      var armuduPickups = [];
      var coins = [];
      var nextFuelX = 138;
      var fuelSpawnIndex = 0;
      var nextArmuduX = 225;
      var armuduSpawnIndex = 0;
      var nextCoinGroupX = 24;
      var coinGroupIndex = 0;

      function ensureWorldPickups(aheadX) {
        // 1. Red Fuel Canisters every ~135 - 165m
        while (nextFuelX <= aheadX) {
          var fx = nextFuelX;
          var fy = terrainSafePeak(fx, 0.42) + 0.56;
          fuelCanisters.push({
            x: fx,
            y: fy,
            collected: false,
            phase: fuelSpawnIndex * 1.3
          });
          fuelSpawnIndex++;
          nextFuelX += 135 + hash01(fuelSpawnIndex * 19.7) * 30;
        }

        // 2. Armudu Çay Turbo every ~220 - 280m
        while (nextArmuduX <= aheadX) {
          var ax = nextArmuduX;
          for (var fCheck = 0; fCheck < fuelCanisters.length; fCheck++) {
            if (Math.abs(fuelCanisters[fCheck].x - ax) < 10.0) {
              ax += 12.0;
            }
          }
          var ay = terrainSafePeak(ax, 0.42) + 0.68;
          armuduPickups.push({
            x: ax,
            y: ay,
            collected: false,
            phase: armuduSpawnIndex * 1.7
          });
          armuduSpawnIndex++;
          nextArmuduX += 220 + hash01(armuduSpawnIndex * 29.3) * 60;
        }

        // 3. Golden Coins — strictly clamped ABOVE road line (world + screen >= 26px clearance!)
        while (nextCoinGroupX <= aheadX) {
          var gx = nextCoinGroupX;
          coinGroupIndex++;

          var nearMajor = false;
          for (var f = 0; f < fuelCanisters.length; f++) {
            if (Math.abs(fuelCanisters[f].x - gx) < 7.5) {
              nearMajor = true;
              break;
            }
          }
          if (!nearMajor) {
            for (var a = 0; a < armuduPickups.length; a++) {
              if (Math.abs(armuduPickups[a].x - gx) < 7.5) {
                nearMajor = true;
                break;
              }
            }
          }

          if (!nearMajor) {
            var count = hash01(coinGroupIndex * 7.1) > 0.4 ? 5 : 4;
            var spacing = 2.05;
            var mid = (count - 1) * 0.5;
            var centerH = terrainHeight(gx);
            var sideAvg = 0.5 * (terrainHeight(gx - 5.5) + terrainHeight(gx + 5.5));
            var crestLift = Math.max(0, centerH - sideAvg);
            var isJumpArc = crestLift > 0.22;

            for (var c = 0; c < count; c++) {
              var cx = gx + (c - mid) * spacing;
              var normT = count > 1 ? c / (count - 1) : 0.5;
              var arcLift = isJumpArc
                ? Math.sin(normT * Math.PI) * clamp(crestLift * 1.9, 0.48, 1.75)
                : 0.12 * Math.sin(normT * Math.PI);

              // Guaranteed safe world clearance >= 0.88m strictly above local terrain peak
              var minWorldClearance = 0.88;
              var safeGroundY = terrainSafePeak(cx, 0.55);
              var arcY = terrainHeight(cx) + minWorldClearance + arcLift;
              var cy = Math.max(arcY, safeGroundY + minWorldClearance);

              var isApex = isJumpArc && Math.abs(c - mid) <= 0.6;
              var val = 5;
              if (cx < 180) {
                val = isApex ? 25 : 5;
              } else if (cx < 520) {
                val = isApex ? 100 : (c === 0 || c === count - 1 ? 5 : 25);
              } else {
                val = isApex || (c > 0 && c < count - 1 && hash01(cx) > 0.45) ? 100 : 25;
              }

              coins.push({
                x: cx,
                y: cy,
                value: val,
                collected: false,
                phase: cx * 0.45
              });
            }
          }

          nextCoinGroupX += 31 + hash01(coinGroupIndex * 11.3) * 15;
        }
      }

      function pruneBehindCamera(minKeepX) {
        while (fuelCanisters.length > 0 && fuelCanisters[0].x < minKeepX) fuelCanisters.shift();
        while (armuduPickups.length > 0 && armuduPickups[0].x < minKeepX) armuduPickups.shift();
        while (coins.length > 0 && coins[0].x < minKeepX) coins.shift();
      }

      // =========================================================================
      // 8. VEHICLE SIMULATION STATE & RESET
      // =========================================================================
      var vehicle = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        prevVx: 0,
        prevVy: 0,
        angle: 0,
        omega: 0,
        fuel: 100,
        runCoins: 0,
        turboTimer: 0,
        inMud: false,
        gameOver: false,
        gameOverReason: null,
        maxDistance: 0,
        frozenDistance: 0,
        frozenMaxDistance: 0,
        airborneFrames: 0,
        outOfFuelStopTimer: 0,
        outOfFuelTotalTimer: 0,
        headBobX: 0,
        headBobY: 0,
        headBobVx: 0,
        headBobVy: 0,
        wheels: [
          {
            mountX: -1.14,
            mountY: 0.06,
            driveShare: 0.86,
            brakeShare: 0.44,
            strutLen: 0.27,
            grounded: false,
            wx: -1.14,
            wy: 0.38,
            contactX: -1.14,
            contactY: 0,
            nx: 0,
            ny: 1,
            rotation: 0,
            spin: 0,
            loadRatio: 0
          },
          {
            mountX: 1.20,
            mountY: 0.06,
            driveShare: 0.14,
            brakeShare: 0.56,
            strutLen: 0.27,
            grounded: false,
            wx: 1.20,
            wy: 0.38,
            contactX: 1.20,
            contactY: 0,
            nx: 0,
            ny: 1,
            rotation: 0,
            spin: 0,
            loadRatio: 0
          }
        ]
      };

      var stuntTracker = {
        airTime: 0,
        airRotation: 0,
        landingGrace: 0,
        pendingCheck: false,
        wheelieTime: 0,
        wheelieBounceGrace: 0
      };

      var camera = {
        x: 2.0,
        y: 1.0,
        lookX: 2.0,
        lookY: 0.75,
        zoom: 1.0,
        shakeX: 0,
        shakeY: 0
      };

      var worldClockSec = 0;

      function applyActiveStatsToWheels() {
        var st = activeConfig.stats;
        vehicle.wheels[0].mountX = st.rearMountX;
        vehicle.wheels[0].mountY = st.mountY;
        vehicle.wheels[0].driveShare = st.rearDriveShare;
        vehicle.wheels[0].brakeShare = 0.44;

        vehicle.wheels[1].mountX = st.frontMountX;
        vehicle.wheels[1].mountY = st.mountY;
        vehicle.wheels[1].driveShare = st.frontDriveShare;
        vehicle.wheels[1].brakeShare = 0.56;
      }

      function updateWheelWorldPositions() {
        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);
        var sx = sinA;
        var sy = -cosA;
        for (var i = 0; i < 2; i++) {
          var w = vehicle.wheels[i];
          var mx = vehicle.x + w.mountX * cosA - w.mountY * sinA;
          var my = vehicle.y + w.mountX * sinA + w.mountY * cosA;
          w.wx = mx + sx * w.strutLen;
          w.wy = my + sy * w.strutLen;
        }
      }

      function resetSimulation(emitImmediateHud) {
        applyActiveStatsToWheels();
        var st = activeConfig.stats;
        var ground0 = terrainHeight(0);
        vehicle.x = 0;
        vehicle.y = ground0 + st.wheelRadius + st.strutRest - st.mountY;
        vehicle.vx = 0;
        vehicle.vy = 0;
        vehicle.prevVx = 0;
        vehicle.prevVy = 0;
        vehicle.angle = 0;
        vehicle.omega = 0;
        vehicle.fuel = 100;
        vehicle.runCoins = 0;
        vehicle.turboTimer = 0;
        vehicle.inMud = false;
        vehicle.gameOver = false;
        vehicle.gameOverReason = null;
        vehicle.maxDistance = 0;
        vehicle.frozenDistance = 0;
        vehicle.frozenMaxDistance = 0;
        vehicle.airborneFrames = 0;
        vehicle.outOfFuelStopTimer = 0;
        vehicle.outOfFuelTotalTimer = 0;
        vehicle.headBobX = 0;
        vehicle.headBobY = 0;
        vehicle.headBobVx = 0;
        vehicle.headBobVy = 0;

        stuntTracker.airTime = 0;
        stuntTracker.airRotation = 0;
        stuntTracker.landingGrace = 0;
        stuntTracker.pendingCheck = false;
        stuntTracker.wheelieTime = 0;
        stuntTracker.wheelieBounceGrace = 0;

        windState.phase = 'CALM';
        windState.timer = 6.5;
        windState.strength = 0;

        for (var i = 0; i < 2; i++) {
          var w = vehicle.wheels[i];
          w.strutLen = st.strutRest;
          w.grounded = true;
          w.rotation = 0;
          w.spin = 0;
          w.loadRatio = 0.35;
          w.nx = 0;
          w.ny = 1;
        }
        updateWheelWorldPositions();

        for (var d = 0; d < MAX_DUST; d++) dustPool[d].active = false;
        for (var p = 0; p < MAX_POPUPS; p++) popupPool[p].active = false;

        fuelCanisters.length = 0;
        armuduPickups.length = 0;
        coins.length = 0;
        nextFuelX = 138;
        fuelSpawnIndex = 0;
        nextArmuduX = 225;
        armuduSpawnIndex = 0;
        nextCoinGroupX = 24;
        coinGroupIndex = 0;
        ensureWorldPickups(260);

        camera.lookX = 2.0;
        camera.lookY = 0.75;
        camera.x = vehicle.x + camera.lookX;
        camera.y = vehicle.y + camera.lookY;
        camera.zoom = 1.0;
        camera.shakeX = 0;
        camera.shakeY = 0;

        if (emitImmediateHud) {
          sendHudSnapshot();
        }
      }

      // =========================================================================
      // 9. DETERMINISTIC PHYSICS, TURBO, XƏZRİ WIND, QOBUSTAN MUD & STUNTS
      // =========================================================================
      function triggerGameOver(reason) {
        if (vehicle.gameOver) return;
        vehicle.gameOver = true;
        vehicle.gameOverReason = reason;
        vehicle.turboTimer = 0;
        if (reason === 'CRASH') {
          soundEngine.playCrash();
        }
        var dist = Math.max(0, Math.round(vehicle.x));
        var best = Math.max(dist, Math.round(vehicle.maxDistance));
        vehicle.maxDistance = Math.max(vehicle.maxDistance, vehicle.x);
        vehicle.frozenDistance = dist;
        vehicle.frozenMaxDistance = best;

        sendToRN({
          type: 'GAME_OVER',
          payload: {
            reason: reason,
            distance: dist,
            maxDistance: best,
            runCoins: vehicle.runCoins
          }
        });
      }

      function awardStunt(stuntKind, bonus, label, yOffset) {
        vehicle.runCoins += bonus;
        soundEngine.playStunt();
        spawnPopup(
          vehicle.x,
          vehicle.y + 1.55 + (yOffset || 0),
          label,
          stuntKind === 'SALTO' ? '#ff9f43' : (stuntKind === 'TEKER' ? '#58a6ff' : '#7ee787'),
          true
        );
        sendToRN({
          type: 'STUNT',
          payload: {
            stunt: stuntKind,
            bonus: bonus,
            label: label,
            runCoins: vehicle.runCoins
          }
        });
      }

      function stepSubPhysics(h) {
        var st = activeConfig.stats;
        var mass = st.mass;
        var inertia = st.inertia;
        var wheelR = st.wheelRadius;
        var strutMin = st.strutMin;
        var strutMax = st.strutMax;

        var hasFuel = vehicle.fuel > 0.001;
        var turboActive = vehicle.turboTimer > 0 && !vehicle.gameOver;
        var powerMul = turboActive ? TURBO_POWER_MULT : 1.0;
        var speedMul = turboActive ? TURBO_SPEED_MULT : 1.0;

        var activeThrottle = (vehicle.gameOver || !hasFuel) ? 0 : controls.throttle;
        var activeBrake = vehicle.gameOver ? 0 : controls.brake;

        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);
        var strutX = sinA;
        var strutY = -cosA;

        var totalFx = 0;
        var totalFy = -mass * GRAVITY;
        var totalTorque = 0;

        var speedSq = vehicle.vx * vehicle.vx + vehicle.vy * vehicle.vy;
        if (speedSq > 0.001) {
          var speedMag = Math.sqrt(speedSq);
          var dragCoef = activeConfig.vehicleId === 'courier_moped' ? 0.34 : 0.48;
          totalFx -= dragCoef * speedMag * vehicle.vx;
          totalFy -= dragCoef * speedMag * vehicle.vy;
        }

        var groundedCount = 0;
        var mudWheels = 0;

        for (var i = 0; i < 2; i++) {
          var w = vehicle.wheels[i];

          var mountRelX = w.mountX * cosA - w.mountY * sinA;
          var mountRelY = w.mountX * sinA + w.mountY * cosA;
          var mx = vehicle.x + mountRelX;
          var my = vehicle.y + mountRelY;

          var vMountX = vehicle.vx - vehicle.omega * mountRelY;
          var vMountY = vehicle.vy + vehicle.omega * mountRelX;

          var freeLen = Math.min(strutMax, w.strutLen + 1.85 * h);
          var candWx = mx + strutX * freeLen;
          var candWy = my + strutY * freeLen;

          solveWheelFloor(candWx, wheelR, wheelFloorScratch);

          if (candWy > wheelFloorScratch.floorY) {
            w.grounded = false;
            w.strutLen = freeLen;
            w.wx = candWx;
            w.wy = candWy;
            w.loadRatio = 0;

            if (activeThrottle > 0 && w.driveShare >= 0.45) {
              w.spin = clamp(w.spin + 58.0 * h, -30, 78);
            } else if (activeBrake > 0) {
              w.spin *= Math.exp(-10.0 * h);
              if (Math.abs(w.spin) < 3.0) {
                w.spin = clamp(w.spin - 24.0 * h, -28, 78);
              }
            } else {
              w.spin *= Math.exp(-1.4 * h);
            }
            w.rotation += w.spin * h;
          } else {
            w.grounded = true;
            groundedCount++;

            var nx = wheelFloorScratch.nx;
            var ny = wheelFloorScratch.ny;
            var tx = wheelFloorScratch.tx;
            var ty = wheelFloorScratch.ty;

            var align = -(strutX * nx + strutY * ny);
            var penY = wheelFloorScratch.floorY - candWy;
            var newLen = freeLen;

            if (align > 0.24) {
              var shorten = (penY * ny) / align;
              newLen = clamp(freeLen - shorten, strutMin, strutMax);
              w.wx = mx + strutX * newLen;
              w.wy = my + strutY * newLen;

              solveWheelFloor(w.wx, wheelR, wheelFloorScratch);
              nx = wheelFloorScratch.nx;
              ny = wheelFloorScratch.ny;
              tx = wheelFloorScratch.tx;
              ty = wheelFloorScratch.ty;
              align = Math.max(0.24, -(strutX * nx + strutY * ny));

              if (w.wy < wheelFloorScratch.floorY && newLen > strutMin) {
                var extraShorten = ((wheelFloorScratch.floorY - w.wy) * ny) / align;
                newLen = clamp(newLen - extraShorten, strutMin, strutMax);
                w.wx = mx + strutX * newLen;
                w.wy = my + strutY * newLen;
              }
            } else {
              newLen = clamp(w.strutLen, strutMin, strutMax);
              w.wx = mx + strutX * newLen;
              w.wy = my + strutY * newLen;
              solveWheelFloor(w.wx, wheelR, wheelFloorScratch);
            }

            newLen = clamp(newLen, strutMin, strutMax);
            w.wx = mx + strutX * newLen;
            w.wy = my + strutY * newLen;
            var residualPen = wheelFloorScratch.floorY - w.wy;
            if (residualPen > 0) {
              vehicle.y += residualPen;
              my += residualPen;
              w.wy += residualPen;

              var vInward = vMountX * nx + vMountY * ny;
              if (vInward < 0) {
                var rCrossN = mountRelX * ny - mountRelY * nx;
                var effInvMass = (1 / mass) + (rCrossN * rCrossN) / inertia;
                var jBump = -(1.04 * vInward) / effInvMass;
                vehicle.vx += (jBump * nx) / mass;
                vehicle.vy += (jBump * ny) / mass;
                vehicle.omega += (rCrossN * jBump) / inertia;
                vMountX = vehicle.vx - vehicle.omega * mountRelY;
                vMountY = vehicle.vy + vehicle.omega * mountRelX;
              }
            }

            w.strutLen = newLen;
            w.nx = nx;
            w.ny = ny;
            w.contactX = wheelFloorScratch.contactX;
            w.contactY = wheelFloorScratch.contactY;

            var wheelInMud = isMudPatchAt(w.contactX);
            if (wheelInMud) mudWheels++;

            var compression = strutMax - newLen;
            var bumpStopBoost = 0;
            if (newLen < strutMin + 0.045) {
              var deep = (strutMin + 0.045 - newLen) / 0.045;
              bumpStopBoost = 44000 * deep * deep;
            }

            var vNormal = vMountX * nx + vMountY * ny;
            var damperC = vNormal < 0 ? st.damperBump : st.damperRebound;
            var fNormal = Math.max(0, st.springK * compression + bumpStopBoost - damperC * vNormal);
            fNormal = Math.min(fNormal, 110000);
            w.loadRatio = clamp(fNormal / 24000, 0, 1.5);

            var fnX = fNormal * nx;
            var fnY = fNormal * ny;
            totalFx += fnX;
            totalFy += fnY;
            totalTorque += mountRelX * fnY - mountRelY * fnX;

            var wheelRelX = w.wx - vehicle.x;
            var wheelRelY = w.wy - vehicle.y;
            var vWheelX = vehicle.vx - vehicle.omega * wheelRelY;
            var vWheelY = vehicle.vy + vehicle.omega * wheelRelX;
            var vTangent = vWheelX * tx + vWheelY * ty;

            // Mud traction reduction on Qobustan (rewarding Tires upgrades + Niva 4x4 AWD!)
            var tireLv = (activeConfig.upgrades && activeConfig.upgrades.tires) ? activeConfig.upgrades.tires : 1;
            var mudGripFactor = wheelInMud
              ? clamp(0.46 + (tireLv - 1) * 0.036 + (activeConfig.vehicleId === 'niva4x4' ? 0.14 : 0), 0.46, 0.88)
              : 1.0;

            var fTangent = 0;
            var gripLimit = (st.gripBase + fNormal * st.gripNormalFactor) * mudGripFactor;

            if (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') {
              fTangent = -clamp(vTangent * 1800, -gripLimit, gripLimit);
            } else if ((activeThrottle > 0 || turboActive) && activeBrake === 0) {
              var effThrottle = Math.max(activeThrottle, turboActive ? 0.85 : 0);
              var maxSpd = st.maxForwardSpeed * speedMul;
              var normSpd = vTangent / maxSpd;
              // Extra low-speed climbing punch for Niva 4x4 on steep hills
              var lowEndCrawl = (activeConfig.vehicleId === 'niva4x4' && normSpd < 0.42) ? 1.12 : 1.0;
              var speedHeadroom = normSpd < 0.58
                ? lowEndCrawl
                : clamp((1.0 - normSpd) / 0.42, -0.22, 1.0);
              var rawDrive = st.enginePeakForce * powerMul * w.driveShare * effThrottle * speedHeadroom;
              fTangent = clamp(rawDrive, -gripLimit, gripLimit);

              if (i === 0 && fTangent > 0) {
                var rwdScale = clamp(1.12 - Math.max(0, normSpd) * 0.45, 0.45, 1.12);
                totalTorque += st.rwdAxleReaction * effThrottle * rwdScale * (turboActive ? 1.12 : 1.0);
              }
            } else if (activeBrake > 0 && activeThrottle === 0) {
              if (vTangent > 0.55 || !hasFuel) {
                var brakeScale = clamp(Math.abs(vTangent) / 2.2, 0.25, 1.0);
                var signV = vTangent >= 0 ? 1 : -1;
                var rawBrake = -signV * st.brakePeakForce * w.brakeShare * activeBrake * brakeScale;
                fTangent = clamp(rawBrake, -gripLimit, gripLimit);
              } else {
                var revHeadroom = clamp(1.0 + vTangent / st.maxReverseSpeed, -0.15, 1.0);
                var rawRev = -st.reversePeakForce * w.driveShare * activeBrake * revHeadroom;
                fTangent = clamp(rawRev, -gripLimit * 0.85, gripLimit * 0.85);
              }
            } else if (activeThrottle > 0 && activeBrake > 0) {
              fTangent = clamp(-vTangent * 3200 * w.brakeShare, -gripLimit, gripLimit);
            } else {
              fTangent = -clamp(vTangent * 44, -460, 460);
            }

            // Viscous mud rolling drag on Qobustan mud patches
            if (wheelInMud) {
              fTangent -= clamp(vTangent * 285, -2400, 2400);
            }

            totalFx += fTangent * tx;
            totalFy += fTangent * ty;

            var pitchArm = fTangent >= 0 ? st.drivePitchArm : st.brakePitchArm;
            totalTorque += fTangent * pitchArm;

            var slipBonus = (activeThrottle > 0 && w.driveShare >= 0.45 && (vTangent < 5.5 || wheelInMud))
              ? (wheelInMud ? 11.5 : 6.2)
              : 0;
            w.spin = (vTangent / wheelR) + slipBonus;
            w.rotation += w.spin * h;

            if (!vehicle.gameOver) {
              if (wheelInMud && Math.abs(vTangent) > 1.2 && Math.random() < 0.55) {
                spawnParticle(
                  w.contactX - tx * 0.14,
                  w.contactY + ny * 0.10,
                  -tx * (2.2 + Math.random() * 2.8) + (Math.random() - 0.5) * 1.1,
                  ny * (1.2 + Math.random() * 2.0),
                  0.10 + Math.random() * 0.11,
                  2 // dark mud splatter!
                );
              } else if (
                (w.driveShare >= 0.45 && activeThrottle > 0 && vTangent < 8.5 && Math.random() < 0.30) ||
                (fNormal > 34000 && Math.random() < 0.40)
              ) {
                spawnParticle(
                  w.contactX - tx * 0.15,
                  w.contactY + ny * 0.08,
                  -tx * (1.5 + Math.random() * 2.4) + (Math.random() - 0.5) * 0.8,
                  ny * (0.7 + Math.random() * 1.4),
                  0.11 + Math.random() * 0.13,
                  0
                );
              }
            }
          }
        }

        vehicle.inMud = mudWheels > 0;

        // Xəzri Headwind Gust Physics (Bakı Bulvarı)
        if (activeConfig.hasXezriWind && windState.strength < -0.02) {
          var airWindMul = groundedCount === 0 ? 1.72 : (groundedCount === 1 ? 1.25 : 1.0);
          var massScale = clamp(mass / 1180, 0.72, 1.2);
          totalFx += windState.strength * 3400 * airWindMul * massScale;
          if (groundedCount === 0) {
            totalTorque += (-windState.strength) * 950 * (inertia / 1380);
          }
        }

        // Mid-Air Pitch Control
        if (!vehicle.gameOver && hasFuel) {
          var airInput = controls.throttle - controls.brake;
          if (airInput !== 0) {
            var airAuthority = groundedCount === 0 ? 1.0 : (groundedCount === 1 ? 0.28 : 0.0);
            if (airAuthority > 0) {
              var isCountering = (airInput > 0 && vehicle.omega < -0.25) || (airInput < 0 && vehicle.omega > 0.25);
              var counterBoost = isCountering ? 1.75 : 1.0;
              totalTorque += airInput * st.airPitchTorque * airAuthority * counterBoost;
            }
          }
        }

        vehicle.vx += (totalFx / mass) * h;
        vehicle.vy += (totalFy / mass) * h;
        vehicle.omega += (totalTorque / inertia) * h;

        var pedalHeld = (controls.throttle !== 0 || controls.brake !== 0) && hasFuel;
        var angDamp = groundedCount === 2
          ? 1.85
          : (groundedCount === 1 ? 0.85 : (pedalHeld ? 0.22 : 1.35));
        vehicle.omega *= Math.exp(-angDamp * h);
        vehicle.omega = clamp(vehicle.omega, -st.maxOmega, st.maxOmega);

        vehicle.x += vehicle.vx * h;
        vehicle.y += vehicle.vy * h;
        vehicle.angle += vehicle.omega * h;

        if (vehicle.angle > Math.PI) vehicle.angle -= Math.PI * 2;
        if (vehicle.angle <= -Math.PI) vehicle.angle += Math.PI * 2;

        cosA = Math.cos(vehicle.angle);
        sinA = Math.sin(vehicle.angle);

        var colliders = getActiveColliders();

        for (var b = 0; b < colliders.body.length; b++) {
          var bc = colliders.body[b];
          var relX = bc.lx * cosA - bc.ly * sinA;
          var relY = bc.lx * sinA + bc.ly * cosA;
          var px = vehicle.x + relX;
          var py = vehicle.y + relY;
          var gh = terrainHeight(px);
          if (py < gh) {
            terrainNormal(px, scratchNormal);
            var pen = (gh - py) * scratchNormal.ny;
            vehicle.x += scratchNormal.nx * pen;
            vehicle.y += scratchNormal.ny * pen;

            var vPtX = vehicle.vx - vehicle.omega * relY;
            var vPtY = vehicle.vy + vehicle.omega * relX;
            var vn = vPtX * scratchNormal.nx + vPtY * scratchNormal.ny;
            if (vn < 0) {
              var rn = relX * scratchNormal.ny - relY * scratchNormal.nx;
              var invM = (1 / mass) + (rn * rn) / inertia;
              var jN = -(1.05 * vn) / invM;
              vehicle.vx += (jN * scratchNormal.nx) / mass;
              vehicle.vy += (jN * scratchNormal.ny) / mass;
              vehicle.omega += (rn * jN) / inertia;

              var vt = vPtX * scratchNormal.tx + vPtY * scratchNormal.ty;
              var jT = clamp(-vt * mass * 0.25, -jN * 0.55, jN * 0.55);
              vehicle.vx += (jT * scratchNormal.tx) / mass;
              vehicle.vy += (jT * scratchNormal.ty) / mass;
            }
            cosA = Math.cos(vehicle.angle);
            sinA = Math.sin(vehicle.angle);
          }
        }

        for (var s = 0; s < colliders.roof.length; s++) {
          var rs = colliders.roof[s];
          var rRelX = rs.lx * cosA - rs.ly * sinA;
          var rRelY = rs.lx * sinA + rs.ly * cosA;
          var sxWorld = vehicle.x + rRelX;
          var syWorld = vehicle.y + rRelY;
          var roofGround = terrainHeight(sxWorld);

          if (syWorld <= roofGround + 0.025) {
            triggerGameOver('CRASH');

            if (syWorld < roofGround) {
              terrainNormal(sxWorld, scratchNormal);
              var rPen = (roofGround - syWorld) * scratchNormal.ny;
              vehicle.x += scratchNormal.nx * rPen;
              vehicle.y += scratchNormal.ny * rPen;

              var rvX = vehicle.vx - vehicle.omega * rRelY;
              var rvY = vehicle.vy + vehicle.omega * rRelX;
              var rvn = rvX * scratchNormal.nx + rvY * scratchNormal.ny;
              if (rvn < 0) {
                var rCross = rRelX * scratchNormal.ny - rRelY * scratchNormal.nx;
                var rInvM = (1 / mass) + (rCross * rCross) / inertia;
                var rJ = -(1.02 * rvn) / rInvM;
                vehicle.vx += (rJ * scratchNormal.nx) / mass;
                vehicle.vy += (rJ * scratchNormal.ny) / mass;
                vehicle.omega += (rCross * rJ) / inertia;
              }
              vehicle.vx *= 0.88;
              vehicle.omega *= 0.82;
              cosA = Math.cos(vehicle.angle);
              sinA = Math.sin(vehicle.angle);
            }
          }
        }

        updateWheelWorldPositions();

        if (!vehicle.gameOver && vehicle.x > vehicle.maxDistance) {
          vehicle.maxDistance = vehicle.x;
        }
      }

      function updateXezriWind(dt) {
        if (!activeConfig.hasXezriWind) {
          windState.phase = 'CALM';
          windState.strength = 0;
          return;
        }

        windState.timer -= dt;
        if (windState.timer <= 0) {
          if (windState.phase === 'CALM') {
            windState.phase = 'WARNING';
            windState.timer = 2.0;
          } else if (windState.phase === 'WARNING') {
            windState.phase = 'GUST';
            windState.timer = 4.2 + hash01(worldClockSec * 3.1) * 1.1;
          } else {
            windState.phase = 'CALM';
            windState.timer = 7.5 + hash01(worldClockSec * 5.7) * 3.2;
          }
        }

        var targetStr = windState.phase === 'GUST'
          ? -1.0
          : (windState.phase === 'WARNING' ? -0.22 : 0.0);
        windState.strength += (targetStr - windState.strength) * (1.0 - Math.exp(-3.6 * dt));

        var streakMul = windState.phase === 'GUST' ? 1.45 : (windState.phase === 'WARNING' ? 0.65 : 0.0);
        if (streakMul > 0) {
          for (var i = 0; i < MAX_WIND_STREAKS; i++) {
            var ws = windStreaks[i];
            ws.x -= ws.speed * streakMul * dt;
            ws.y += 28 * streakMul * dt;
            if (ws.x + ws.len < -40 || ws.y > viewH + 20) {
              ws.x = viewW + 40 + Math.random() * 220;
              ws.y = Math.random() * (viewH * 0.85);
            }
          }
        }
      }

      function updateGameplayAndStunts(dt) {
        worldClockSec += dt;
        updateXezriWind(dt);

        // 1. Driver head G-force bobbing
        var axWorld = (vehicle.vx - vehicle.prevVx) / Math.max(dt, 0.001);
        var ayWorld = (vehicle.vy - vehicle.prevVy) / Math.max(dt, 0.001);
        vehicle.prevVx = vehicle.vx;
        vehicle.prevVy = vehicle.vy;

        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);
        var localAx = axWorld * cosA + ayWorld * sinA;
        var localAy = -axWorld * sinA + ayWorld * cosA;

        var targetBobX = clamp(-localAx * 0.0042, -0.085, 0.085);
        var targetBobY = clamp(-localAy * 0.0036, -0.075, 0.065);
        vehicle.headBobVx += ((targetBobX - vehicle.headBobX) * 150 - vehicle.headBobVx * 16) * dt;
        vehicle.headBobVy += ((targetBobY - vehicle.headBobY) * 170 - vehicle.headBobVy * 18) * dt;
        vehicle.headBobX = clamp(vehicle.headBobX + vehicle.headBobVx * dt, -0.10, 0.10);
        vehicle.headBobY = clamp(vehicle.headBobY + vehicle.headBobVy * dt, -0.09, 0.08);

        for (var p = 0; p < MAX_POPUPS; p++) {
          var pop = popupPool[p];
          if (!pop.active) continue;
          pop.life += dt;
          if (pop.life >= pop.maxLife) {
            pop.active = false;
          } else {
            pop.y += pop.vy * dt;
            pop.vy *= Math.exp(-1.6 * dt);
          }
        }

        if (vehicle.gameOver) return;

        // 2. Armudu Çay Turbo countdown + golden exhaust trail
        if (vehicle.turboTimer > 0) {
          vehicle.turboTimer = Math.max(0, vehicle.turboTimer - dt);
          if (Math.random() < 0.72) {
            var pipeLx = activeConfig.vehicleId === 'courier_moped'
              ? -1.16
              : (activeConfig.vehicleId === 'niva4x4' ? -1.56 : -1.78);
            var pipeLy = -0.10;
            var exX = vehicle.x + pipeLx * cosA - pipeLy * sinA;
            var exY = vehicle.y + pipeLx * sinA + pipeLy * cosA;
            spawnParticle(
              exX,
              exY,
              vehicle.vx * 0.25 - cosA * (5.2 + Math.random() * 2.5),
              vehicle.vy * 0.25 - sinA * (5.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 0.9,
              0.12 + Math.random() * 0.12,
              1
            );
          }
        }

        // 3. Pickups
        ensureWorldPickups(camera.x + 85);
        pruneBehindCamera(camera.x - 45);

        var w0 = vehicle.wheels[0];
        var w1 = vehicle.wheels[1];

        for (var f = 0; f < fuelCanisters.length; f++) {
          var can = fuelCanisters[f];
          if (can.collected) continue;
          var dxC = vehicle.x - can.x;
          var dyC = vehicle.y - can.y;
          var hitChassis = (dxC * dxC + dyC * dyC) < (1.75 * 1.75);
          var hitJumpColumn = Math.abs(dxC) < 1.55 && dyC > -1.2 && dyC < 3.4;
          var hitRear = ((w0.wx - can.x) * (w0.wx - can.x) + (w0.wy - can.y) * (w0.wy - can.y)) < (1.20 * 1.20);
          var hitFront = ((w1.wx - can.x) * (w1.wx - can.x) + (w1.wy - can.y) * (w1.wy - can.y)) < (1.20 * 1.20);

          if (hitChassis || hitJumpColumn || hitRear || hitFront) {
            can.collected = true;
            vehicle.fuel = 100;
            vehicle.outOfFuelStopTimer = 0;
            vehicle.outOfFuelTotalTimer = 0;
            soundEngine.playFuel();
            spawnPopup(can.x, can.y + 0.95, '+BENZİN', '#56d364', true);
            sendToRN({
              type: 'PICKUP',
              payload: { kind: 'FUEL', fuel: 100, runCoins: vehicle.runCoins }
            });
          }
        }

        for (var a = 0; a < armuduPickups.length; a++) {
          var tea = armuduPickups[a];
          if (tea.collected) continue;
          var dxT = vehicle.x - tea.x;
          var dyT = vehicle.y - tea.y;
          var hitTeaBody = (dxT * dxT + dyT * dyT) < (1.72 * 1.72);
          var hitTeaJump = Math.abs(dxT) < 1.5 && dyT > -1.2 && dyT < 3.2;
          if (hitTeaBody || hitTeaJump) {
            tea.collected = true;
            vehicle.turboTimer = TURBO_DURATION;
            soundEngine.playTurbo();
            spawnPopup(tea.x, tea.y + 1.15, 'ÇAY TURBO!', '#ffbe2e', true);
            sendToRN({
              type: 'PICKUP',
              payload: {
                kind: 'TURBO',
                duration: TURBO_DURATION,
                fuel: Math.round(vehicle.fuel),
                runCoins: vehicle.runCoins
              }
            });
          }
        }

        for (var c = 0; c < coins.length; c++) {
          var coin = coins[c];
          if (coin.collected) continue;
          if (Math.abs(coin.x - vehicle.x) > 2.4) continue;

          var dxK = vehicle.x - coin.x;
          var dyK = vehicle.y - coin.y;
          var hitBody = (dxK * dxK + dyK * dyK) < (1.45 * 1.45);
          var hitW0 = ((w0.wx - coin.x) * (w0.wx - coin.x) + (w0.wy - coin.y) * (w0.wy - coin.y)) < (1.05 * 1.05);
          var hitW1 = ((w1.wx - coin.x) * (w1.wx - coin.x) + (w1.wy - coin.y) * (w1.wy - coin.y)) < (1.05 * 1.05);

          if (hitBody || hitW0 || hitW1) {
            coin.collected = true;
            vehicle.runCoins += coin.value;
            soundEngine.playCoin();
            spawnPopup(coin.x, coin.y + 0.65, '+' + coin.value, '#ffd86b', false);
            sendToRN({
              type: 'PICKUP',
              payload: {
                kind: 'COIN',
                amount: coin.value,
                runCoins: vehicle.runCoins,
                fuel: Math.round(vehicle.fuel)
              }
            });
          }
        }

        // 4. Fuel Drain
        var st = activeConfig.stats;
        if (vehicle.fuel > 0) {
          var drainRate = st.fuelIdleDrain + (controls.throttle > 0 ? st.fuelThrottleDrain : 0);
          vehicle.fuel = Math.max(0, vehicle.fuel - drainRate * dt);
          vehicle.outOfFuelStopTimer = 0;
          vehicle.outOfFuelTotalTimer = 0;
        } else {
          vehicle.outOfFuelTotalTimer += dt;
          var curSpeed = Math.hypot(vehicle.vx, vehicle.vy);
          if (curSpeed < 0.85) {
            vehicle.outOfFuelStopTimer += dt;
          } else {
            vehicle.outOfFuelStopTimer = Math.max(0, vehicle.outOfFuelStopTimer - dt * 0.5);
          }
          if (vehicle.outOfFuelStopTimer >= 0.70 || vehicle.outOfFuelTotalTimer >= 4.2) {
            triggerGameOver('OUT_OF_FUEL');
            return;
          }
        }

        // 5. Stunts (HAVA! 0.85s, TƏKƏR! 1.0s, SALTO! 360°)
        var rearGrounded = w0.grounded;
        var frontGrounded = w1.grounded;
        var bothAir = !rearGrounded && !frontGrounded;

        if (bothAir) {
          stuntTracker.airTime += dt;
          stuntTracker.airRotation += vehicle.omega * dt;
          stuntTracker.landingGrace = 0;
          stuntTracker.pendingCheck = true;
        } else if (stuntTracker.pendingCheck) {
          stuntTracker.landingGrace += dt;
          if (stuntTracker.landingGrace >= 0.14) {
            var bannerOffset = 0;
            var absRot = Math.abs(stuntTracker.airRotation);
            var flips = Math.floor((absRot + 0.58) / (Math.PI * 2));

            if (flips >= 1) {
              var saltoBonus = 1000 * flips;
              var saltoLabel = (flips > 1 ? flips + 'x ' : '') + 'SALTO! +' + saltoBonus;
              awardStunt('SALTO', saltoBonus, saltoLabel, bannerOffset);
              bannerOffset += 0.62;
            }

            if (stuntTracker.airTime >= 0.85) {
              awardStunt('HAVA', 100, 'HAVA! +100', bannerOffset);
            }

            stuntTracker.airTime = 0;
            stuntTracker.airRotation = 0;
            stuntTracker.landingGrace = 0;
            stuntTracker.pendingCheck = false;
          }
        }

        var inWheeliePose = rearGrounded && !frontGrounded && vehicle.angle > 0.10 && vehicle.vx > 1.0;
        if (inWheeliePose) {
          stuntTracker.wheelieTime += dt;
          stuntTracker.wheelieBounceGrace = 0;
          if (stuntTracker.wheelieTime >= 1.0) {
            awardStunt('TEKER', 250, 'TƏKƏR! +250', 0);
            stuntTracker.wheelieTime -= 1.0;
          }
        } else if (vehicle.angle < 0.03) {
          stuntTracker.wheelieTime = 0;
          stuntTracker.wheelieBounceGrace = 0;
        } else {
          stuntTracker.wheelieBounceGrace += dt;
          if (stuntTracker.wheelieBounceGrace > (frontGrounded ? 0.14 : 0.28)) {
            stuntTracker.wheelieTime = 0;
          }
        }
      }

      function stepFixedPhysics(dt) {
        var subDt = dt / SUBSTEPS;
        for (var k = 0; k < SUBSTEPS; k++) {
          stepSubPhysics(subDt);
        }

        var bothAir = !vehicle.wheels[0].grounded && !vehicle.wheels[1].grounded;
        vehicle.airborneFrames = bothAir ? vehicle.airborneFrames + 1 : 0;

        for (var d = 0; d < MAX_DUST; d++) {
          var p = dustPool[d];
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
          } else {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.kind !== 1) {
              p.vy -= (p.kind === 2 ? 5.6 : 2.2) * dt;
            }
            p.r += (p.kind === 1 ? 0.55 : 0.30) * dt;
          }
        }

        updateGameplayAndStunts(dt);

        var speedMag = Math.hypot(vehicle.vx, vehicle.vy);
        var targetLookX = clamp(1.9 + vehicle.vx * 0.26, -1.2, 7.8);
        var targetLookY = clamp(0.78 + vehicle.vy * 0.14, -1.0, 3.2);

        var lookLerp = 1.0 - Math.exp(-4.5 * dt);
        camera.lookX += (targetLookX - camera.lookX) * lookLerp;
        camera.lookY += (targetLookY - camera.lookY) * lookLerp;

        var camLerpX = 1.0 - Math.exp(-8.5 * dt);
        var camLerpY = 1.0 - Math.exp(-6.0 * dt);
        camera.x += (vehicle.x + camera.lookX - camera.x) * camLerpX;
        camera.y += (vehicle.y + camera.lookY - camera.y) * camLerpY;

        var speedRatio = clamp(speedMag / 22.0, 0, 1);
        var airZoom = vehicle.airborneFrames > 14 ? 0.08 : 0;
        var turboZoom = vehicle.turboTimer > 0 ? 0.05 : 0;
        var targetZoom = 1.0 / (1.0 + 0.23 * speedRatio + airZoom + turboZoom);
        camera.zoom += (targetZoom - camera.zoom) * (1.0 - Math.exp(-3.0 * dt));

        if (vehicle.turboTimer > 0 && !vehicle.gameOver) {
          var shakeAmp = 2.6 * clamp(vehicle.turboTimer / 0.8, 0.35, 1.0);
          camera.shakeX = (Math.random() - 0.5) * shakeAmp * 2;
          camera.shakeY = (Math.random() - 0.5) * shakeAmp * 1.6;
        } else {
          camera.shakeX *= 0.8;
          camera.shakeY *= 0.8;
        }
      }

      // =========================================================================
      // 10. 4-MAP BAKU PARALLAX & LANDMARK RENDERERS
      // =========================================================================
      var ANCHOR_X = 0.32;
      var ANCHOR_Y = 0.58;

      function getPixelsPerMeter() {
        var base = Math.min(viewW / 21.5, viewH / 11.2);
        return Math.max(16, base * camera.zoom);
      }

      function worldToScreenX(wx, ppm) {
        return viewW * ANCHOR_X + (wx - camera.x) * ppm + camera.shakeX;
      }

      function worldToScreenY(wy, ppm) {
        return viewH * ANCHOR_Y - (wy - camera.y) * ppm + camera.shakeY;
      }

      var TWILIGHT_STARS = [
        [0.08, 0.11, 1.2], [0.19, 0.07, 0.9], [0.28, 0.16, 1.1],
        [0.41, 0.09, 1.4], [0.53, 0.14, 1.0], [0.64, 0.06, 1.3],
        [0.76, 0.13, 0.9], [0.87, 0.08, 1.2], [0.94, 0.18, 1.0]
      ];

      function drawFlameTower(ox, baseY, w, h, pulse, isDaytime) {
        ctx.fillStyle = isDaytime ? '#5b7699' : '#121829';
        ctx.beginPath();
        ctx.moveTo(ox, baseY);
        ctx.quadraticCurveTo(ox - w * 0.16, baseY - h * 0.52, ox + w * 0.32, baseY - h);
        ctx.quadraticCurveTo(ox + w * 1.06, baseY - h * 0.46, ox + w * 0.88, baseY);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();
        var strips = 10;
        for (var s = 1; s < strips; s++) {
          var sy = baseY - (s / strips) * h * 0.88;
          if (isDaytime) {
            ctx.strokeStyle = 'rgba(218, 238, 255, 0.32)';
            ctx.lineWidth = 1.5;
          } else {
            var alpha = 0.22 + 0.18 * Math.sin(pulse + s * 0.55);
            ctx.strokeStyle = 'rgba(255, 166, 77, ' + alpha.toFixed(3) + ')';
            ctx.lineWidth = 2;
          }
          ctx.beginPath();
          ctx.moveTo(ox - w * 0.2, sy);
          ctx.lineTo(ox + w * 1.1, sy - 4);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawTvTower(ox, baseY, h, pulse, isDaytime) {
        ctx.fillStyle = isDaytime ? '#607a9c' : '#141b2d';
        ctx.beginPath();
        ctx.moveTo(ox - 11, baseY);
        ctx.lineTo(ox - 3.5, baseY - h * 0.56);
        ctx.lineTo(ox - 1.2, baseY - h);
        ctx.lineTo(ox + 1.2, baseY - h);
        ctx.lineTo(ox + 3.5, baseY - h * 0.56);
        ctx.lineTo(ox + 11, baseY);
        ctx.closePath();
        ctx.fill();

        var podY = baseY - h * 0.58;
        ctx.fillRect(ox - 9, podY, 18, 6);
        ctx.fillRect(ox - 6.5, podY - 9, 13, 5);

        if (!isDaytime) {
          ctx.fillStyle = 'rgba(255, 198, 109, 0.55)';
          ctx.fillRect(ox - 7, podY + 1.5, 14, 2.2);
          var blink = 0.45 + 0.5 * Math.sin(pulse * 2.4);
          ctx.fillStyle = 'rgba(255, 77, 77, ' + blink.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(ox, baseY - h, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      function drawMaidenTower(ox, baseY, colorBody, colorBand, scale) {
        var sc = scale || 1.0;
        var towerW = 34 * sc;
        var towerH = 62 * sc;
        ctx.fillStyle = colorBody;
        ctx.fillRect(ox - towerW * 0.5, baseY - towerH, towerW, towerH);
        ctx.beginPath();
        ctx.moveTo(ox + towerW * 0.5 - 2 * sc, baseY - towerH + 3 * sc);
        ctx.lineTo(ox + towerW * 0.5 + 14 * sc, baseY - towerH + 7 * sc);
        ctx.lineTo(ox + towerW * 0.5 + 12 * sc, baseY);
        ctx.lineTo(ox + towerW * 0.5 - 2 * sc, baseY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = colorBand;
        ctx.lineWidth = 1.4;
        for (var r = 1; r <= 5; r++) {
          var ry = baseY - r * 10 * sc;
          ctx.beginPath();
          ctx.moveTo(ox - towerW * 0.5, ry);
          ctx.lineTo(ox + towerW * 0.5 + 11 * sc, ry);
          ctx.stroke();
        }

        ctx.fillRect(ox - towerW * 0.5 - 2 * sc, baseY - towerH - 4 * sc, towerW + 4 * sc, 4 * sc);
      }

      function drawBakuEyeWheel(cx, baseY, radius) {
        var hubY = baseY - radius - 14;
        ctx.strokeStyle = '#5f7d9e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.45, baseY);
        ctx.lineTo(cx, hubY);
        ctx.lineTo(cx + radius * 0.45, baseY);
        ctx.stroke();

        ctx.strokeStyle = '#7ea3c7';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, hubY, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(130, 170, 208, 0.65)';
        var rot = worldClockSec * 0.16;
        for (var s = 0; s < 12; s++) {
          var a = rot + (s * Math.PI * 2) / 12;
          var px = cx + Math.cos(a) * radius;
          var py = hubY + Math.sin(a) * radius;
          ctx.beginPath();
          ctx.moveTo(cx, hubY);
          ctx.lineTo(px, py);
          ctx.stroke();

          ctx.fillStyle = '#e8f4ff';
          ctx.fillRect(px - 2.5, py - 2, 5, 4);
        }
      }

      function drawDagustuBackdrop(ppm) {
        var skyGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.86);
        skyGrad.addColorStop(0.0,  '#0c1428');
        skyGrad.addColorStop(0.34, '#1b2949');
        skyGrad.addColorStop(0.64, '#5a3d5c');
        skyGrad.addColorStop(0.86, '#c96f44');
        skyGrad.addColorStop(1.0,  '#efb069');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        for (var st = 0; st < TWILIGHT_STARS.length; st++) {
          var star = TWILIGHT_STARS[st];
          var tw = 0.35 + 0.35 * Math.sin(worldClockSec * 1.8 + st * 2.1);
          ctx.fillStyle = 'rgba(255, 244, 224, ' + tw.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(star[0] * viewW, star[1] * viewH, star[2], 0, Math.PI * 2);
          ctx.fill();
        }

        var sunX = viewW * 0.72;
        var sunY = viewH * 0.70;
        var sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, viewW * 0.36);
        sunGlow.addColorStop(0, 'rgba(255, 214, 138, 0.36)');
        sunGlow.addColorStop(0.45, 'rgba(240, 142, 75, 0.14)');
        sunGlow.addColorStop(1, 'rgba(240, 142, 75, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, viewW, viewH);

        var seaTopY = viewH * 0.71;
        ctx.fillStyle = '#132238';
        ctx.fillRect(0, seaTopY, viewW, viewH - seaTopY);

        ctx.strokeStyle = 'rgba(247, 182, 109, 0.24)';
        ctx.lineWidth = 1.5;
        for (var sh = 0; sh < 6; sh++) {
          var sy = seaTopY + 6 + sh * 6.5;
          var wSpan = 74 - sh * 8;
          var drift = Math.sin(worldClockSec * 1.3 + sh * 1.4) * 10;
          ctx.beginPath();
          ctx.moveTo(sunX - wSpan + drift, sy);
          ctx.lineTo(sunX + wSpan + drift, sy);
          ctx.stroke();
        }

        var midSpan = Math.max(2250, Math.round(viewW * 2.85));
        var midShift = -((camera.x * 0.09 * ppm) % midSpan);
        if (midShift > 0) midShift -= midSpan;
        var ridgeBaseY = viewH * 0.76;

        for (var mt = -1; mt <= 1; mt++) {
          var mx = midShift + mt * midSpan;
          ctx.fillStyle = '#161e31';
          ctx.beginPath();
          ctx.moveTo(mx - 20, viewH);
          ctx.lineTo(mx - 20, ridgeBaseY - 8);
          ctx.quadraticCurveTo(mx + midSpan * 0.11, ridgeBaseY - 46, mx + midSpan * 0.22, ridgeBaseY - 14);
          ctx.quadraticCurveTo(mx + midSpan * 0.36, ridgeBaseY - 4, mx + midSpan * 0.48, ridgeBaseY - 22);
          ctx.quadraticCurveTo(mx + midSpan * 0.62, ridgeBaseY - 2, mx + midSpan * 0.74, ridgeBaseY - 10);
          ctx.quadraticCurveTo(mx + midSpan * 0.86, ridgeBaseY - 24, mx + midSpan + 20, ridgeBaseY - 8);
          ctx.lineTo(mx + midSpan + 20, viewH);
          ctx.closePath();
          ctx.fill();

          drawTvTower(mx + midSpan * 0.11, ridgeBaseY - 34, 134, worldClockSec, false);

          var flameX = mx + midSpan * 0.46;
          drawFlameTower(flameX - 42, ridgeBaseY - 16, 32, 126, worldClockSec, false);
          drawFlameTower(flameX - 2,  ridgeBaseY - 16, 36, 150, worldClockSec + 1.1, false);
          drawFlameTower(flameX + 38, ridgeBaseY - 16, 30, 112, worldClockSec + 2.2, false);

          drawMaidenTower(mx + midSpan * 0.80, ridgeBaseY - 12, '#1b2032', 'rgba(255, 200, 138, 0.16)', 1.0);
        }
      }

      function drawBulvarBackdrop(ppm) {
        var skyGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.82);
        skyGrad.addColorStop(0.0,  '#2474cc');
        skyGrad.addColorStop(0.48, '#5eaee8');
        skyGrad.addColorStop(0.84, '#b8e2fa');
        skyGrad.addColorStop(1.0,  '#dff3ff');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        var sunX = viewW * 0.78;
        var sunY = viewH * 0.22;
        var sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 92);
        sunGlow.addColorStop(0, 'rgba(255, 250, 220, 0.92)');
        sunGlow.addColorStop(0.35, 'rgba(255, 240, 185, 0.35)');
        sunGlow.addColorStop(1, 'rgba(255, 240, 185, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 92, 0, Math.PI * 2);
        ctx.fill();

        var cloudSpan = Math.max(1200, viewW * 1.6);
        var cloudShift = -((camera.x * 0.04 * ppm + worldClockSec * (windState.phase === 'GUST' ? 42 : 10)) % cloudSpan);
        if (cloudShift > 0) cloudShift -= cloudSpan;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        for (var ct = -1; ct <= 1; ct++) {
          var cx = cloudShift + ct * cloudSpan;
          ctx.beginPath();
          ctx.ellipse(cx + 180, viewH * 0.18, 56, 15, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 640, viewH * 0.25, 68, 16, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 980, viewH * 0.15, 52, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        var seaTopY = viewH * 0.67;
        var seaGrad = ctx.createLinearGradient(0, seaTopY, 0, viewH);
        seaGrad.addColorStop(0, '#1e7fb8');
        seaGrad.addColorStop(0.5, '#156294');
        seaGrad.addColorStop(1, '#0e456b');
        ctx.fillStyle = seaGrad;
        ctx.fillRect(0, seaTopY, viewW, viewH - seaTopY);

        ctx.strokeStyle = 'rgba(225, 246, 255, 0.36)';
        ctx.lineWidth = 1.5;
        for (var wv = 0; wv < 9; wv++) {
          var wy = seaTopY + 8 + wv * 7.5;
          var wxOff = ((wv * 137 - camera.x * 4.5 + Math.sin(worldClockSec * 2 + wv) * 14) % (viewW + 120) + (viewW + 120)) % (viewW + 120) - 60;
          ctx.beginPath();
          ctx.moveTo(wxOff, wy);
          ctx.lineTo(wxOff + 42 - wv * 2, wy);
          ctx.stroke();
        }

        var midSpan = Math.max(2250, Math.round(viewW * 2.85));
        var midShift = -((camera.x * 0.085 * ppm) % midSpan);
        if (midShift > 0) midShift -= midSpan;
        var shoreY = seaTopY + 6;

        for (var mt = -1; mt <= 1; mt++) {
          var mx = midShift + mt * midSpan;
          ctx.fillStyle = '#97a7ba';
          ctx.fillRect(mx - 20, shoreY - 4, midSpan + 40, 12);

          drawBakuEyeWheel(mx + midSpan * 0.14, shoreY, 54);

          var flX = mx + midSpan * 0.47;
          ctx.fillStyle = '#7391b0';
          ctx.beginPath();
          ctx.moveTo(flX - 160, shoreY);
          ctx.quadraticCurveTo(flX, shoreY - 34, flX + 170, shoreY);
          ctx.closePath();
          ctx.fill();
          drawFlameTower(flX - 38, shoreY - 18, 28, 108, worldClockSec, true);
          drawFlameTower(flX - 2,  shoreY - 18, 32, 128, worldClockSec, true);
          drawFlameTower(flX + 34, shoreY - 18, 26, 96,  worldClockSec, true);

          var qzX = mx + midSpan * 0.80;
          drawTvTower(qzX - 90, shoreY - 6, 110, worldClockSec, true);
          drawMaidenTower(qzX, shoreY, '#988875', 'rgba(242, 232, 214, 0.35)', 1.0);
        }
      }

      /**
       * MAP 3: İçərişəhər — Warm Golden Sandstone Old City, Fortress Walls,
       * Maiden Tower (Qız Qalası) & Shirvanshahs' Palace Dome.
       */
      function drawIceriseherBackdrop(ppm) {
        var skyGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.86);
        skyGrad.addColorStop(0.0,  '#472e28');
        skyGrad.addColorStop(0.36, '#8c533c');
        skyGrad.addColorStop(0.72, '#d48d57');
        skyGrad.addColorStop(1.0,  '#f5d093');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        var sunX = viewW * 0.68;
        var sunY = viewH * 0.42;
        var glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, viewW * 0.34);
        glow.addColorStop(0, 'rgba(255, 232, 174, 0.42)');
        glow.addColorStop(1, 'rgba(255, 200, 125, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, viewW, viewH);

        // Wide Old City Fortress Skyline (~2.8x screen width)
        var midSpan = Math.max(2200, Math.round(viewW * 2.8));
        var midShift = -((camera.x * 0.095 * ppm) % midSpan);
        if (midShift > 0) midShift -= midSpan;
        var wallBaseY = viewH * 0.78;

        for (var mt = -1; mt <= 1; mt++) {
          var mx = midShift + mt * midSpan;

          // Medieval Crenelated Baku Fortress Walls (Qala divarları)
          ctx.fillStyle = '#6f4c38';
          ctx.fillRect(mx - 20, wallBaseY - 46, midSpan + 40, viewH - wallBaseY + 60);

          // Battlement merlons along wall top
          ctx.fillStyle = '#634230';
          for (var mb = 0; mb < midSpan; mb += 28) {
            ctx.fillRect(mx + mb, wallBaseY - 56, 16, 12);
          }

          // Landmark 1 (~18%): Prominent Maiden Tower (Qız Qalası)
          drawMaidenTower(mx + midSpan * 0.18, wallBaseY - 40, '#8a6247', 'rgba(248, 222, 178, 0.32)', 1.42);

          // Landmark 2 (~52%): Shirvanshahs' Palace Dome & Minaret
          var palX = mx + midSpan * 0.52;
          ctx.fillStyle = '#7e5840';
          ctx.fillRect(palX - 56, wallBaseY - 78, 112, 34);
          // Pointed eastern dome
          ctx.beginPath();
          ctx.moveTo(palX - 24, wallBaseY - 78);
          ctx.quadraticCurveTo(palX, wallBaseY - 122, palX + 24, wallBaseY - 78);
          ctx.closePath();
          ctx.fill();
          // Slender stone minaret
          ctx.fillRect(palX + 64, wallBaseY - 128, 12, 84);
          ctx.fillRect(palX + 61, wallBaseY - 110, 18, 6);

          // Landmark 3 (~82%): Double Fortress Gate Bastions (Qoşa Qala Qapısı)
          var gateX = mx + midSpan * 0.82;
          ctx.fillStyle = '#79543d';
          ctx.fillRect(gateX - 54, wallBaseY - 82, 30, 40);
          ctx.fillRect(gateX + 24, wallBaseY - 82, 30, 40);
          ctx.fillRect(gateX - 24, wallBaseY - 70, 48, 28);
          // Pointed arch silhouette
          ctx.fillStyle = '#3b241b';
          ctx.beginPath();
          ctx.arc(gateX, wallBaseY - 42, 16, Math.PI, 0, false);
          ctx.fill();
        }
      }

      /**
       * MAP 4: Qobustan — Dramatic Desert Rock Canyon, Prehistoric Petroglyphs & Mud Volcanoes.
       */
      function drawQobustanBackdrop(ppm) {
        var skyGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.85);
        skyGrad.addColorStop(0.0,  '#52251d');
        skyGrad.addColorStop(0.42, '#a84f32');
        skyGrad.addColorStop(0.78, '#df8d52');
        skyGrad.addColorStop(1.0,  '#f3c78a');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        // Desert Sun
        var sunX = viewW * 0.28;
        var sunY = viewH * 0.28;
        var sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 110);
        sunGlow.addColorStop(0, 'rgba(255, 236, 178, 0.82)');
        sunGlow.addColorStop(0.45, 'rgba(255, 166, 94, 0.24)');
        sunGlow.addColorStop(1, 'rgba(255, 166, 94, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
        ctx.fill();

        // Far Canyon Mesas (0.04x parallax)
        var farSpan = Math.max(1600, viewW * 2.2);
        var farShift = -((camera.x * 0.04 * ppm) % farSpan);
        if (farShift > 0) farShift -= farSpan;
        var horizonY = viewH * 0.72;
        ctx.fillStyle = '#733b2a';
        for (var ft = -1; ft <= 1; ft++) {
          var fx = farShift + ft * farSpan;
          ctx.beginPath();
          ctx.moveTo(fx - 20, viewH);
          ctx.lineTo(fx - 20, horizonY);
          ctx.lineTo(fx + farSpan * 0.14, horizonY - 58);
          ctx.lineTo(fx + farSpan * 0.28, horizonY - 56);
          ctx.lineTo(fx + farSpan * 0.36, horizonY - 8);
          ctx.lineTo(fx + farSpan * 0.56, horizonY - 12);
          ctx.lineTo(fx + farSpan * 0.65, horizonY - 72);
          ctx.lineTo(fx + farSpan * 0.80, horizonY - 68);
          ctx.lineTo(fx + farSpan * 0.90, horizonY - 6);
          ctx.lineTo(fx + farSpan + 20, horizonY);
          ctx.lineTo(fx + farSpan + 20, viewH);
          ctx.closePath();
          ctx.fill();
        }

        // Mid Layer: Qobustan Mud Volcano Cones & Sandstone Boulders with Petroglyph Art
        var midSpan = Math.max(2200, Math.round(viewW * 2.8));
        var midShift = -((camera.x * 0.10 * ppm) % midSpan);
        if (midShift > 0) midShift -= midSpan;
        var baseY = viewH * 0.79;

        for (var mt = -1; mt <= 1; mt++) {
          var mx = midShift + mt * midSpan;

          // Desert floor ridge
          ctx.fillStyle = '#573123';
          ctx.fillRect(mx - 20, baseY - 10, midSpan + 40, viewH - baseY + 30);

          // Mud Volcano Cone 1 (~24%) with gentle bubbling mud puff
          var mv1 = mx + midSpan * 0.24;
          ctx.fillStyle = '#62564e';
          ctx.beginPath();
          ctx.moveTo(mv1 - 78, baseY);
          ctx.lineTo(mv1 - 14, baseY - 66);
          ctx.lineTo(mv1 + 14, baseY - 66);
          ctx.lineTo(mv1 + 78, baseY);
          ctx.closePath();
          ctx.fill();
          var puff = (worldClockSec * 0.7) % 1;
          ctx.fillStyle = 'rgba(130, 118, 108, ' + (0.45 * (1 - puff)).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(mv1, baseY - 68 - puff * 26, 6 + puff * 12, 0, Math.PI * 2);
          ctx.fill();

          // Giant Petroglyph Canyon Boulder (~56%) with stylized Qobustan rock-art Yallı dancers
          var rockX = mx + midSpan * 0.56;
          ctx.fillStyle = '#5e3424';
          ctx.beginPath();
          ctx.moveTo(rockX - 74, baseY);
          ctx.lineTo(rockX - 62, baseY - 78);
          ctx.lineTo(rockX + 54, baseY - 86);
          ctx.lineTo(rockX + 78, baseY);
          ctx.closePath();
          ctx.fill();

          // Etched warm ochre petroglyph figures (Yallı dance & reed boat!)
          ctx.strokeStyle = 'rgba(245, 206, 152, 0.42)';
          ctx.lineWidth = 2;
          for (var fig = -1; fig <= 1; fig++) {
            var fx2 = rockX + fig * 20;
            var fy2 = baseY - 46;
            ctx.beginPath();
            ctx.arc(fx2, fy2 - 14, 3.5, 0, Math.PI * 2); // Head
            ctx.moveTo(fx2, fy2 - 10);
            ctx.lineTo(fx2, fy2 + 4); // Torso
            ctx.moveTo(fx2 - 9, fy2 - 5);
            ctx.lineTo(fx2 + 9, fy2 - 5); // Linked Yallı arms
            ctx.moveTo(fx2, fy2 + 4);
            ctx.lineTo(fx2 - 6, fy2 + 16);
            ctx.moveTo(fx2, fy2 + 4);
            ctx.lineTo(fx2 + 6, fy2 + 16);
            ctx.stroke();
          }

          // Mud Volcano Cone 2 (~84%)
          var mv2 = mx + midSpan * 0.84;
          ctx.fillStyle = '#5a5049';
          ctx.beginPath();
          ctx.moveTo(mv2 - 64, baseY);
          ctx.lineTo(mv2 - 10, baseY - 52);
          ctx.lineTo(mv2 + 10, baseY - 52);
          ctx.lineTo(mv2 + 64, baseY);
          ctx.closePath();
          ctx.fill();
        }
      }

      function drawNearMapProps(ppm, leftWorld, rightWorld) {
        var m = activeConfig.mapId;

        if (m === 'dagustu_park') {
          var treeStep = 14;
          var firstTree = Math.floor(leftWorld / treeStep) * treeStep;
          for (var tx = firstTree; tx <= rightWorld; tx += treeStep) {
            var seed = hash01(tx * 3.17);
            if (seed < 0.24) continue;
            var wx = tx + (seed - 0.5) * 5.5;
            var sx = worldToScreenX(wx, ppm);
            var sy = worldToScreenY(terrainHeight(wx), ppm);
            var scaleH = (1.35 + hash01(tx * 9.7) * 0.85) * ppm;

            if (seed < 0.64) {
              var cW = scaleH * 0.20;
              ctx.fillStyle = '#16232e';
              ctx.fillRect(sx - cW * 0.16, sy - scaleH * 0.18, cW * 0.32, scaleH * 0.18 + 6);
              ctx.fillStyle = '#192a36';
              ctx.beginPath();
              ctx.moveTo(sx, sy - scaleH);
              ctx.quadraticCurveTo(sx + cW * 1.15, sy - scaleH * 0.42, sx + cW * 0.55, sy - scaleH * 0.14);
              ctx.lineTo(sx - cW * 0.55, sy - scaleH * 0.14);
              ctx.quadraticCurveTo(sx - cW * 1.15, sy - scaleH * 0.42, sx, sy - scaleH);
              ctx.fill();
            } else {
              ctx.strokeStyle = '#20262e';
              ctx.lineWidth = Math.max(2, ppm * 0.07);
              ctx.beginPath();
              ctx.moveTo(sx, sy + 6);
              ctx.lineTo(sx + scaleH * 0.04, sy - scaleH * 0.62);
              ctx.stroke();
              ctx.fillStyle = '#1b2d38';
              ctx.beginPath();
              ctx.ellipse(sx + scaleH * 0.04, sy - scaleH * 0.68, scaleH * 0.36, scaleH * 0.17, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          var lampStep = 45;
          var firstLamp = Math.max(15, Math.ceil(leftWorld / lampStep) * lampStep);
          for (var lxW = firstLamp; lxW <= rightWorld; lxW += lampStep) {
            if (lxW % 100 === 0) continue;
            var lsx = worldToScreenX(lxW, ppm);
            var lsy = worldToScreenY(terrainHeight(lxW), ppm);
            var poleH = ppm * 2.25;
            ctx.strokeStyle = '#222a35';
            ctx.lineWidth = Math.max(2, ppm * 0.055);
            ctx.beginPath();
            ctx.moveTo(lsx, lsy + 5);
            ctx.lineTo(lsx, lsy - poleH);
            ctx.quadraticCurveTo(lsx, lsy - poleH - ppm * 0.26, lsx + ppm * 0.34, lsy - poleH - ppm * 0.18);
            ctx.stroke();
            var bx = lsx + ppm * 0.34;
            var by = lsy - poleH - ppm * 0.14;
            ctx.fillStyle = '#ffe59e';
            ctx.beginPath();
            ctx.arc(bx, by, Math.max(2.4, ppm * 0.075), 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (m === 'baku_bulvar') {
          var windLean = windState.strength * 0.34;
          var palmStep = 18;
          var firstPalm = Math.floor(leftWorld / palmStep) * palmStep;
          for (var px = firstPalm; px <= rightWorld; px += palmStep) {
            var pSeed = hash01(px * 4.31);
            if (pSeed < 0.25) continue;
            var pwx = px + (pSeed - 0.5) * 6.0;
            var psx = worldToScreenX(pwx, ppm);
            var psy = worldToScreenY(terrainHeight(pwx), ppm);
            var pH = (1.65 + hash01(px * 8.1) * 0.65) * ppm;
            var sway = (windLean + Math.sin(worldClockSec * 4.2 + px) * (0.04 + Math.abs(windLean) * 0.16)) * pH;
            var topX = psx + sway;
            var topY = psy - pH;

            ctx.strokeStyle = '#6f5a46';
            ctx.lineWidth = Math.max(3, ppm * 0.10);
            ctx.beginPath();
            ctx.moveTo(psx, psy + 6);
            ctx.quadraticCurveTo(psx + sway * 0.35, psy - pH * 0.55, topX, topY);
            ctx.stroke();

            ctx.strokeStyle = '#2d6a4f';
            ctx.lineWidth = Math.max(2.2, ppm * 0.075);
            for (var fr = -2; fr <= 2; fr++) {
              var ang = -Math.PI * 0.5 + fr * 0.52 + windLean * 0.7;
              var fLen = pH * 0.42;
              var ex = topX + Math.cos(ang) * fLen;
              var ey = topY + Math.sin(ang) * fLen * 0.65 + fLen * 0.25;
              ctx.beginPath();
              ctx.moveTo(topX, topY);
              ctx.quadraticCurveTo((topX + ex) * 0.5, topY - fLen * 0.22, ex, ey);
              ctx.stroke();
            }
          }
        } else if (m === 'iceriseher') {
          // Old City sandstone house facades with wooden Baku bay balconies & warm wall lanterns
          var houseStep = 22;
          var firstHouse = Math.floor(leftWorld / houseStep) * houseStep;
          for (var hx = firstHouse; hx <= rightWorld; hx += houseStep) {
            var hSeed = hash01(hx * 5.13);
            if (hSeed < 0.22) continue;
            var hsx = worldToScreenX(hx, ppm);
            var hsy = worldToScreenY(terrainHeight(hx), ppm);
            var bW = ppm * (2.6 + hSeed * 1.4);
            var bH = ppm * (2.2 + hash01(hx * 2.9) * 1.3);

            ctx.fillStyle = '#9c7858';
            ctx.strokeStyle = '#664a34';
            ctx.lineWidth = 1.5;
            ctx.fillRect(hsx - bW * 0.5, hsy - bH, bW, bH + 10);
            ctx.strokeRect(hsx - bW * 0.5, hsy - bH, bW, bH + 10);

            // Traditional carved wooden Baku balcony (şəbəkə)
            ctx.fillStyle = '#523424';
            ctx.fillRect(hsx - bW * 0.34, hsy - bH * 0.72, bW * 0.68, bH * 0.28);
            ctx.fillStyle = 'rgba(255, 214, 130, 0.55)';
            ctx.fillRect(hsx - bW * 0.24, hsy - bH * 0.66, bW * 0.18, bH * 0.16);
            ctx.fillRect(hsx + bW * 0.06, hsy - bH * 0.66, bW * 0.18, bH * 0.16);
          }
        } else if (m === 'qobustan') {
          // Jagged desert boulders & dry scrub shrubs behind road
          var rockStep = 19;
          var firstRock = Math.floor(leftWorld / rockStep) * rockStep;
          for (var rx = firstRock; rx <= rightWorld; rx += rockStep) {
            var rSeed = hash01(rx * 6.41);
            if (rSeed < 0.30) continue;
            var rsx = worldToScreenX(rx, ppm);
            var rsy = worldToScreenY(terrainHeight(rx), ppm);
            var rW = ppm * (0.9 + rSeed * 1.1);
            var rH = ppm * (0.7 + hash01(rx * 3.7) * 0.9);
            ctx.fillStyle = '#6e422e';
            ctx.beginPath();
            ctx.moveTo(rsx - rW * 0.6, rsy + 6);
            ctx.lineTo(rsx - rW * 0.35, rsy - rH);
            ctx.lineTo(rsx + rW * 0.28, rsy - rH * 0.85);
            ctx.lineTo(rsx + rW * 0.65, rsy + 6);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      function drawTerrainAndMarkers(ppm) {
        var m = activeConfig.mapId;
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 2.0;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 2.0;
        var sampleDx = Math.max(0.22, 3.0 / ppm);

        // 1. Near props behind road
        drawNearMapProps(ppm, leftWorld, rightWorld);

        // 2. Distance markers strictly BEHIND road & car (starts at 100 m, no 0 m!)
        var firstTick = Math.max(25, Math.ceil(leftWorld / 25) * 25);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var mx = firstTick; mx <= rightWorld; mx += 25) {
          var sx = worldToScreenX(mx, ppm);
          var sy = worldToScreenY(terrainHeight(mx), ppm);

          if (mx >= 100 && mx % 100 === 0) {
            var postH = Math.max(34, ppm * 1.15);
            var signW = 56;
            var signH = 22;

            ctx.strokeStyle = m === 'baku_bulvar' ? '#607387' : '#8b949e';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 5);
            ctx.lineTo(sx, sy - postH);
            ctx.stroke();

            ctx.fillStyle = m === 'baku_bulvar' ? '#18344f' : (m === 'qobustan' ? '#3b2016' : '#1e2532');
            ctx.strokeStyle = m === 'baku_bulvar' ? '#79c0ff' : (m === 'qobustan' ? '#e07a5f' : '#8da0b8');
            ctx.lineWidth = 1.5;
            var boxX = sx - signW * 0.5;
            var boxY = sy - postH - signH;
            ctx.beginPath();
            ctx.rect(boxX, boxY, signW, signH);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#e6edf3';
            ctx.font = '700 11px system-ui, -apple-system, sans-serif';
            ctx.fillText(mx + ' m', sx, boxY + signH * 0.5 + 0.5);
          } else if (mx >= 25) {
            var bollardH = Math.max(8, ppm * 0.23);
            ctx.strokeStyle = m === 'baku_bulvar' ? 'rgba(235, 245, 255, 0.55)' : 'rgba(205, 188, 170, 0.38)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 2);
            ctx.lineTo(sx, sy - bollardH);
            ctx.stroke();
          }
        }

        // 3. Subsoil polygon fill per map theme
        ctx.beginPath();
        var started = false;
        for (var wx = leftWorld; wx <= rightWorld + sampleDx; wx += sampleDx) {
          var px = worldToScreenX(wx, ppm);
          var py = worldToScreenY(terrainHeight(wx), ppm);
          if (!started) { ctx.moveTo(px, py); started = true; }
          else { ctx.lineTo(px, py); }
        }
        ctx.lineTo(worldToScreenX(rightWorld + sampleDx, ppm), viewH + 20);
        ctx.lineTo(worldToScreenX(leftWorld, ppm), viewH + 20);
        ctx.closePath();

        var earthGrad = ctx.createLinearGradient(0, viewH * 0.35, 0, viewH);
        if (m === 'baku_bulvar') {
          earthGrad.addColorStop(0, '#c2ad8d');
          earthGrad.addColorStop(0.45, '#9d8768');
          earthGrad.addColorStop(1, '#6b5b44');
        } else if (m === 'iceriseher') {
          earthGrad.addColorStop(0, '#a67f5a');
          earthGrad.addColorStop(0.45, '#7c5b3e');
          earthGrad.addColorStop(1, '#4a3423');
        } else if (m === 'qobustan') {
          earthGrad.addColorStop(0, '#9e573b');
          earthGrad.addColorStop(0.45, '#733b27');
          earthGrad.addColorStop(1, '#422015');
        } else {
          earthGrad.addColorStop(0, '#594538');
          earthGrad.addColorStop(0.45, '#3e2f26');
          earthGrad.addColorStop(1, '#231a16');
        }
        ctx.fillStyle = earthGrad;
        ctx.fill();

        ctx.save();
        ctx.clip();
        var strataStep = 4;
        var firstStrata = Math.floor(leftWorld / strataStep) * strataStep;
        ctx.strokeStyle = 'rgba(20, 14, 10, 0.22)';
        ctx.lineWidth = 1.5;
        for (var stx = firstStrata; stx <= rightWorld; stx += strataStep) {
          var stScreenX = worldToScreenX(stx, ppm);
          var stTopY = worldToScreenY(terrainHeight(stx), ppm);
          ctx.beginPath();
          ctx.moveTo(stScreenX, stTopY + 10);
          ctx.lineTo(stScreenX - 18, viewH + 10);
          ctx.stroke();
        }
        ctx.restore();

        // 4. Foreground road surface strip
        var asphaltThick = Math.max(6, ppm * 0.22);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.strokeStyle = m === 'baku_bulvar'
          ? '#363d47'
          : (m === 'iceriseher' ? '#7d6e61' : (m === 'qobustan' ? '#5e3c2c' : '#1f232b'));
        ctx.lineWidth = asphaltThick;
        ctx.beginPath();
        var firstTop = true;
        for (var wx3 = leftWorld; wx3 <= rightWorld + sampleDx; wx3 += sampleDx) {
          var px3 = worldToScreenX(wx3, ppm);
          var py3 = worldToScreenY(terrainHeight(wx3), ppm) + asphaltThick * 0.38;
          if (firstTop) { ctx.moveTo(px3, py3); firstTop = false; }
          else { ctx.lineTo(px3, py3); }
        }
        ctx.stroke();

        // İçərişəhər: Stylized cobblestone block notches along the road strip
        if (m === 'iceriseher') {
          var stoneStep = 0.55;
          var firstStone = Math.floor(leftWorld / stoneStep) * stoneStep;
          ctx.fillStyle = '#c4ae95';
          ctx.strokeStyle = '#4a3b2f';
          ctx.lineWidth = 1;
          for (var cx = firstStone; cx <= rightWorld; cx += stoneStep) {
            var csx = worldToScreenX(cx, ppm);
            var csy = worldToScreenY(terrainHeight(cx), ppm) + 2;
            ctx.fillRect(csx - ppm * 0.20, csy, ppm * 0.40, Math.max(4, ppm * 0.14));
            ctx.strokeRect(csx - ppm * 0.20, csy, ppm * 0.40, Math.max(4, ppm * 0.14));
          }
        }

        // Bakı Bulvarı: Yellow-Black "Yatmış polis" Speed Bumps & Seaside Jump Ramp markings!
        if (m === 'baku_bulvar') {
          var firstSeg = Math.max(0, Math.floor(leftWorld / BULVAR_PERIOD));
          var lastSeg = Math.ceil(rightWorld / BULVAR_PERIOD);
          for (var seg = firstSeg; seg <= lastSeg; seg++) {
            var segStart = seg * BULVAR_PERIOD;

            // Draw yellow-black Yatmış polis stripes
            var bumpC = segStart + 72 + hash01(seg * 13.7 + 1.1) * 20;
            if (bumpC + 2 >= leftWorld && bumpC - 2 <= rightWorld) {
              for (var bs = -1.15; bs <= 1.15; bs += 0.38) {
                var bx1 = bumpC + bs;
                var bx2 = bx1 + 0.20;
                ctx.strokeStyle = (Math.round((bs + 2) * 3) % 2 === 0) ? '#ffd000' : '#14171c';
                ctx.lineWidth = Math.max(5, ppm * 0.18);
                ctx.beginPath();
                ctx.moveTo(worldToScreenX(bx1, ppm), worldToScreenY(terrainHeight(bx1), ppm) + 1);
                ctx.lineTo(worldToScreenX(bx2, ppm), worldToScreenY(terrainHeight(bx2), ppm) + 1);
                ctx.stroke();
              }
            }

            // Draw stylized seaside timber/chevron launch ramp accent
            var rampC = segStart + 168 + hash01(seg * 23.1 + 4.3) * 24;
            var rStart = rampC - 4.4;
            var rLip = rampC + 0.5;
            if (rLip + 2 >= leftWorld && rStart - 2 <= rightWorld) {
              ctx.strokeStyle = '#ff9f43';
              ctx.lineWidth = Math.max(4, ppm * 0.14);
              ctx.beginPath();
              var rFirst = true;
              for (var rx = rStart; rx <= rLip; rx += 0.3) {
                var rsx = worldToScreenX(rx, ppm);
                var rsy = worldToScreenY(terrainHeight(rx), ppm) + 1;
                if (rFirst) { ctx.moveTo(rsx, rsy); rFirst = false; }
                else { ctx.lineTo(rsx, rsy); }
              }
              ctx.stroke();
            }
          }
        }

        // Qobustan: Darker Palçıq (Mud) Patches with glossy wet highlight & bubbles
        if (m === 'qobustan') {
          var mudPeriod = 112.0;
          var mFirstSeg = Math.max(0, Math.floor(leftWorld / mudPeriod));
          var mLastSeg = Math.ceil(rightWorld / mudPeriod);
          for (var ms = mFirstSeg; ms <= mLastSeg; ms++) {
            var mStart = ms * mudPeriod + 58 + hash01(ms * 17.3 + 2.7) * 26;
            var mLen = 13.5 + hash01(ms * 31.1) * 4.5;
            var mEnd = mStart + mLen;
            if (mEnd < leftWorld || mStart > rightWorld) continue;

            ctx.strokeStyle = '#2d1c14';
            ctx.lineWidth = Math.max(9, ppm * 0.30);
            ctx.beginPath();
            var mFirst = true;
            for (var mx2 = mStart; mx2 <= mEnd; mx2 += 0.35) {
              var msx = worldToScreenX(mx2, ppm);
              var msy = worldToScreenY(terrainHeight(mx2), ppm) + 3;
              if (mFirst) { ctx.moveTo(msx, msy); mFirst = false; }
              else { ctx.lineTo(msx, msy); }
            }
            ctx.stroke();

            // Subtle wet mud specular bubbles
            ctx.fillStyle = 'rgba(138, 102, 82, 0.55)';
            for (var mb = mStart + 1.5; mb < mEnd - 1.5; mb += 2.6) {
              var bPulse = 1.6 + Math.abs(Math.sin(worldClockSec * 2.8 + mb)) * 2.2;
              ctx.beginPath();
              ctx.arc(worldToScreenX(mb, ppm), worldToScreenY(terrainHeight(mb), ppm) + 1, bPulse, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Crisp top surface edge line
        ctx.strokeStyle = m === 'baku_bulvar'
          ? '#d9e3ed'
          : (m === 'iceriseher' ? '#e8d4bc' : (m === 'qobustan' ? '#d49a74' : '#a6968e'));
        ctx.lineWidth = 2;
        ctx.beginPath();
        var firstEdge = true;
        for (var wx4 = leftWorld; wx4 <= rightWorld + sampleDx; wx4 += sampleDx) {
          var px4 = worldToScreenX(wx4, ppm);
          var py4 = worldToScreenY(terrainHeight(wx4), ppm);
          if (firstEdge) { ctx.moveTo(px4, py4); firstEdge = false; }
          else { ctx.lineTo(px4, py4); }
        }
        ctx.stroke();
      }

      function drawArmuduGlass(sx, sy, ppm, phase) {
        var h = Math.max(28, 0.92 * ppm);
        var w = h * 0.62;

        // Warm golden halo glow
        var pulse = 0.88 + 0.12 * Math.sin(worldClockSec * 4.5 + phase);
        var glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, h * 0.95 * pulse);
        glow.addColorStop(0, 'rgba(255, 214, 92, 0.56)');
        glow.addColorStop(0.55, 'rgba(255, 158, 44, 0.22)');
        glow.addColorStop(1, 'rgba(255, 145, 38, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sx, sy, h * 0.95 * pulse, 0, Math.PI * 2);
        ctx.fill();

        var armuduImg = getSprite('pickup_armudu');
        if (armuduImg) {
          var size = Math.max(30, 1.04 * ppm);
          ctx.drawImage(armuduImg, sx - size * 0.5, sy - size * 0.5, size, size);
          return;
        }

        // Procedural fallback while decoding
        ctx.save();
        ctx.translate(sx, sy);

        ctx.strokeStyle = 'rgba(255, 248, 225, 0.72)';
        ctx.lineWidth = 1.5;
        for (var st = -1; st <= 1; st += 2) {
          var sway = Math.sin(worldClockSec * 5 + phase + st) * 3;
          ctx.beginPath();
          ctx.moveTo(st * w * 0.16, -h * 0.54);
          ctx.quadraticCurveTo(st * w * 0.16 + sway, -h * 0.74, st * w * 0.12 - sway * 0.5, -h * 0.94);
          ctx.stroke();
        }

        ctx.fillStyle = '#edf2f7';
        ctx.strokeStyle = '#9aa5b4';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, h * 0.44, w * 0.68, h * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-w * 0.30, h * 0.40);
        ctx.bezierCurveTo(-w * 0.56, h * 0.18, -w * 0.22, -h * 0.08, -w * 0.40, -h * 0.44);
        ctx.lineTo(w * 0.40, -h * 0.44);
        ctx.bezierCurveTo(w * 0.22, -h * 0.08, w * 0.56, h * 0.18, w * 0.30, h * 0.40);
        ctx.closePath();

        var teaGrad = ctx.createLinearGradient(0, -h * 0.44, 0, h * 0.40);
        teaGrad.addColorStop(0.0, 'rgba(255, 245, 224, 0.55)');
        teaGrad.addColorStop(0.24, '#e67e22');
        teaGrad.addColorStop(0.65, '#b83214');
        teaGrad.addColorStop(1.0, '#6e1608');
        ctx.fillStyle = teaGrad;
        ctx.fill();

        ctx.strokeStyle = '#fff3d1';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.restore();
      }

      function drawPickups(ppm) {
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 2.0;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 2.0;
        var coinImg = getSprite('pickup_coin');
        var fuelImg = getSprite('pickup_fuel');

        // 1. Golden Coins — strictly clamped to roadScreenY - 26px so NEVER underground!
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var c = 0; c < coins.length; c++) {
          var coin = coins[c];
          if (coin.collected || coin.x < leftWorld || coin.x > rightWorld) continue;

          var bob = Math.sin(worldClockSec * 3.8 + coin.phase) * 0.05;
          var sx = worldToScreenX(coin.x, ppm);
          var rawSy = worldToScreenY(coin.y + bob, ppm);
          var roadSy = worldToScreenY(terrainSafePeak(coin.x, 0.45), ppm);
          var sy = Math.min(rawSy, roadSy - 26);

          var baseR = coin.value === 100 ? 0.36 : (coin.value === 25 ? 0.31 : 0.27);
          var rPx = Math.max(10, baseR * ppm);

          if (coinImg) {
            // Subtle sparkle glow behind coin sprite
            var spPulse = 0.72 + 0.28 * Math.sin(worldClockSec * 5.2 + coin.phase);
            var cGlow = ctx.createRadialGradient(sx, sy, 1, sx, sy, rPx * 1.45);
            cGlow.addColorStop(0, 'rgba(255, 226, 110, ' + (0.34 * spPulse).toFixed(3) + ')');
            cGlow.addColorStop(1, 'rgba(255, 210, 60, 0)');
            ctx.fillStyle = cGlow;
            ctx.beginPath();
            ctx.arc(sx, sy, rPx * 1.45, 0, Math.PI * 2);
            ctx.fill();

            var dPx = rPx * 2.15;
            ctx.drawImage(coinImg, sx - dPx * 0.5, sy - dPx * 0.5, dPx, dPx);

            if (coin.value >= 25) {
              ctx.font = '900 9px system-ui, -apple-system, sans-serif';
              ctx.strokeStyle = 'rgba(15, 20, 30, 0.85)';
              ctx.lineWidth = 2.5;
              ctx.strokeText(String(coin.value), sx, sy + rPx * 0.95);
              ctx.fillStyle = '#ffe58f';
              ctx.fillText(String(coin.value), sx, sy + rPx * 0.95);
            }
          } else {
            ctx.fillStyle = coin.value === 100 ? '#ffbe2e' : (coin.value === 25 ? '#f7b731' : '#e6a825');
            ctx.strokeStyle = '#fff0b3';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = 'rgba(138, 83, 0, 0.45)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(sx, sy, rPx * 0.74, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#4a2c00';
            var fontPx = Math.max(8, Math.round(rPx * (coin.value === 100 ? 0.72 : 0.85)));
            ctx.font = '800 ' + fontPx + 'px system-ui, -apple-system, sans-serif';
            ctx.fillText(String(coin.value), sx, sy + 0.5);
          }
        }

        // 2. Red Fuel Canisters
        for (var f = 0; f < fuelCanisters.length; f++) {
          var can = fuelCanisters[f];
          if (can.collected || can.x < leftWorld || can.x > rightWorld) continue;

          var fBob = Math.sin(worldClockSec * 3.2 + can.phase) * 0.06;
          var fsx = worldToScreenX(can.x, ppm);
          var fsy = Math.min(
            worldToScreenY(can.y + fBob, ppm),
            worldToScreenY(terrainSafePeak(can.x, 0.4), ppm) - 24
          );
          var cw = Math.max(16, 0.54 * ppm);
          var ch = Math.max(22, 0.72 * ppm);

          var fPulse = 0.84 + 0.16 * Math.sin(worldClockSec * 4.4 + can.phase);
          var canGlow = ctx.createRadialGradient(fsx, fsy, 2, fsx, fsy, ch * 1.15 * fPulse);
          canGlow.addColorStop(0, 'rgba(255, 82, 82, 0.42)');
          canGlow.addColorStop(1, 'rgba(255, 82, 82, 0)');
          ctx.fillStyle = canGlow;
          ctx.beginPath();
          ctx.arc(fsx, fsy, ch * 1.15 * fPulse, 0, Math.PI * 2);
          ctx.fill();

          if (fuelImg) {
            var fSize = Math.max(28, 0.98 * ppm);
            ctx.drawImage(fuelImg, fsx - fSize * 0.5, fsy - fSize * 0.5, fSize, fSize);
          } else {
            ctx.save();
            ctx.translate(fsx, fsy);

            ctx.fillStyle = '#ffd166';
            ctx.fillRect(cw * 0.16, -ch * 0.64, cw * 0.22, ch * 0.18);
            ctx.strokeStyle = '#b71c1c';
            ctx.lineWidth = Math.max(2, cw * 0.12);
            ctx.beginPath();
            ctx.moveTo(-cw * 0.30, -ch * 0.48);
            ctx.lineTo(-cw * 0.30, -ch * 0.60);
            ctx.lineTo(cw * 0.06, -ch * 0.60);
            ctx.lineTo(cw * 0.06, -ch * 0.48);
            ctx.stroke();

            ctx.fillStyle = '#e53935';
            ctx.strokeStyle = '#ffcdd2';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.rect(-cw * 0.5, -ch * 0.48, cw, ch * 0.96);
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = 'rgba(115, 16, 16, 0.55)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-cw * 0.32, -ch * 0.28);
            ctx.lineTo(cw * 0.32, ch * 0.28);
            ctx.moveTo(cw * 0.32, -ch * 0.28);
            ctx.lineTo(-cw * 0.32, ch * 0.28);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, cw * 0.20, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // 3. Armudu Çay Turbo Pickups
        for (var a = 0; a < armuduPickups.length; a++) {
          var tea = armuduPickups[a];
          if (tea.collected || tea.x < leftWorld || tea.x > rightWorld) continue;
          var tBob = Math.sin(worldClockSec * 3.6 + tea.phase) * 0.07;
          drawArmuduGlass(
            worldToScreenX(tea.x, ppm),
            Math.min(
              worldToScreenY(tea.y + tBob, ppm),
              worldToScreenY(terrainSafePeak(tea.x, 0.4), ppm) - 24
            ),
            ppm,
            tea.phase
          );
        }
      }

      function drawParticles(ppm) {
        for (var d = 0; d < MAX_DUST; d++) {
          var p = dustPool[d];
          if (!p.active) continue;
          var lifeFrac = 1.0 - p.life / p.maxLife;
          if (p.kind === 1) {
            ctx.fillStyle = 'rgba(255, 200, 68, ' + (lifeFrac * 0.72).toFixed(3) + ')';
          } else if (p.kind === 2) {
            ctx.fillStyle = 'rgba(54, 34, 22, ' + (lifeFrac * 0.78).toFixed(3) + ')';
          } else {
            ctx.fillStyle = 'rgba(214, 194, 176, ' + (lifeFrac * 0.38).toFixed(3) + ')';
          }
          ctx.beginPath();
          ctx.arc(
            worldToScreenX(p.x, ppm),
            worldToScreenY(p.y, ppm),
            p.r * ppm,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      function drawSuspensionStrut(mxScreen, myScreen, wxScreen, wyScreen, loadRatio, ppm) {
        var dx = wxScreen - mxScreen;
        var dy = wyScreen - myScreen;
        var len = Math.hypot(dx, dy);
        if (len < 1) return;

        var ux = dx / len;
        var uy = dy / len;
        var px = -uy;
        var py = ux;

        ctx.strokeStyle = '#6e7785';
        ctx.lineWidth = Math.max(2.2, ppm * 0.075);
        ctx.beginPath();
        ctx.moveTo(mxScreen, myScreen);
        ctx.lineTo(wxScreen, wyScreen);
        ctx.stroke();

        ctx.strokeStyle = '#cfd6e0';
        ctx.lineWidth = Math.max(1.2, ppm * 0.038);
        ctx.beginPath();
        ctx.moveTo(mxScreen + ux * len * 0.45, myScreen + uy * len * 0.45);
        ctx.lineTo(wxScreen, wyScreen);
        ctx.stroke();

        var coils = 5;
        var coilAmp = Math.max(3.0, ppm * 0.105);
        var startT = 0.14;
        var endT = 0.84;

        ctx.strokeStyle = loadRatio > 0.85 ? '#ff7b3a' : '#e0a628';
        ctx.lineWidth = Math.max(1.6, ppm * 0.048);
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(mxScreen + ux * len * startT, myScreen + uy * len * startT);
        for (var c = 0; c < coils; c++) {
          var t = startT + ((c + 0.5) / coils) * (endT - startT);
          var side = (c % 2 === 0 ? 1 : -1) * coilAmp;
          ctx.lineTo(mxScreen + ux * len * t + px * side, myScreen + uy * len * t + py * side);
        }
        ctx.lineTo(mxScreen + ux * len * endT, myScreen + uy * len * endT);
        ctx.stroke();
      }

      function drawWheel(w, ppm) {
        var wheelR = activeConfig.stats.wheelRadius;
        var vid = activeConfig.vehicleId;
        var layout = VEHICLE_SPRITE_LAYOUTS[vid] || VEHICLE_SPRITE_LAYOUTS.vaz07;
        var wheelImg = getSprite(layout.wheelKey);
        var cx = worldToScreenX(w.wx, ppm);
        var cy = worldToScreenY(w.wy, ppm);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(w.rotation);

        if (wheelImg) {
          var dPx = wheelR * layout.wheelScale * ppm;
          ctx.drawImage(wheelImg, -dPx * 0.5, -dPx * 0.5, dPx, dPx);
          ctx.restore();
          return;
        }

        var isNiva = vid === 'niva4x4';
        var isMoped = vid === 'courier_moped';
        var rPx = wheelR * ppm;

        ctx.fillStyle = '#15181d';
        ctx.strokeStyle = isNiva ? '#464e5a' : '#383f4a';
        ctx.lineWidth = Math.max(1.5, ppm * 0.042);
        ctx.beginPath();
        ctx.arc(0, 0, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        var lugCount = isNiva ? 10 : 8;
        ctx.strokeStyle = isNiva ? '#5c6675' : '#4c5461';
        ctx.lineWidth = Math.max(1.4, ppm * (isNiva ? 0.056 : 0.04));
        for (var t = 0; t < lugCount; t++) {
          var ang = (t * Math.PI * 2) / lugCount;
          var cosT = Math.cos(ang);
          var sinT = Math.sin(ang);
          ctx.beginPath();
          ctx.moveTo(cosT * rPx * 0.80, sinT * rPx * 0.80);
          ctx.lineTo(cosT * rPx * 1.01, sinT * rPx * 1.01);
          ctx.stroke();
        }

        var rimR = rPx * (isNiva ? 0.50 : (isMoped ? 0.62 : 0.57));
        ctx.fillStyle = isMoped ? '#dce3ec' : (isNiva ? '#b8c3cf' : '#cdd5df');
        ctx.strokeStyle = '#5d6673';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, rimR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#313842';
        ctx.lineWidth = Math.max(1.5, ppm * 0.042);
        ctx.beginPath();
        ctx.moveTo(-rimR * 0.82, 0);
        ctx.lineTo(rimR * 0.82, 0);
        ctx.moveTo(0, -rimR * 0.82);
        ctx.lineTo(0, rimR * 0.82);
        ctx.stroke();

        ctx.fillStyle = '#1d222a';
        ctx.beginPath();
        ctx.arc(0, 0, rimR * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      /**
       * Tiny Azerbaijani AZ license plate badge rendered cleanly on each vehicle.
       */
      function drawTinyLicensePlate(xPx, yPx, ppm) {
        var pw = Math.max(18, ppm * 0.66);
        var ph = Math.max(7, ppm * 0.22);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#1b2028';
        ctx.lineWidth = 1;
        ctx.fillRect(xPx - pw * 0.5, yPx - ph * 0.5, pw, ph);
        ctx.strokeRect(xPx - pw * 0.5, yPx - ph * 0.5, pw, ph);

        // Tiny Azerbaijan tricolor left band
        var bandW = Math.max(2.5, pw * 0.14);
        ctx.fillStyle = '#00b5e2';
        ctx.fillRect(xPx - pw * 0.5 + 0.5, yPx - ph * 0.5 + 0.5, bandW, ph / 3);
        ctx.fillStyle = '#ef3340';
        ctx.fillRect(xPx - pw * 0.5 + 0.5, yPx - ph * 0.5 + ph / 3, bandW, ph / 3);
        ctx.fillStyle = '#509e2f';
        ctx.fillRect(xPx - pw * 0.5 + 0.5, yPx - ph * 0.5 + (2 * ph) / 3, bandW, ph / 3 - 0.5);

        ctx.fillStyle = '#11161d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 ' + Math.max(5.5, Math.round(ph * 0.68)) + 'px system-ui, sans-serif';
        ctx.fillText(activeConfig.licensePlate.slice(-3), xPx + bandW * 0.45, yPx + 0.5);
      }

      function drawHeadlightBeam(startX, startY, ppm, lx, ly) {
        if (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') return;
        var isBrightMap = activeConfig.mapId === 'baku_bulvar' || activeConfig.mapId === 'qobustan';
        var beamAlpha = isBrightMap ? 0.11 : 0.32;
        var beamGrad = ctx.createLinearGradient(lx(startX), ly(startY), lx(startX + 4.5), ly(startY - 0.35));
        beamGrad.addColorStop(0, 'rgba(255, 232, 166, ' + beamAlpha + ')');
        beamGrad.addColorStop(0.55, 'rgba(255, 222, 140, ' + (beamAlpha * 0.35).toFixed(3) + ')');
        beamGrad.addColorStop(1, 'rgba(255, 215, 125, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(lx(startX), ly(startY + 0.08));
        ctx.lineTo(lx(startX + 4.5), ly(startY + 0.72));
        ctx.lineTo(lx(startX + 4.5), ly(startY - 1.05));
        ctx.lineTo(lx(startX), ly(startY - 0.08));
        ctx.closePath();
        ctx.fill();
      }

      function drawVaz07Body(ppm, lx, ly) {
        drawHeadlightBeam(1.74, 0.12, ppm, lx, ly);

        var bodyGrad = ctx.createLinearGradient(0, ly(0.76), 0, ly(-0.22));
        if (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') {
          bodyGrad.addColorStop(0, '#9ba3ae');
          bodyGrad.addColorStop(1, '#757d88');
        } else {
          bodyGrad.addColorStop(0, '#f5f7fa');
          bodyGrad.addColorStop(0.62, '#e4eaf1');
          bodyGrad.addColorStop(1, '#c3ccd8');
        }
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = '#2d3440';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(lx(-1.72), ly(-0.14));
        ctx.lineTo(lx(-0.66), ly(-0.20));
        ctx.lineTo(lx(0.72),  ly(-0.20));
        ctx.lineTo(lx(1.72),  ly(-0.13));
        ctx.lineTo(lx(1.75),  ly(0.23));
        ctx.lineTo(lx(0.80),  ly(0.30));
        ctx.lineTo(lx(0.48),  ly(0.75));
        ctx.lineTo(lx(-0.78), ly(0.75));
        ctx.lineTo(lx(-1.08), ly(0.31));
        ctx.lineTo(lx(-1.71), ly(0.29));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#262c36';
        ctx.lineWidth = Math.max(2.2, ppm * 0.055);
        ctx.beginPath();
        ctx.moveTo(lx(-1.64), ly(0.03));
        ctx.lineTo(lx(1.64), ly(0.02));
        ctx.stroke();

        ctx.fillStyle = '#1b222c';
        ctx.beginPath();
        ctx.moveTo(lx(-0.98), ly(0.33));
        ctx.lineTo(lx(0.70),  ly(0.31));
        ctx.lineTo(lx(0.44),  ly(0.69));
        ctx.lineTo(lx(-0.74), ly(0.69));
        ctx.closePath();
        ctx.fill();

        var headX = -0.02 + vehicle.headBobX;
        var headY = 0.53 + vehicle.headBobY;
        ctx.fillStyle = '#374151';
        ctx.fillRect(lx(-0.15 + vehicle.headBobX * 0.35), ly(0.43), ppm * 0.23, ppm * 0.12);
        ctx.fillStyle = (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') ? '#e5534b' : '#d6b49c';
        ctx.beginPath();
        ctx.arc(lx(headX), ly(headY), ppm * 0.112, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#222730';
        ctx.beginPath();
        ctx.arc(lx(headX - 0.01), ly(headY + 0.03), ppm * 0.114, Math.PI * 1.05, -0.05 * Math.PI, false);
        ctx.fill();

        ctx.strokeStyle = '#e8edf3';
        ctx.lineWidth = Math.max(2, ppm * 0.06);
        ctx.beginPath();
        ctx.moveTo(lx(-0.22), ly(0.31));
        ctx.lineTo(lx(-0.24), ly(0.70));
        ctx.stroke();

        ctx.fillStyle = '#fff0b8';
        ctx.fillRect(lx(1.67), ly(0.09), ppm * 0.08, ppm * 0.12);

        ctx.fillStyle = '#232830';
        ctx.fillRect(lx(1.65), ly(-0.04), ppm * 0.16, ppm * 0.10);
        ctx.fillRect(lx(-1.81), ly(-0.03), ppm * 0.16, ppm * 0.10);

        var brakingNow = controls.brake > 0 && !vehicle.gameOver;
        ctx.fillStyle = brakingNow ? '#ff3326' : '#962824';
        ctx.fillRect(lx(-1.74), ly(0.11), ppm * 0.07, ppm * 0.11);

        drawTinyLicensePlate(lx(0.04), ly(-0.06), ppm);

        var archR = ppm * 0.435;
        var archCenters = [-1.14, 1.20];
        for (var a = 0; a < 2; a++) {
          var acx = lx(archCenters[a]);
          var acy = ly(-0.17);
          ctx.beginPath();
          ctx.moveTo(acx - archR, ly(-0.22));
          ctx.arc(acx, acy, archR, Math.PI, 0, false);
          ctx.lineTo(acx + archR, ly(-0.22));
          ctx.closePath();
          ctx.fillStyle = '#11151b';
          ctx.fill();
        }
      }

      function drawNiva4x4Body(ppm, lx, ly) {
        drawHeadlightBeam(1.56, 0.16, ppm, lx, ly);

        ctx.strokeStyle = '#1f242b';
        ctx.lineWidth = Math.max(2, ppm * 0.055);
        ctx.beginPath();
        ctx.moveTo(lx(-1.12), ly(0.84));
        ctx.lineTo(lx(-1.12), ly(0.92));
        ctx.lineTo(lx(0.26),  ly(0.92));
        ctx.lineTo(lx(0.26),  ly(0.84));
        ctx.moveTo(lx(-0.44), ly(0.84));
        ctx.lineTo(lx(-0.44), ly(0.92));
        ctx.stroke();

        var bodyGrad = ctx.createLinearGradient(0, ly(0.86), 0, ly(-0.20));
        if (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') {
          bodyGrad.addColorStop(0, '#7c8780');
          bodyGrad.addColorStop(1, '#555e58');
        } else {
          bodyGrad.addColorStop(0, '#5a8262');
          bodyGrad.addColorStop(0.58, '#416349');
          bodyGrad.addColorStop(1, '#2b4231');
        }
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = '#1c2920';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(lx(-1.52), ly(-0.12));
        ctx.lineTo(lx(-0.52), ly(-0.20));
        ctx.lineTo(lx(0.54),  ly(-0.20));
        ctx.lineTo(lx(1.54),  ly(-0.12));
        ctx.lineTo(lx(1.56),  ly(0.30));
        ctx.lineTo(lx(0.76),  ly(0.37));
        ctx.lineTo(lx(0.46),  ly(0.84));
        ctx.lineTo(lx(-1.18), ly(0.84));
        ctx.lineTo(lx(-1.50), ly(0.34));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#182028';
        ctx.beginPath();
        ctx.moveTo(lx(-1.32), ly(0.40));
        ctx.lineTo(lx(0.66),  ly(0.39));
        ctx.lineTo(lx(0.42),  ly(0.78));
        ctx.lineTo(lx(-1.12), ly(0.78));
        ctx.closePath();
        ctx.fill();

        var headX = -0.02 + vehicle.headBobX;
        var headY = 0.61 + vehicle.headBobY;
        ctx.fillStyle = (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') ? '#e5534b' : '#d6b49c';
        ctx.beginPath();
        ctx.arc(lx(headX), ly(headY), ppm * 0.112, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#486b50';
        ctx.lineWidth = Math.max(2.4, ppm * 0.075);
        ctx.beginPath();
        ctx.moveTo(lx(-0.34), ly(0.38));
        ctx.lineTo(lx(-0.36), ly(0.79));
        ctx.moveTo(lx(-1.02), ly(0.39));
        ctx.lineTo(lx(-1.08), ly(0.79));
        ctx.stroke();

        ctx.fillStyle = '#f5a623';
        ctx.fillRect(lx(1.42), ly(0.28), ppm * 0.14, ppm * 0.05);
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.arc(lx(1.54), ly(0.17), ppm * 0.08, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1c2026';
        ctx.fillRect(lx(1.48), ly(-0.04), ppm * 0.18, ppm * 0.11);
        ctx.fillRect(lx(-1.64), ly(-0.03), ppm * 0.18, ppm * 0.11);

        var brakingNow = controls.brake > 0 && !vehicle.gameOver;
        ctx.fillStyle = brakingNow ? '#ff3326' : '#962824';
        ctx.fillRect(lx(-1.54), ly(0.14), ppm * 0.08, ppm * 0.14);

        drawTinyLicensePlate(lx(0.02), ly(-0.04), ppm);

        var archR = ppm * 0.475;
        var archCenters = [-1.00, 1.02];
        for (var a = 0; a < 2; a++) {
          var acx = lx(archCenters[a]);
          var acy = ly(-0.18);
          ctx.beginPath();
          ctx.moveTo(acx - archR, ly(-0.22));
          ctx.arc(acx, acy, archR, Math.PI, 0, false);
          ctx.lineTo(acx + archR, ly(-0.22));
          ctx.closePath();
          ctx.fillStyle = '#11151b';
          ctx.fill();
        }
      }

      /**
       * Vehicle #3: Iconic Baku "Bənövşəyi Taksi" (Purple London TX4 Cab silhouette).
       */
      function drawBakuTaxiBody(ppm, lx, ly) {
        drawHeadlightBeam(1.86, 0.16, ppm, lx, ly);

        // Glowing amber "TAKSİ" roof sign above windshield
        ctx.fillStyle = '#ffb703';
        ctx.strokeStyle = '#3a1752';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.rect(lx(0.26), ly(1.03), ppm * 0.34, ppm * 0.13);
        ctx.fill();
        ctx.stroke();

        // Tall rounded Baku eggplant-purple London Cab body
        var bodyGrad = ctx.createLinearGradient(0, ly(0.95), 0, ly(-0.22));
        if (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') {
          bodyGrad.addColorStop(0, '#7e6d88');
          bodyGrad.addColorStop(1, '#52465a');
        } else {
          bodyGrad.addColorStop(0, '#964ec2');
          bodyGrad.addColorStop(0.55, '#6e2c9b');
          bodyGrad.addColorStop(1, '#441864');
        }
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = '#2a0f3d';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(lx(-1.84), ly(-0.14));
        ctx.lineTo(lx(-0.78), ly(-0.21));
        ctx.lineTo(lx(0.80),  ly(-0.21));
        ctx.lineTo(lx(1.86),  ly(-0.13));
        ctx.lineTo(lx(1.88),  ly(0.26));  // Upright classic chrome radiator front
        ctx.quadraticCurveTo(lx(1.50), ly(0.38), lx(0.88), ly(0.38)); // Rounded London cab hood
        ctx.lineTo(lx(0.60),  ly(0.92));  // Steep tall cab windshield
        ctx.quadraticCurveTo(lx(-0.20), ly(0.98), lx(-1.12), ly(0.91)); // Iconic arched high roof
        ctx.quadraticCurveTo(lx(-1.60), ly(0.82), lx(-1.76), ly(0.34)); // Rounded rear quarter
        ctx.lineTo(lx(-1.86), ly(0.24));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Classic silver chrome side beltline & checkered taxi stripe accent
        ctx.strokeStyle = '#e2d4f0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx(-1.78), ly(0.26));
        ctx.lineTo(lx(1.82), ly(0.25));
        ctx.stroke();

        // 3-window tall London cab greenhouse
        ctx.fillStyle = '#1b1624';
        ctx.beginPath();
        ctx.moveTo(lx(-1.46), ly(0.40));
        ctx.lineTo(lx(0.76),  ly(0.40));
        ctx.lineTo(lx(0.54),  ly(0.85));
        ctx.lineTo(lx(-1.08), ly(0.84));
        ctx.closePath();
        ctx.fill();

        // Bobbing taxi driver in front seat
        var headX = 0.22 + vehicle.headBobX;
        var headY = 0.65 + vehicle.headBobY;
        ctx.fillStyle = (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') ? '#e5534b' : '#d6b49c';
        ctx.beginPath();
        ctx.arc(lx(headX), ly(headY), ppm * 0.11, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#6e2c9b';
        ctx.lineWidth = Math.max(2.4, ppm * 0.075);
        ctx.beginPath();
        ctx.moveTo(lx(-0.14), ly(0.39));
        ctx.lineTo(lx(-0.16), ly(0.86));
        ctx.moveTo(lx(-0.92), ly(0.39));
        ctx.lineTo(lx(-0.98), ly(0.85));
        ctx.stroke();

        // Chrome grille, round headlight & bumpers
        ctx.fillStyle = '#e5e9f0';
        ctx.fillRect(lx(1.83), ly(0.04), ppm * 0.06, ppm * 0.20);
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.arc(lx(1.80), ly(0.16), ppm * 0.085, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#241b2e';
        ctx.fillRect(lx(1.78), ly(-0.05), ppm * 0.16, ppm * 0.10);
        ctx.fillRect(lx(-1.92), ly(-0.04), ppm * 0.16, ppm * 0.10);

        var brakingNow = controls.brake > 0 && !vehicle.gameOver;
        ctx.fillStyle = brakingNow ? '#ff3326' : '#962824';
        ctx.fillRect(lx(-1.86), ly(0.11), ppm * 0.08, ppm * 0.14);

        drawTinyLicensePlate(lx(0.02), ly(-0.05), ppm);

        var archR = ppm * 0.445;
        var archCenters = [-1.26, 1.28];
        for (var a = 0; a < 2; a++) {
          var acx = lx(archCenters[a]);
          var acy = ly(-0.17);
          ctx.beginPath();
          ctx.moveTo(acx - archR, ly(-0.22));
          ctx.arc(acx, acy, archR, Math.PI, 0, false);
          ctx.lineTo(acx + archR, ly(-0.22));
          ctx.closePath();
          ctx.fillStyle = '#11151b';
          ctx.fill();
        }
      }

      /**
       * Vehicle #4: Agile Baku "Kuryer Mopedi" (Delivery Scooter + Insulated Box).
       */
      function drawCourierMopedBody(ppm, lx, ly) {
        drawHeadlightBeam(0.95, 0.44, ppm, lx, ly);

        // Rear insulated food-delivery backpack box (vibrant courier orange-coral!)
        ctx.fillStyle = (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') ? '#9e7065' : '#ff6b35';
        ctx.strokeStyle = '#3d1c10';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(lx(-1.18), ly(0.76), ppm * 0.62, ppm * 0.56);
        ctx.fill();
        ctx.stroke();

        // Reflective courier safety stripe on delivery box
        ctx.fillStyle = '#ffe082';
        ctx.fillRect(lx(-1.14), ly(0.46), ppm * 0.54, ppm * 0.07);

        // Compact step-through scooter chassis & front leg shield
        ctx.fillStyle = '#2b3442';
        ctx.strokeStyle = '#141921';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx(-0.92), ly(-0.02));
        ctx.lineTo(lx(0.76),  ly(-0.06));
        ctx.lineTo(lx(0.96),  ly(0.44)); // Front fairing nose
        ctx.lineTo(lx(0.68),  ly(0.58)); // Handlebar cowl
        ctx.lineTo(lx(0.50),  ly(0.52));
        ctx.lineTo(lx(0.40),  ly(0.08)); // Step-through floorboard
        ctx.lineTo(lx(-0.18), ly(0.10));
        ctx.lineTo(lx(-0.56), ly(0.32)); // Seat base
        ctx.lineTo(lx(-0.98), ly(0.24));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Scooter saddle seat
        ctx.fillStyle = '#181c22';
        ctx.beginPath();
        ctx.ellipse(lx(-0.28), ly(0.32), ppm * 0.34, ppm * 0.08, -0.08, 0, Math.PI * 2);
        ctx.fill();

        // Clear mini windscreen & headlight
        ctx.strokeStyle = 'rgba(215, 240, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx(0.74), ly(0.56));
        ctx.lineTo(lx(0.62), ly(0.82));
        ctx.stroke();

        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.arc(lx(0.94), ly(0.40), ppm * 0.075, 0, Math.PI * 2);
        ctx.fill();

        // Helmeted courier rider leaning dynamically with G-forces
        var headX = 0.06 + vehicle.headBobX * 1.1;
        var headY = 0.90 + vehicle.headBobY * 1.1;

        // Rider jacket torso & arm gripping handlebars
        ctx.strokeStyle = '#ff6b35';
        ctx.lineWidth = Math.max(4, ppm * 0.16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lx(-0.20), ly(0.38));
        ctx.lineTo(lx(headX - 0.08), ly(headY - 0.16));
        ctx.stroke();

        ctx.strokeStyle = '#1f2630';
        ctx.lineWidth = Math.max(2.6, ppm * 0.09);
        ctx.beginPath();
        ctx.moveTo(lx(headX - 0.04), ly(headY - 0.20));
        ctx.lineTo(lx(0.56), ly(0.56)); // Arm to handlebar
        ctx.moveTo(lx(-0.20), ly(0.36));
        ctx.lineTo(lx(0.16), ly(0.12)); // Leg to floorboard
        ctx.stroke();

        // Full-face courier helmet with dark visor
        ctx.fillStyle = (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') ? '#e5534b' : '#f1f5f9';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(lx(headX), ly(headY), ppm * 0.145, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(lx(headX + 0.05), ly(headY + 0.01), ppm * 0.10, -0.45, 0.55);
        ctx.fill();

        var brakingNow = controls.brake > 0 && !vehicle.gameOver;
        ctx.fillStyle = brakingNow ? '#ff3326' : '#962824';
        ctx.fillRect(lx(-1.02), ly(0.16), ppm * 0.07, ppm * 0.10);

        drawTinyLicensePlate(lx(-0.86), ly(0.56), ppm);
      }

      function drawVehicle(ppm) {
        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);
        var st = activeConfig.stats;
        var vid = activeConfig.vehicleId;
        var layout = VEHICLE_SPRITE_LAYOUTS[vid] || VEHICLE_SPRITE_LAYOUTS.vaz07;
        var chassisImg = getSprite(layout.chassisKey);
        var driverImg = getSprite('driver');

        var carSx = worldToScreenX(vehicle.x, ppm);
        var carSy = worldToScreenY(vehicle.y, ppm);

        // 0. Draw compact suspension coilover struts behind wheels & chassis arches
        for (var sIdx = 0; sIdx < 2; sIdx++) {
          var sw = vehicle.wheels[sIdx];
          var smx = vehicle.x + sw.mountX * cosA - sw.mountY * sinA;
          var smy = vehicle.y + sw.mountX * sinA + sw.mountY * cosA;
          drawSuspensionStrut(
            worldToScreenX(smx, ppm),
            worldToScreenY(smy, ppm),
            worldToScreenX(sw.wx, ppm),
            worldToScreenY(sw.wy, ppm),
            sw.loadRatio,
            ppm
          );
        }

        ctx.save();
        ctx.translate(carSx, carSy);
        ctx.rotate(-vehicle.angle);

        function lx(m) { return m * ppm; }
        function ly(m) { return -m * ppm; }

        if (chassisImg) {
          var wheelbaseM = st.frontMountX - st.rearMountX;
          var spW_m = wheelbaseM / (layout.uFront - layout.uRear);
          var spH_m = spW_m * (chassisImg.naturalHeight / chassisImg.naturalWidth);
          var wheelRestY = st.mountY - st.strutRest;

          var leftM = st.rearMountX - layout.uRear * spW_m;
          var topM = wheelRestY + layout.vWheel * spH_m;

          var leftPx = lx(leftM);
          var topPx = ly(topM);
          var wPx = spW_m * ppm;
          var hPx = spH_m * ppm;

          // Subtle headlight beam behind front grille into Baku twilight/daytime
          var hlX_m = leftM + layout.headlightU * spW_m;
          var hlY_m = topM - layout.headlightV * spH_m;
          drawHeadlightBeam(hlX_m, hlY_m, ppm, lx, ly);

          // Dark recessed wheel-arch shadow backing so sky doesn't peek behind fender gaps
          if (layout.hasArches) {
            var archBackR = st.wheelRadius * 1.15 * ppm;
            ctx.fillStyle = '#11151b';
            ctx.beginPath();
            ctx.arc(lx(st.rearMountX), ly(wheelRestY), archBackR, Math.PI, 0, false);
            ctx.arc(lx(st.frontMountX), ly(wheelRestY), archBackR, Math.PI, 0, false);
            ctx.fill();
          }

          // 1. CRITICAL RENDER ORDER: Draw DRIVER sprite first (inside open window / on moped seat)
          if (driverImg) {
            var drvW = wPx * layout.drvSizeFrac;
            var drvH = drvW * (driverImg.naturalHeight / driverImg.naturalWidth);
            var drvCx = leftPx + layout.drvU * wPx + vehicle.headBobX * ppm * 0.95;
            var drvCy = topPx + layout.drvV * hPx - vehicle.headBobY * ppm * 0.95;
            // Subtle head lean backward under QAZ, forward under ƏYLƏC + G-force inertia
            var accelLean = (controls.brake - controls.throttle) * 0.085 - vehicle.headBobX * 1.35;

            ctx.save();
            ctx.translate(drvCx, drvCy);
            ctx.rotate(clamp(accelLean, -0.22, 0.22));
            ctx.drawImage(driverImg, -drvW * 0.5, -drvH * 0.5, drvW, drvH);
            ctx.restore();
          }

          // 2. Draw CHASSIS sprite cleanly aligned to physics body & wheel arches
          ctx.drawImage(chassisImg, leftPx, topPx, wPx, hPx);

          // Red brake-light glow overlaid at taillight coordinate when ƏYLƏC is pressed
          if (controls.brake > 0 && !vehicle.gameOver) {
            var tlX = leftPx + layout.taillightU * wPx;
            var tlY = topPx + layout.taillightV * hPx;
            var glowR = ppm * 0.46;
            var tailGlow = ctx.createRadialGradient(tlX, tlY, 1, tlX, tlY, glowR);
            tailGlow.addColorStop(0, 'rgba(255, 56, 43, 0.78)');
            tailGlow.addColorStop(0.5, 'rgba(255, 40, 30, 0.28)');
            tailGlow.addColorStop(1, 'rgba(255, 40, 30, 0)');
            ctx.fillStyle = tailGlow;
            ctx.beginPath();
            ctx.arc(tlX, tlY, glowR, 0, Math.PI * 2);
            ctx.fill();
          }

          // Tiny AZ custom license plate detail
          drawTinyLicensePlate(
            leftPx + layout.plateU * wPx,
            topPx + layout.plateV * hPx,
            ppm
          );
        } else {
          // Procedural fallback while sprite images decode
          if (vid === 'niva4x4') drawNiva4x4Body(ppm, lx, ly);
          else if (vid === 'baku_taxi') drawBakuTaxiBody(ppm, lx, ly);
          else if (vid === 'courier_moped') drawCourierMopedBody(ppm, lx, ly);
          else drawVaz07Body(ppm, lx, ly);
        }

        if (vehicle.turboTimer > 0 && !vehicle.gameOver) {
          ctx.strokeStyle = 'rgba(255, 206, 74, 0.55)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(0, ly(0.28), ppm * (vid === 'courier_moped' ? 1.32 : 1.85), ppm * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (debugOptions.showHitboxes) {
          var colliders = getActiveColliders();
          ctx.strokeStyle = 'rgba(242, 204, 96, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (var rs = 0; rs < colliders.roof.length; rs++) {
            var sp = colliders.roof[rs];
            if (rs === 0) ctx.moveTo(lx(sp.lx), ly(sp.ly));
            else ctx.lineTo(lx(sp.lx), ly(sp.ly));
          }
          ctx.stroke();
        }

        ctx.restore();

        // 3. Draw 2 rotating WHEEL sprites on top centered on live physics wheel positions
        drawWheel(vehicle.wheels[0], ppm);
        drawWheel(vehicle.wheels[1], ppm);
      }

      function drawXezriWindStreaks() {
        if (!activeConfig.hasXezriWind || windState.phase === 'CALM') return;
        var visAlpha = windState.phase === 'GUST' ? 0.55 : 0.24;
        ctx.lineCap = 'round';
        for (var i = 0; i < MAX_WIND_STREAKS; i++) {
          var ws = windStreaks[i];
          ctx.strokeStyle = 'rgba(235, 248, 255, ' + (ws.alpha * visAlpha).toFixed(3) + ')';
          ctx.lineWidth = windState.phase === 'GUST' ? 2.2 : 1.4;
          ctx.beginPath();
          ctx.moveTo(ws.x, ws.y);
          ctx.lineTo(ws.x + ws.len, ws.y - 6);
          ctx.stroke();
        }
      }

      /**
       * Phase 3B Audit Fix: Strictly clamp floating popups to x in [90, viewW - 90]
       * (and safely inside banner half-width) so banners never clip off the left/right edges!
       */
      function drawFloatingPopups(ppm) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var p = 0; p < MAX_POPUPS; p++) {
          var pop = popupPool[p];
          if (!pop.active) continue;

          var t = pop.life / pop.maxLife;
          var alpha = t < 0.2 ? (t / 0.2) : (1.0 - (t - 0.2) / 0.8);
          alpha = clamp(alpha, 0, 1);

          var rawSx = worldToScreenX(pop.x, ppm);
          var rawSy = worldToScreenY(pop.y, ppm);
          var sy = clamp(rawSy, 74, viewH - 54);

          ctx.save();
          ctx.globalAlpha = alpha;

          if (pop.isBanner) {
            ctx.font = '900 16px system-ui, -apple-system, sans-serif';
            var padX = 12;
            var textW = ctx.measureText(pop.text).width;
            var pillW = textW + padX * 2;
            var pillH = 26;
            var minX = Math.max(90, pillW * 0.5 + 10);
            var maxX = Math.max(minX, Math.min(viewW - 90, viewW - pillW * 0.5 - 10));
            var sx = clamp(rawSx, minX, maxX);

            var scale = t < 0.14 ? (0.78 + (t / 0.14) * 0.28) : 1.0;
            ctx.translate(sx, sy);
            ctx.scale(scale, scale);

            ctx.fillStyle = 'rgba(14, 19, 28, 0.88)';
            ctx.strokeStyle = pop.color;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, 8) : ctx.rect(-pillW * 0.5, -pillH * 0.5, pillW, pillH);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, 0, 1);
          } else {
            var sxCoin = clamp(rawSx, 90, Math.max(90, viewW - 90));
            ctx.font = '800 14px system-ui, -apple-system, sans-serif';
            ctx.strokeStyle = 'rgba(12, 16, 24, 0.85)';
            ctx.lineWidth = 3;
            ctx.strokeText(pop.text, sxCoin, sy);
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, sxCoin, sy);
          }

          ctx.restore();
        }
      }

      function renderScene() {
        var ppm = getPixelsPerMeter();
        var m = activeConfig.mapId;
        if (m === 'baku_bulvar') drawBulvarBackdrop(ppm);
        else if (m === 'iceriseher') drawIceriseherBackdrop(ppm);
        else if (m === 'qobustan') drawQobustanBackdrop(ppm);
        else drawDagustuBackdrop(ppm);

        drawTerrainAndMarkers(ppm);
        drawPickups(ppm);
        drawParticles(ppm);
        drawVehicle(ppm);
        drawXezriWindStreaks();
        drawFloatingPopups(ppm);
      }

      // =========================================================================
      // 11. 120 FPS FIXED-TIMESTEP LOOP & 10 HZ TELEMETRY
      // =========================================================================
      var accumulator = 0;
      var lastFrameMs = performance.now();
      var lastHudSendMs = 0;
      var HUD_INTERVAL_MS = 100;

      var smoothedFps = 60;
      var loopPaused = false;

      function sendHudSnapshot() {
        var distMeters = vehicle.gameOver
          ? vehicle.frozenDistance
          : Math.max(0, Math.round(vehicle.x));
        var bestMeters = vehicle.gameOver
          ? vehicle.frozenMaxDistance
          : Math.max(distMeters, Math.round(vehicle.maxDistance));
        var speedKmh = vehicle.gameOver
          ? 0
          : Math.round(Math.hypot(vehicle.vx, vehicle.vy) * 3.6);
        var isAirborne = !vehicle.wheels[0].grounded && !vehicle.wheels[1].grounded;

        sendToRN({
          type: 'HUD_UPDATE',
          payload: {
            distance: distMeters,
            maxDistance: bestMeters,
            speed: speedKmh,
            fuel: Math.max(0, Math.min(100, Math.round(vehicle.fuel))),
            runCoins: vehicle.runCoins,
            isAirborne: isAirborne,
            turboRemaining: Number(vehicle.turboTimer.toFixed(1)),
            windPhase: windState.phase,
            windStrength: Number(windState.strength.toFixed(2)),
            inMud: vehicle.inMud,
            fps: Math.round(smoothedFps)
          }
        });
      }

      function frameLoop(nowMs) {
        if (loopPaused) return;

        var rawDt = (nowMs - lastFrameMs) / 1000;
        lastFrameMs = nowMs;

        if (rawDt > 0.0005) {
          var instFps = 1.0 / rawDt;
          smoothedFps += (clamp(instFps, 1, 144) - smoothedFps) * 0.12;
        }

        if (!externalPaused) {
          var clampedDt = Math.min(Math.max(rawDt, 0), 0.05);
          accumulator += clampedDt;

          var safetySteps = 0;
          while (accumulator >= FIXED_DT && safetySteps < 10) {
            stepFixedPhysics(FIXED_DT);
            accumulator -= FIXED_DT;
            safetySteps++;
          }
          if (safetySteps >= 10) {
            accumulator = 0;
          }
        }

        // Update continuous procedural engine hum & wind audio
        var spdRatio = clamp(Math.hypot(vehicle.vx, vehicle.vy) / Math.max(10, activeConfig.stats.maxForwardSpeed), 0, 1.3);
        soundEngine.updateContinuous(
          spdRatio,
          controls.throttle > 0 && vehicle.fuel > 0,
          vehicle.turboTimer > 0,
          vehicle.gameOver || vehicle.fuel <= 0,
          externalPaused || loopPaused,
          Math.abs(windState.strength),
          activeConfig.vehicleId
        );

        renderScene();

        if (!externalPaused && nowMs - lastHudSendMs >= HUD_INTERVAL_MS) {
          lastHudSendMs = nowMs;
          sendHudSnapshot();
        }

        requestAnimationFrame(frameLoop);
      }

      function pauseLoop() {
        loopPaused = true;
        soundEngine.updateContinuous(0, false, false, true, true, 0, activeConfig.vehicleId);
      }

      function resumeLoop() {
        if (!loopPaused) return;
        loopPaused = false;
        lastFrameMs = performance.now();
        requestAnimationFrame(frameLoop);
      }

      document.addEventListener('visibilitychange', function () {
        if (document.hidden) pauseLoop();
        else resumeLoop();
      });

      canvas.addEventListener('contentvisibilityautostatechange', function (e) {
        if (e && e.skipped) pauseLoop();
        else resumeLoop();
      });

      // =========================================================================
      // 12. IMMEDIATE CONTROL, CONFIG & AUDIO BRIDGE
      // =========================================================================
      function applyConfigPayload(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        if (
          cfg.vehicleId === 'vaz07' ||
          cfg.vehicleId === 'niva4x4' ||
          cfg.vehicleId === 'baku_taxi' ||
          cfg.vehicleId === 'courier_moped'
        ) {
          activeConfig.vehicleId = cfg.vehicleId;
        }
        if (
          cfg.mapId === 'dagustu_park' ||
          cfg.mapId === 'baku_bulvar' ||
          cfg.mapId === 'iceriseher' ||
          cfg.mapId === 'qobustan'
        ) {
          activeConfig.mapId = cfg.mapId;
        }
        if (typeof cfg.licensePlate === 'string' && cfg.licensePlate.length > 0) {
          activeConfig.licensePlate = cfg.licensePlate;
        }
        if (typeof cfg.soundMuted === 'boolean') {
          activeConfig.soundMuted = cfg.soundMuted;
          soundEngine.setMuted(cfg.soundMuted);
        }
        activeConfig.hasXezriWind = !!cfg.hasXezriWind;
        activeConfig.hasMudPatches = !!cfg.hasMudPatches;
        if (cfg.upgrades && typeof cfg.upgrades === 'object') {
          activeConfig.upgrades = cfg.upgrades;
        }
        if (cfg.stats && typeof cfg.stats === 'object') {
          for (var k in cfg.stats) {
            if (Object.prototype.hasOwnProperty.call(cfg.stats, k)) {
              activeConfig.stats[k] = cfg.stats[k];
            }
          }
        }
      }

      window.__YOXUS_BRIDGE__ = {
        setControls: function (throttleVal, brakeVal) {
          if (throttleVal || brakeVal) {
            soundEngine.unlock();
          }
          controls.throttle = throttleVal ? 1 : 0;
          controls.brake = brakeVal ? 1 : 0;
        },
        setThrottle: function (val) {
          if (val) soundEngine.unlock();
          controls.throttle = val ? 1 : 0;
        },
        setBrake: function (val) {
          if (val) soundEngine.unlock();
          controls.brake = val ? 1 : 0;
        },
        setMuted: function (muted) {
          activeConfig.soundMuted = !!muted;
          soundEngine.setMuted(!!muted);
        },
        setPaused: function (paused) {
          externalPaused = !!paused;
          if (externalPaused) {
            controls.throttle = 0;
            controls.brake = 0;
            soundEngine.updateContinuous(0, false, false, true, true, 0, activeConfig.vehicleId);
          } else {
            lastFrameMs = performance.now();
          }
        },
        setDebugHitboxes: function (enabled) {
          debugOptions.showHitboxes = !!enabled;
        },
        configureAndRestart: function (cfg) {
          applyConfigPayload(cfg);
          externalPaused = false;
          controls.throttle = 0;
          controls.brake = 0;
          resetSimulation(true);
        },
        restart: function () {
          externalPaused = false;
          controls.throttle = 0;
          controls.brake = 0;
          resetSimulation(true);
        }
      };

      function handleIncomingMessage(event) {
        if (!event || !event.data) return;
        var msg = event.data;
        if (typeof msg === 'string') {
          try { msg = JSON.parse(msg); } catch (_err) { return; }
        }
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'CONTROLS') {
          window.__YOXUS_BRIDGE__.setControls(msg.throttle, msg.brake);
        } else if (msg.type === 'RESTART') {
          window.__YOXUS_BRIDGE__.restart();
        } else if (msg.type === 'CONFIGURE') {
          window.__YOXUS_BRIDGE__.configureAndRestart(msg.payload);
        }
      }

      window.addEventListener('message', handleIncomingMessage);
      document.addEventListener('message', handleIncomingMessage);

      window.addEventListener('keydown', function (e) {
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          window.__YOXUS_BRIDGE__.setThrottle(1);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          window.__YOXUS_BRIDGE__.setBrake(1);
        } else if (e.code === 'KeyR') {
          window.__YOXUS_BRIDGE__.restart();
        }
      });

      window.addEventListener('keyup', function (e) {
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          controls.throttle = 0;
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          controls.brake = 0;
        }
      });

      resetSimulation(false);
      renderScene();
      sendToRN({ type: 'READY' });
      sendHudSnapshot();
      requestAnimationFrame(frameLoop);
    })();
  </script>
</body>
</html>`;
