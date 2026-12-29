import { VEHICLE_SPRITES } from '../data/assets';
import type { RunSimulationConfig } from '../types/game';
import { AUDIO_DATA, VEHICLE_ENGINE_SOUND_MAP } from './audioData';
import { CARGO_ART_DATA } from './cargoArtData';
import { CONVOY_ART_DATA } from './convoyArtData';
import { DRIVER_MOTO_URI } from './driverMotoData';
import { EXTRA_VEHICLES_DATA } from './extraVehiclesData';
import { INTERIOR_ART_DATA } from './interiorArtData';
import { LIVING_WORLD_ART_DATA } from './livingWorldArtData';
import { MAPS_ART_DATA } from './mapsArtData';
import { REGIONAL_CARGO_ART_DATA } from './regionalCargoArtData';
import { SPRITES_DATA } from './spritesData';
import { WORLD_ART_DATA } from './worldArtData';

const SHARED_SFX_KEYS = [
  'sfx_wind_xezri',
  'sfx_tires_gravel',
  'sfx_tire_skid',
  'sfx_coin',
  'sfx_fuel',
  'sfx_tea_turbo',
  'sfx_flip',
  'sfx_bump',
  'sfx_crash',
  'sfx_upgrade',
  'sfx_ui_click',
] as const;

function lookupVehicleSpriteUri(key: string): string {
  return SPRITES_DATA[key] ?? EXTRA_VEHICLES_DATA[key] ?? '';
}

/**
 * Surgically builds a lightweight 100% offline WebView HTML payload containing ONLY:
 * - Active vehicle chassis + wheel sprites (+ active rider + interior sprites + 3 pickups)
 * - Active map painted background
 * - Active map's landmarks + props (+ radar camera if map has radars, record flag, nitro flame)
 * - Active vehicle's CC0 WAV engine loop + shared SFX clips
 */
export function buildGameHtml(config: RunSimulationConfig): string {
  const vehSprite = VEHICLE_SPRITES[config.vehicleId] ?? VEHICLE_SPRITES.car_07;
  const soundProfile =
    VEHICLE_ENGINE_SOUND_MAP[config.vehicleId] ??
    VEHICLE_ENGINE_SOUND_MAP.car_07;

  const isBus = config.vehicleId === 'car_bakubus';
  const activeSprites: Record<string, string> = {
    chassis: lookupVehicleSpriteUri(vehSprite.chassisDataKey),
    wheel: lookupVehicleSpriteUri(vehSprite.wheelDataKey),
    driver:
      config.riderType === 'moto'
        ? DRIVER_MOTO_URI
        : isBus
          ? (INTERIOR_ART_DATA.driver_bus ?? SPRITES_DATA.driver ?? '')
          : (SPRITES_DATA.driver ?? ''),
    pickup_coin: SPRITES_DATA.pickup_coin ?? '',
    pickup_fuel: SPRITES_DATA.pickup_fuel ?? '',
    pickup_armudu: SPRITES_DATA.pickup_armudu ?? '',
    mapBg: MAPS_ART_DATA[config.mapId] ?? MAPS_ART_DATA.map_bulvar ?? '',
    prop_record_flag: WORLD_ART_DATA.prop_record_flag ?? '',
    fx_nitro_flame: WORLD_ART_DATA.fx_nitro_flame ?? '',
  };

  if (config.riderType !== 'moto' && INTERIOR_ART_DATA.steering_wheel) {
    activeSprites.steering_wheel = INTERIOR_ART_DATA.steering_wheel;
  }
  if (isBus) {
    if (INTERIOR_ART_DATA.passenger_dayi) {
      activeSprites.passenger_dayi = INTERIOR_ART_DATA.passenger_dayi;
    }
    if (INTERIOR_ART_DATA.passenger_xanim) {
      activeSprites.passenger_xanim = INTERIOR_ART_DATA.passenger_xanim;
    }
    if (INTERIOR_ART_DATA.passenger_genc) {
      activeSprites.passenger_genc = INTERIOR_ART_DATA.passenger_genc;
    }
  }

  if (config.hasRadarCameras && WORLD_ART_DATA.prop_radar_camera) {
    activeSprites.prop_radar_camera = WORLD_ART_DATA.prop_radar_camera;
  }
  if (config.missionId === 'mission_watermelon') {
    if (WORLD_ART_DATA.prop_melon_stand) {
      activeSprites.prop_melon_stand = WORLD_ART_DATA.prop_melon_stand;
    }
    const cargoType = config.cargoType ?? 'watermelon';
    if (cargoType === 'pomegranate') {
      if (REGIONAL_CARGO_ART_DATA.pomegranate_whole) {
        activeSprites.pomegranate_whole =
          REGIONAL_CARGO_ART_DATA.pomegranate_whole;
      }
      if (REGIONAL_CARGO_ART_DATA.pomegranate_broken) {
        activeSprites.pomegranate_broken =
          REGIONAL_CARGO_ART_DATA.pomegranate_broken;
      }
    } else if (cargoType === 'novruz_xonca') {
      if (REGIONAL_CARGO_ART_DATA.novruz_xonca) {
        activeSprites.novruz_xonca = REGIONAL_CARGO_ART_DATA.novruz_xonca;
      }
    } else {
      if (CARGO_ART_DATA.watermelon_whole) {
        activeSprites.watermelon_whole = CARGO_ART_DATA.watermelon_whole;
      }
      if (CARGO_ART_DATA.watermelon_broken) {
        activeSprites.watermelon_broken = CARGO_ART_DATA.watermelon_broken;
      }
    }
    const rackKey =
      config.vehicleId === 'car_moped'
        ? 'rack_moped'
        : config.vehicleId === 'car_truck_village'
          ? 'rack_truck'
          : 'rack_07';
    if (CARGO_ART_DATA[rackKey]) {
      activeSprites[rackKey] = CARGO_ART_DATA[rackKey];
    }
  }
  if (config.missionId === 'mission_wedding') {
    if (CONVOY_ART_DATA.convoy_bride_car) {
      activeSprites.convoy_bride_car = CONVOY_ART_DATA.convoy_bride_car;
    }
    if (CONVOY_ART_DATA.convoy_flower_07) {
      activeSprites.convoy_flower_07 = CONVOY_ART_DATA.convoy_flower_07;
    }
    if (CONVOY_ART_DATA.convoy_zurna_pickup) {
      activeSprites.convoy_zurna_pickup = CONVOY_ART_DATA.convoy_zurna_pickup;
    }
  }
  for (const key of config.landmarkKeys) {
    if (WORLD_ART_DATA[key]) activeSprites[key] = WORLD_ART_DATA[key];
  }
  for (const key of config.propKeys) {
    if (WORLD_ART_DATA[key]) activeSprites[key] = WORLD_ART_DATA[key];
  }
  // Living World PNG sprites scoped strictly to relevant maps
  if (
    config.mapId === 'map_bulvar' ||
    config.mapId === 'map_dagustu' ||
    config.mapId === 'map_night_f1'
  ) {
    if (LIVING_WORLD_ART_DATA.seagull_up) {
      activeSprites.seagull_up = LIVING_WORLD_ART_DATA.seagull_up;
    }
    if (LIVING_WORLD_ART_DATA.seagull_down) {
      activeSprites.seagull_down = LIVING_WORLD_ART_DATA.seagull_down;
    }
    if (LIVING_WORLD_ART_DATA.caspian_ship) {
      activeSprites.caspian_ship = LIVING_WORLD_ART_DATA.caspian_ship;
    }
    if (
      (config.mapId === 'map_bulvar' || config.mapId === 'map_dagustu') &&
      LIVING_WORLD_ART_DATA.baku_ferris_wheel
    ) {
      activeSprites.baku_ferris_wheel = LIVING_WORLD_ART_DATA.baku_ferris_wheel;
    }
  }
  if (
    config.mapId === 'map_lenkeran' ||
    config.mapId === 'map_sheki' ||
    config.mapId === 'map_xinaliq'
  ) {
    if (LIVING_WORLD_ART_DATA.sheep_grazing) {
      activeSprites.sheep_grazing = LIVING_WORLD_ART_DATA.sheep_grazing;
    }
  }

  const activeAudio: Record<string, string> = {};
  if (AUDIO_DATA[soundProfile.engineKey]) {
    activeAudio[soundProfile.engineKey] = AUDIO_DATA[soundProfile.engineKey];
  }
  for (const sfxKey of SHARED_SFX_KEYS) {
    if (AUDIO_DATA[sfxKey]) activeAudio[sfxKey] = AUDIO_DATA[sfxKey];
  }

  const bootstrapPayload = JSON.stringify({
    config,
    spriteLayout: {
      aspect: vehSprite.aspect,
      uRear: vehSprite.uRear,
      uFront: vehSprite.uFront,
      vWheel: vehSprite.vWheel,
      wheelWidthFrac: vehSprite.wheelWidthFrac,
      canvasWheelScale: vehSprite.canvasWheelScale,
      drvU: vehSprite.drvU,
      drvV: vehSprite.drvV,
      drvSizeFrac: vehSprite.drvSizeFrac,
      showDriver: vehSprite.showDriver,
    },
    soundProfile,
    sprites: activeSprites,
    audio: activeAudio,
  });

  return /* html */ `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>Yoxuş: Qafqaz Rallisi</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #10192E; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    canvas { display: block; width: 100%; height: 100%; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  </style>
</head>
<body>
  <canvas id="gameCanvas"></canvas>
  <script>
  (function () {
    'use strict';

    var BOOT = ${bootstrapPayload};
    var canvas = document.getElementById('gameCanvas');
    var ctx = canvas.getContext('2d', { alpha: false });

    // =========================================================================
    // 1. IMAGE PRELOADER (Scoped to active vehicle + active map)
    // =========================================================================
    var IMAGES = Object.create(null);
    (function preloadImages() {
      var keys = Object.keys(BOOT.sprites);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var uri = BOOT.sprites[k];
        if (!uri) continue;
        var img = new Image();
        img.src = uri;
        IMAGES[k] = img;
      }
    })();

    function getImg(key) {
      var img = IMAGES[key];
      return img && img.complete && img.naturalWidth > 0 ? img : null;
    }

    // =========================================================================
    // 2. REAL CC0 WEB AUDIO ENGINE
    // =========================================================================
    var AudioEngine = (function () {
      var actx = null;
      var masterGain = null;
      var buffers = Object.create(null);
      var decodingStarted = false;
      var unlocked = false;

      var soundEnabled = !!BOOT.config.soundEnabled;
      var musicWindEnabled = !!BOOT.config.musicWindEnabled;

      var engineNode = null;
      var engineFilter = null;
      var engineGain = null;
      var windNode = null;
      var windGain = null;
      var gravelNode = null;
      var gravelGain = null;

      var lastCoinTime = 0;
      var coinStreak = 0;
      var activeCoinVoices = 0;
      var lastSkidTime = 0;
      var lastBumpTime = 0;

      function base64ToArrayBuffer(dataUri) {
        var idx = dataUri.indexOf(',');
        var b64 = idx >= 0 ? dataUri.slice(idx + 1) : dataUri;
        var binary = atob(b64);
        var len = binary.length;
        var bytes = new Uint8Array(len);
        for (var i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
        return bytes.buffer;
      }

      function ensureContext() {
        if (actx) return true;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        try {
          actx = new AC();
          masterGain = actx.createGain();
          masterGain.gain.value = 1.0;
          masterGain.connect(actx.destination);
          return true;
        } catch (e) { return false; }
      }

      function startLoopIfReady(key, initialGain, useEngineLowpass) {
        if (!actx || !buffers[key]) return null;
        try {
          var src = actx.createBufferSource();
          src.buffer = buffers[key];
          src.loop = true;
          var g = actx.createGain();
          g.gain.value = initialGain;
          var flt = null;
          if (useEngineLowpass) {
            flt = actx.createBiquadFilter();
            flt.type = 'lowpass';
            flt.frequency.value = 2600;
            flt.Q.value = 0.7;
            src.connect(flt);
            flt.connect(g);
          } else {
            src.connect(g);
          }
          g.connect(masterGain);
          src.start(0);
          return { src: src, gain: g, filter: flt };
        } catch (e) { return null; }
      }

      function ensureLoops() {
        if (!actx || !unlocked) return;
        var engKey = BOOT.soundProfile.engineKey;
        if (!engineNode && buffers[engKey]) {
          var eng = startLoopIfReady(engKey, 0.0001, true);
          if (eng) { engineNode = eng.src; engineGain = eng.gain; engineFilter = eng.filter; }
        }
        if (!windNode && buffers.sfx_wind_xezri) {
          var wnd = startLoopIfReady('sfx_wind_xezri', 0.0001, false);
          if (wnd) { windNode = wnd.src; windGain = wnd.gain; }
        }
        if (!gravelNode && buffers.sfx_tires_gravel) {
          var grv = startLoopIfReady('sfx_tires_gravel', 0.0001, false);
          if (grv) { gravelNode = grv.src; gravelGain = grv.gain; }
        }
      }

      function decodeAll() {
        if (decodingStarted || !actx) return;
        decodingStarted = true;
        var keys = Object.keys(BOOT.audio);
        for (var i = 0; i < keys.length; i++) {
          (function (k) {
            var uri = BOOT.audio[k];
            if (!uri) return;
            try {
              var ab = base64ToArrayBuffer(uri);
              actx.decodeAudioData(ab, function (decoded) {
                buffers[k] = decoded;
                ensureLoops();
              }, function () {});
            } catch (e) {}
          })(keys[i]);
        }
      }

      function unlock() {
        if (!ensureContext()) return;
        if (actx.state === 'suspended') actx.resume().catch(function () {});
        unlocked = true;
        decodeAll();
        ensureLoops();
      }

      function setSettings(snd, msc) {
        soundEnabled = !!snd;
        musicWindEnabled = !!msc;
        if (!actx) return;
        var now = actx.currentTime;
        if (!soundEnabled) {
          if (engineGain) engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
          if (gravelGain) gravelGain.gain.setTargetAtTime(0.0001, now, 0.04);
        }
        if (!musicWindEnabled && windGain) {
          windGain.gain.setTargetAtTime(0.0001, now, 0.06);
        }
      }

      function playOneShot(key, vol, rate, onEndCb, lowpassFreq) {
        if (!soundEnabled || !unlocked || !actx) return false;
        var buf = buffers[key];
        if (!buf) return false;
        try {
          var src = actx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = rate || 1.0;
          var g = actx.createGain();
          g.gain.value = vol !== undefined ? vol : 0.6;
          if (lowpassFreq) {
            var lp = actx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = lowpassFreq;
            src.connect(lp);
            lp.connect(g);
          } else {
            src.connect(g);
          }
          g.connect(masterGain);
          if (onEndCb) src.onended = onEndCb;
          src.start(0);
          return true;
        } catch (e) { return false; }
      }

      var currentGear = 1;
      var shiftDipEndTime = 0;
      var airRevRpm = 0.2;
      var isSportCar =
        BOOT.config.vehicleId === 'car_supra' ||
        BOOT.config.vehicleId === 'car_m4' ||
        BOOT.config.vehicleId === 'car_buggy';

      function updateContinuous(speedMs, maxSpeedMs, throttle, brake, turboActive, windStrength, grounded, onLooseSurface, isGameOver, isPaused) {
        if (!unlocked || !actx) return;
        ensureLoops();
        var now = actx.currentTime;
        var sp = BOOT.soundProfile;

        if (engineNode && engineGain) {
          if (!soundEnabled || isGameOver || isPaused) {
            engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
          } else {
            var speedRatio = Math.min(1.25, Math.abs(speedMs) / Math.max(8, maxSpeedMs));
            var rpmNorm = 0.14;

            if (!grounded) {
              // Airborne: engine revs freely with zero road load!
              airRevRpm += ((throttle ? 0.96 : 0.18) - airRevRpm) * (throttle ? 0.22 : 0.14);
              rpmNorm = Math.min(1.0, airRevRpm + (turboActive ? 0.12 : 0));
            } else {
              // Grounded: realistic 5-speed gear transitions
              var gearBounds = [0.0, 0.22, 0.44, 0.66, 0.88, 1.26];
              var targetGear = 1;
              for (var g = 1; g <= 5; g++) {
                if (speedRatio >= gearBounds[g - 1]) targetGear = g;
              }
              if (targetGear > currentGear && throttle) {
                currentGear = targetGear;
                shiftDipEndTime = now + 0.065; // Crisp ~65ms gear-shift cadence dip
                if (isSportCar) {
                  playOneShot('sfx_bump', 0.13, 1.85 + Math.random() * 0.28, null, 1850);
                }
              } else if (targetGear < currentGear) {
                currentGear = targetGear;
              }

              var gLo = gearBounds[currentGear - 1];
              var gHi = gearBounds[currentGear];
              var inGearFrac = Math.max(0, Math.min(1, (speedRatio - gLo) / Math.max(0.14, gHi - gLo)));
              var baseFloor = currentGear === 1 ? 0.12 : 0.32;
              rpmNorm = baseFloor + inGearFrac * (1.0 - baseFloor) * 0.84 + (throttle ? 0.14 : 0) + (turboActive ? 0.12 : 0);
              rpmNorm = Math.min(1.0, rpmNorm);
              airRevRpm = rpmNorm;

              if (now < shiftDipEndTime) {
                rpmNorm *= 0.72;
              }
            }

            var minP = Math.max(0.78, Math.min(1.05, sp.basePitch * 0.92));
            var maxP = Math.min(1.62, Math.max(1.32, sp.maxPitch * 0.80));
            var targetPitch = minP + (maxP - minP) * rpmNorm;
            targetPitch = Math.max(0.76, Math.min(1.62, targetPitch));
            var inShiftDip = now < shiftDipEndTime;
            var targetVol = sp.volume * (0.24 + (throttle ? 0.26 : 0) + speedRatio * 0.18 + (turboActive ? 0.10 : 0)) * (inShiftDip ? 0.78 : 1.0);
            engineNode.playbackRate.setTargetAtTime(targetPitch, now, inShiftDip ? 0.025 : 0.065);
            engineGain.gain.setTargetAtTime(Math.min(0.54, targetVol), now, inShiftDip ? 0.025 : 0.07);
            if (engineFilter) {
              engineFilter.frequency.setTargetAtTime(2000 + rpmNorm * 850, now, 0.08);
            }
          }
        }

        if (windGain) {
          if (!musicWindEnabled || isGameOver || isPaused) {
            windGain.gain.setTargetAtTime(0.0001, now, 0.08);
          } else {
            var speedWind = Math.max(0, (Math.abs(speedMs) - 9.5) / 14) * 0.16;
            var gustWind = Math.max(0, windStrength) * 0.26;
            var targetWind = Math.min(0.34, speedWind + gustWind);
            windGain.gain.setTargetAtTime(targetWind > 0.005 ? targetWind : 0.0001, now, 0.1);
          }
        }

        if (gravelGain && gravelNode) {
          if (!soundEnabled || isGameOver || isPaused || !grounded || !onLooseSurface || Math.abs(speedMs) < 1.5) {
            gravelGain.gain.setTargetAtTime(0.0001, now, 0.07);
          } else {
            var grvRatio = Math.min(1, Math.abs(speedMs) / 14);
            gravelNode.playbackRate.setTargetAtTime(0.85 + grvRatio * 0.45, now, 0.08);
            gravelGain.gain.setTargetAtTime(0.06 + grvRatio * 0.18, now, 0.07);
          }
        }

        if (soundEnabled && !isGameOver && !isPaused && grounded && brake && speedMs > 7.2) {
          if (now - lastSkidTime > 0.65) {
            lastSkidTime = now;
            playOneShot('sfx_tire_skid', 0.30, 0.96 + Math.random() * 0.1);
          }
        }
      }

      var COIN_COMBO_PITCHES = [1.0, 1.04, 1.08, 1.12];

      return {
        unlock: unlock,
        setSettings: setSettings,
        updateContinuous: updateContinuous,
        getGear: function () { return currentGear; },
        playCoin: function () {
          if (!actx || !soundEnabled || !unlocked) return;
          var t = actx.currentTime;
          if (t - lastCoinTime < 0.07) return;
          if (activeCoinVoices >= 2) return;
          if (t - lastCoinTime <= 0.6) {
            coinStreak = Math.min(COIN_COMBO_PITCHES.length - 1, coinStreak + 1);
          } else {
            coinStreak = 0;
          }
          lastCoinTime = t;
          activeCoinVoices++;
          var coinGain = 0.20 * (1 - coinStreak * 0.08);
          var started = playOneShot('sfx_coin', coinGain, COIN_COMBO_PITCHES[coinStreak], function () {
            activeCoinVoices = Math.max(0, activeCoinVoices - 1);
          }, 4000);
          if (!started) activeCoinVoices = Math.max(0, activeCoinVoices - 1);
        },
        playFuel: function () { playOneShot('sfx_fuel', 0.68, 1.0); },
        playTurbo: function () { playOneShot('sfx_tea_turbo', 0.72, 1.0); },
        playFlip: function () { playOneShot('sfx_flip', 0.68, 1.0); },
        playMilestone: function () { playOneShot('sfx_upgrade', 0.72, 1.05); },
        playRadar: function () { playOneShot('sfx_ui_click', 0.75, 1.35); playOneShot('sfx_coin', 0.55, 1.25); },
        playBump: function (intensity) {
          if (!actx) return;
          var t = actx.currentTime;
          if (t - lastBumpTime < 0.24) return;
          lastBumpTime = t;
          var vol = Math.min(0.52, Math.max(0.14, intensity * 0.45));
          playOneShot('sfx_bump', vol, 0.92 + Math.random() * 0.16);
        },
        playCrash: function () { playOneShot('sfx_crash', 0.78, 1.0); },
        playWeddingHorn: function (prox, isFestiveBurst) {
          if (!actx || !soundEnabled || !unlocked) return;
          try {
            var p = Math.max(0.12, Math.min(1.0, prox || 0.4));
            var now = actx.currentTime;
            var vol = (isFestiveBurst ? 0.16 : 0.11) * p;
            // Joyful double car-horn ("bip-bip!") + subtle zurna harmonic trill
            var freqs = isFestiveBurst ? [523.25, 659.25, 783.99] : [440, 554.37];
            for (var fi = 0; fi < freqs.length; fi++) {
              var osc = actx.createOscillator();
              var g = actx.createGain();
              osc.type = isFestiveBurst ? 'triangle' : 'sawtooth';
              var flt = actx.createBiquadFilter();
              flt.type = 'lowpass';
              flt.frequency.value = 1850;
              var t0 = now + (isFestiveBurst ? fi * 0.065 : 0);
              var dur = isFestiveBurst ? 0.15 : 0.12;
              osc.frequency.setValueAtTime(freqs[fi], t0);
              g.gain.setValueAtTime(0.0001, t0);
              g.gain.linearRampToValueAtTime(vol, t0 + 0.018);
              g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
              osc.connect(flt);
              flt.connect(g);
              g.connect(actx.destination);
              osc.start(t0);
              osc.stop(t0 + dur + 0.02);
              if (!isFestiveBurst) {
                // Second quick beep of "bip-bip!"
                var osc2 = actx.createOscillator();
                var g2 = actx.createGain();
                osc2.type = 'sawtooth';
                var t2 = now + 0.16;
                osc2.frequency.setValueAtTime(freqs[fi] * 1.02, t2);
                g2.gain.setValueAtTime(0.0001, t2);
                g2.gain.linearRampToValueAtTime(vol * 1.08, t2 + 0.018);
                g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.16);
                osc2.connect(flt);
                flt.connect(g2);
                g2.connect(actx.destination);
                osc2.start(t2);
                osc2.stop(t2 + 0.18);
              }
            }
          } catch (e) {}
        },
        playSfx: function (key) { playOneShot(key, 0.6, 1.0); },
      };
    })();

    // =========================================================================
    // 3. PHYSICS & WORLD CONFIGURATION
    // =========================================================================
    var FIXED_DT = 1 / 60;
    var GRAVITY = -16.8;
    var BASE_PPM = 46;
    var ROAD_THICKNESS_M = 0.34;
    var FUEL_EMPTY_GRACE_SEC = 1.25;

    var activeConfig = BOOT.config;
    var spriteLayout = BOOT.spriteLayout;
    var P = activeConfig.stats;
    var PASSIVE = activeConfig.passiveBonus || {};
    var isFull4x4MudGrip =
      !!PASSIVE.mudSnowImmunity ||
      activeConfig.vehicleId === 'car_niva' ||
      activeConfig.vehicleId === 'car_sorento' ||
      activeConfig.vehicleId === 'car_gclass';

    var width = window.innerWidth || 844;
    var height = window.innerHeight || 390;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    function resizeCanvas() {
      width = window.innerWidth || 844;
      height = window.innerHeight || 390;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // =========================================================================
    // 4. UNIQUE 9-MAP TERRAIN + WOBBLY WOODEN SUSPENSION BRIDGES
    // =========================================================================
    var mapSeedOffset = (function () {
      var s = activeConfig.mapId || 'map_bulvar';
      var hash = 0;
      for (var i = 0; i < s.length; i++) hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
      return Math.abs(hash % 97) * 0.17;
    })();

    var bridges = [];
    var nextBridgeX = 165;

    function createBridge(startX) {
      var len = 24;
      var segs = 12;
      var yStart = baseTerrainHeight(startX);
      var yEnd = baseTerrainHeight(startX + len);
      var nodes = [];
      for (var i = 0; i <= segs; i++) {
        var t = i / segs;
        // Soft smoothstep sag that meets both anchors with zero V-lip angle
        var sag = Math.pow(Math.sin(t * Math.PI), 1.75) * 0.36;
        var restY = yStart + (yEnd - yStart) * t - sag;
        nodes.push({
          x: startX + t * len,
          restY: restY,
          y: restY,
          vy: 0,
          pinned: i === 0 || i === segs,
        });
      }
      return { startX: startX, endX: startX + len, segs: segs, nodes: nodes };
    }

    function findBridgeAt(x) {
      for (var i = 0; i < bridges.length; i++) {
        var b = bridges[i];
        if (x >= b.startX && x <= b.endX) return b;
      }
      return null;
    }

    function bridgeDeckHeight(b, x) {
      var t = (x - b.startX) / (b.endX - b.startX);
      var f = Math.max(0, Math.min(b.segs - 0.001, t * b.segs));
      var idx = Math.floor(f);
      var frac = f - idx;
      return b.nodes[idx].y + (b.nodes[idx + 1].y - b.nodes[idx].y) * frac;
    }

    function applyWheelLoadToBridge(wx, loadForce, dt) {
      var b = findBridgeAt(wx);
      if (!b) return;
      var t = (wx - b.startX) / (b.endX - b.startX);
      var f = t * b.segs;
      var idx = Math.floor(f);
      var frac = f - idx;
      var impulse = Math.min(18, loadForce * 0.00055) * dt;
      if (idx > 0 && idx < b.segs) b.nodes[idx].vy -= impulse * (1 - frac);
      if (idx + 1 > 0 && idx + 1 < b.segs) b.nodes[idx + 1].vy -= impulse * frac;
    }

    function stepBridges(dt) {
      for (var i = 0; i < bridges.length; i++) {
        var b = bridges[i];
        var n = b.nodes;
        for (var j = 1; j < n.length - 1; j++) {
          var node = n[j];
          var neighborAvg = (n[j - 1].y + n[j + 1].y) * 0.5;
          var fRest = (node.restY - node.y) * 34;
          var fTension = (neighborAvg - node.y) * 95;
          var fDamp = -node.vy * 5.2;
          node.vy += (fRest + fTension + fDamp) * dt;
        }
        for (var k = 1; k < n.length - 1; k++) {
          n[k].y += n[k].vy * dt;
          if (n[k].y < n[k].restY - 1.45) {
            n[k].y = n[k].restY - 1.45;
            if (n[k].vy < 0) n[k].vy *= -0.25;
          }
        }
      }
    }

    function isInMudPatch(x) {
      // Strictly restricted to map_lenkeran only
      if (activeConfig.mapId !== 'map_lenkeran' || !activeConfig.hasMudPatches || x < 78) return false;
      if (findBridgeAt(x)) return false;
      var cycle = ((x - 78) % 145 + 145) % 145;
      return cycle < 30;
    }

    function isInSnowPatch(x) {
      // Strictly restricted to map_shahdag only (never trigger on sunny rocky map_xinaliq!)
      if (activeConfig.mapId !== 'map_shahdag' || !activeConfig.hasSnowPatches || x < 55) return false;
      if (findBridgeAt(x)) return false;
      return true;
    }

    function speedBumpHeight(x) {
      if (!activeConfig.hasSpeedBumps || x < 90) return 0;
      var period = activeConfig.mapId === 'map_night_f1' ? 175 : 195;
      var m = ((x - 90) % period + period) % period;
      if (activeConfig.mapId !== 'map_night_f1' && m < 2.2) {
        return 0.28 * Math.sin((m / 2.2) * Math.PI);
      }
      if (m > 78 && m < 94) {
        var r = (m - 78) / 16;
        var rampH = activeConfig.mapId === 'map_night_f1' ? 1.75 : 1.38;
        return rampH * Math.pow(Math.sin(r * Math.PI * 0.5), 1.4) * (1 - Math.max(0, (r - 0.85) / 0.15));
      }
      return 0;
    }

    function baseTerrainHeight(x) {
      if (x <= 8) return 0;
      var dist = Math.max(0, x - 8);
      var mapId = activeConfig.mapId;
      var o = mapSeedOffset;

      // Welcoming smooth 0-100m opening zone before escalating cleanly across zones
      var startRamp = Math.min(1, dist / 95);
      startRamp = startRamp * startRamp * (3 - 2 * startRamp);
      var diff = Math.min(1, dist / 1200);

      // Zone II (450m+) & Zone III (750m+) progressive steep climbs & deeper dips/craters
      var zone2 = Math.max(0, Math.min(1, (dist - 360) / 140));
      zone2 = zone2 * zone2 * (3 - 2 * zone2);
      var zone3 = Math.max(0, Math.min(1, (dist - 680) / 160));
      zone3 = zone3 * zone3 * (3 - 2 * zone3);

      // Lively jump-crest boost kicking in smoothly after 160m
      var jumpZone = Math.max(0, Math.min(1, (dist - 150) / 120));
      jumpZone = jumpZone * jumpZone * (3 - 2 * jumpZone);

      var amp = 0.58 + startRamp * (1.42 + diff * 3.65) + zone2 * 0.85 + zone3 * 1.15;
      if (mapId === 'map_night_f1') {
        amp = 0.36 + startRamp * (0.90 + diff * 2.25) + zone2 * 0.55 + zone3 * 0.75;
      } else if (mapId === 'map_bulvar') {
        amp = 0.45 + startRamp * (1.15 + diff * 2.75) + zone2 * 0.68 + zone3 * 0.90;
      } else if (mapId === 'map_xinaliq') {
        amp = 0.72 + startRamp * (1.85 + diff * 4.45) + zone2 * 1.05 + zone3 * 1.35;
      } else if (mapId === 'map_shahdag' || mapId === 'map_gobustan') {
        amp = 0.65 + startRamp * (1.68 + diff * 4.05) + zone2 * 0.95 + zone3 * 1.25;
      }

      var h =
        Math.sin(x * 0.048 + o) * amp * 0.54 +
        Math.sin(x * 0.102 + 1.1 + o) * amp * 0.31 +
        Math.cos(x * 0.185 + 0.5 + o) * amp * 0.15;

      // Exciting jump crests from 160m+ & deeper valley dips/craters in Zona II/III
      if (jumpZone > 0) {
        h += Math.sin(x * 0.138 + o * 1.7) * (0.72 + diff * 0.78 + zone2 * 0.42) * jumpZone;
      }
      if (zone2 > 0) {
        h -= Math.pow(Math.max(0, Math.sin(x * 0.072 + o * 0.6)), 3) * (1.15 * zone2 + 0.95 * zone3);
      }

      if (mapId === 'map_xinaliq' || mapId === 'map_shahdag' || mapId === 'map_gobustan') {
        h += Math.sin(x * 0.024 + o) * (1.15 + diff * 2.65) * startRamp;
      }

      if (activeConfig.hasCobbleBumps && x > 18) {
        h += Math.sin(x * 1.75) * 0.052 + Math.cos(x * 3.25) * 0.026;
      }

      if (activeConfig.hasSpeedBumps) {
        h += speedBumpHeight(x) * (activeConfig.riderType === 'moto' ? 0.56 : 1.0);
      }

      return h;
    }

    function terrainHeight(x) {
      var blendM = 1.25; // ~55px smooth Hermite entry/exit ramp
      for (var i = 0; i < bridges.length; i++) {
        var b = bridges[i];
        if (x >= b.startX && x <= b.endX) {
          var deckY = bridgeDeckHeight(b, x);
          if (x - b.startX < blendM) {
            var u = (x - b.startX) / blendM;
            var s = u * u * (3 - 2 * u);
            return baseTerrainHeight(x) * (1 - s) + deckY * s;
          }
          if (b.endX - x < blendM) {
            var v = (b.endX - x) / blendM;
            var s2 = v * v * (3 - 2 * v);
            return baseTerrainHeight(x) * (1 - s2) + deckY * s2;
          }
          return deckY;
        }
        // Smooth approach/exit lip outside bridge anchors
        if (x >= b.startX - blendM && x < b.startX) {
          var a = (x - (b.startX - blendM)) / blendM;
          var sa = a * a * (3 - 2 * a);
          var anchorY = b.nodes[0].y;
          return baseTerrainHeight(x) * (1 - sa * 0.45) + anchorY * (sa * 0.45);
        }
        if (x > b.endX && x <= b.endX + blendM) {
          var e = 1 - (x - b.endX) / blendM;
          var se = e * e * (3 - 2 * e);
          var endAnchorY = b.nodes[b.segs].y;
          return baseTerrainHeight(x) * (1 - se * 0.45) + endAnchorY * (se * 0.45);
        }
      }
      return baseTerrainHeight(x);
    }

    function ravineFloorHeight(x) {
      var b = findBridgeAt(x);
      if (!b) return baseTerrainHeight(x);
      var t = (x - b.startX) / (b.endX - b.startX);
      var dip = Math.sin(t * Math.PI) * 5.2;
      var yStart = baseTerrainHeight(b.startX);
      var yEnd = baseTerrainHeight(b.endX);
      return yStart + (yEnd - yStart) * t - dip;
    }

    function terrainSlope(x) {
      var eps = 0.14;
      return (terrainHeight(x + eps) - terrainHeight(x - eps)) / (2 * eps);
    }

    function terrainNormal(x) {
      var s = terrainSlope(x);
      var invLen = 1 / Math.hypot(-s, 1);
      return { nx: -s * invLen, ny: invLen, tx: invLen, ty: s * invLen };
    }

    // =========================================================================
    // 5. SIMULATION STATE
    // =========================================================================
    var controls = { throttle: 0, brake: 0, nitro: 0 };
    var isPaused = false;
    var isGameOver = false;
    var gameOverReason = null;

    var car = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, omega: 0 };
    var prevCar = { x: 0, y: 0, angle: 0 };

    var rearWheel = { x: 0, y: 0, vx: 0, vy: 0, rotation: 0, omega: 0, grounded: false, compression: 0, strutLen: P.strutRest };
    var frontWheel = { x: 0, y: 0, vx: 0, vy: 0, rotation: 0, omega: 0, grounded: false, compression: 0, strutLen: P.strutRest };
    var prevRearWheel = { x: 0, y: 0, rotation: 0, strutLen: P.strutRest };
    var prevFrontWheel = { x: 0, y: 0, rotation: 0, strutLen: P.strutRest };

    var driverBob = { y: 0, vy: 0, lean: 0 };
    var cam = { x: 2, y: 1.5, zoom: 1, shake: 0 };
    var prevCam = { x: 2, y: 1.5, zoom: 1 };

    var fuel = 100;
    var fuelEmptyTimer = 0;
    var runCoins = 0;
    var maxDistance = 0;
    var frozenDistance = 0;
    var turboRemaining = 0;
    var nitroCharge = 0;
    var nitroActive = false;
    var maxTurboDuration = 3.0 * (PASSIVE.nitroDurationMultiplier || 1);
    var gaugeRpm = 0.12;

    // Stunts & Live Air-Time tiers
    var airTime = 0;
    var airAngleAccum = 0;
    var airTierAwarded = 0; // 0 -> 1 (+10) -> 2 (+25) -> 3 (+50)
    var wheelieTime = 0;

    // Xəzri wind & Radar flash
    var windTimer = 7.5;
    var windPhase = 'CALM';
    var windStrength = 0;
    var radarFlashAlpha = 0;

    // World entities
    var pickups = [];
    var nextCoinClusterX = 28;
    var nextFuelX = 140;
    var nextTurboX = 235;
    var propsList = [];
    var nextPropX = 18;
    var landmarksList = [];
    var nextLandmarkX = 75;
    var radars = [];
    var nextRadarX = 155;
    var milestones = [];
    var nextMilestoneDist = 200;
    var particles = [];
    var popups = [];

    // Ambient life (weather flakes/drops, flapping seagulls, Caspian ships, Baku Eye, airplane contrail)
    var weatherDrops = [];
    var seagulls = [
      { x: 0.16, y: 0.16, speed: 0.026, phase: 0.0, scale: 0.92 },
      { x: 0.38, y: 0.12, speed: 0.033, phase: 0.14, scale: 0.78 },
      { x: 0.62, y: 0.21, speed: 0.023, phase: 0.22, scale: 1.04 },
      { x: 0.84, y: 0.15, speed: 0.031, phase: 0.08, scale: 0.84 },
      { x: 1.04, y: 0.24, speed: 0.028, phase: 0.19, scale: 0.96 },
    ];
    var caspianShips = [
      { offset: 0.24, speed: 0.0042, scale: 0.92, phase: 0.4, dir: 1 },
      { offset: 0.78, speed: 0.0031, scale: 0.74, phase: 2.3, dir: -1 },
    ];
    var ferrisAngle = 0;
    var plane = { x: -0.2, y: 0.11, active: true };

    // Adaptive FPS tracker
    var lowFpsMode = false;
    var fpsHistory = [];
    var displayFps = 60;
    var hudTimer = 0;
    var simTime = 0;

    function initWeatherDrops() {
      weatherDrops = [];
      var w = activeConfig.weather;
      if (w !== 'snow' && w !== 'rain') return;
      var count = w === 'snow' ? 42 : 48;
      for (var i = 0; i < count; i++) {
        weatherDrops.push({
          x: Math.random() * width,
          y: Math.random() * height,
          v: w === 'snow' ? 28 + Math.random() * 35 : 320 + Math.random() * 160,
          r: w === 'snow' ? 1.6 + Math.random() * 2.4 : 11 + Math.random() * 8,
          drift: (Math.random() - 0.5) * 26,
        });
      }
    }
    initWeatherDrops();

    function postToRN(msg) {
      var serialized = JSON.stringify(msg);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(serialized);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(serialized, '*');
      }
    }

    function addPopup(worldX, worldY, text, color, scale, isBanner) {
      if (isBanner) {
        // Prioritized 2-slot HUD banner queue (never more than 2 simultaneous banners, zero overlap)
        var activeBanners = [];
        for (var b = 0; b < popups.length; b++) {
          if (popups[b].isBanner) activeBanners.push(b);
        }
        if (activeBanners.length >= 2) {
          popups.splice(activeBanners[0], 1);
        }
        var usedB = Object.create(null);
        for (var j = 0; j < popups.length; j++) {
          if (popups[j].isBanner) usedB[popups[j].slot] = true;
        }
        var bSlot = usedB[0] ? 1 : 0;
        popups.push({
          x: worldX, y: worldY, text: text,
          color: color || '#FFD86B', scale: scale || 1.15,
          slot: bSlot, isBanner: true,
          life: 1.55, maxLife: 1.55,
        });
        return;
      }

      var usedSlots = Object.create(null);
      for (var i = 0; i < popups.length; i++) {
        if (!popups[i].isBanner) usedSlots[popups[i].slot] = true;
      }
      var slot = 0;
      while (usedSlots[slot] && slot < 4) slot++;
      popups.push({
        x: worldX, y: worldY, text: text,
        color: color || '#FFD86B', scale: scale || 1,
        slot: slot, isBanner: false,
        life: 1.15, maxLife: 1.15,
      });
    }

    function spawnParticle(x, y, vx, vy, size, color, life, gravityMul, isConfetti) {
      var cap = lowFpsMode ? 42 : 115;
      if (particles.length >= cap) return;
      if (lowFpsMode && !isConfetti && Math.random() < 0.5) return;
      particles.push({
        x: x, y: y, vx: vx, vy: vy,
        size: size, color: color,
        life: life, maxLife: life,
        gMul: gravityMul !== undefined ? gravityMul : 0.4,
        confetti: !!isConfetti,
        rot: Math.random() * Math.PI * 2,
      });
    }

    function burstConfetti(worldX, worldY) {
      var colors = ['#FACC15', '#38BDF8', '#4ADE80', '#FB7185', '#F97316', '#FFFFFF'];
      var count = lowFpsMode ? 14 : 28;
      for (var i = 0; i < count; i++) {
        var ang = Math.PI * 0.15 + Math.random() * Math.PI * 0.7;
        var spd = 4 + Math.random() * 7;
        spawnParticle(
          worldX, worldY + 1.2,
          Math.cos(ang) * spd, Math.sin(ang) * spd,
          4 + Math.random() * 3,
          colors[i % colors.length],
          1.2 + Math.random() * 0.5,
          0.32,
          true
        );
      }
    }

    function getMilestoneBonus(dist) {
      if (dist <= 200) return 60;
      if (dist <= 400) return 100;
      if (dist <= 600) return 150;
      if (dist <= 800) return 200;
      return 250;
    }

    // Enforce >= 7.5m (~345px) horizontal separation between props, radars, and major landmarks
    function isClearOfStructures(x, minDistM) {
      var sep = minDistM || 7.5;
      for (var i = 0; i < landmarksList.length; i++) {
        if (Math.abs(x - landmarksList[i].x) < sep) return false;
      }
      for (var j = 0; j < radars.length; j++) {
        if (Math.abs(x - radars[j].x) < sep) return false;
      }
      for (var k = 0; k < propsList.length; k++) {
        if (Math.abs(x - propsList[k].x) < sep) return false;
      }
      return true;
    }

    function spawnWorldAhead(targetX) {
      // 1. Suspension bridges on mountain/valley maps (introduced by 220m)
      if (activeConfig.hasBridges) {
        while (nextBridgeX < targetX) {
          bridges.push(createBridge(nextBridgeX));
          nextBridgeX += 225 + Math.random() * 75;
        }
      }

      // 2. Distance level milestones (200m, 400m, 600m, 800m, then every 400m)
      while (nextMilestoneDist + 2 < targetX) {
        milestones.push({
          dist: nextMilestoneDist,
          x: nextMilestoneDist + 2,
          crossed: false,
        });
        nextMilestoneDist += nextMilestoneDist < 800 ? 200 : 400;
      }

      // 3. Grounded Landmarks anchored flush onto terrainHeight(x) (spawned first so props yield to them)
      var lmKeys = activeConfig.landmarkKeys || [];
      if (lmKeys.length > 0) {
        while (nextLandmarkX < targetX) {
          if (!findBridgeAt(nextLandmarkX) && isClearOfStructures(nextLandmarkX, 9.0)) {
            var lmKey = lmKeys[landmarksList.length % lmKeys.length];
            landmarksList.push({
              key: lmKey,
              x: nextLandmarkX,
              y: terrainHeight(nextLandmarkX),
            });
          }
          nextLandmarkX += 155 + Math.random() * 75;
        }
      }

      // 4. Interactive Speed Radars on asphalt/highway maps
      if (activeConfig.hasRadarCameras) {
        while (nextRadarX < targetX) {
          if (!findBridgeAt(nextRadarX) && isClearOfStructures(nextRadarX, 8.0)) {
            radars.push({ x: nextRadarX, triggered: false });
          }
          nextRadarX += 190 + Math.random() * 60;
        }
      }

      // 5. Road Pickups: Collectible Cargo (Qarpız / Göyçay Narı) in Cargo mode, Coins in VIP Novruz Xonçası & other modes
      if (activeConfig.missionId === 'mission_watermelon' && (activeConfig.cargoType || 'watermelon') !== 'novruz_xonca') {
        while (nextCoinClusterX < targetX) {
          var wCount = Math.random() < 0.45 ? 2 : 1;
          var wSpacing = 3.2;
          var wBaseX = nextCoinClusterX;
          for (var wi = 0; wi < wCount; wi++) {
            var wx = wBaseX + wi * wSpacing;
            var wGroundY = terrainHeight(wx);
            pickups.push({
              kind: 'WATERMELON',
              x: wx,
              y: wGroundY + 0.68,
              value: 1,
              taken: false,
            });
          }
          nextCoinClusterX += 24 + Math.random() * 14;
        }
      } else {
        while (nextCoinClusterX < targetX) {
          var count = 4 + Math.floor(Math.random() * 3);
          var spacing = 2.7;
          var tier =
            nextCoinClusterX > 650 ? 25 :
            nextCoinClusterX > 380 ? 15 :
            nextCoinClusterX > 180 ? 10 : 5;
          var baseX = nextCoinClusterX;
          for (var i = 0; i < count; i++) {
            var cx = baseX + i * spacing;
            var groundY = terrainHeight(cx);
            var arc = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 1.05;
            var cy = Math.max(groundY + 0.72, groundY + 0.65 + arc);
            pickups.push({ kind: 'COIN', x: cx, y: cy, value: tier, taken: false });
          }
          nextCoinClusterX += 38 + Math.random() * 24;
        }
      }

      // 6. Progressive Fuel canister spacing (~130m early -> ~165m mid -> ~195m late)
      while (nextFuelX < targetX) {
        var fx = nextFuelX;
        pickups.push({ kind: 'FUEL', x: fx, y: terrainHeight(fx) + 0.8, value: 0, taken: false });
        var fuelStep = fx < 300 ? 128 + Math.random() * 14 : fx < 650 ? 158 + Math.random() * 18 : 186 + Math.random() * 20;
        nextFuelX += fuelStep;
      }

      // 7. Armudu Tea Nitro every 220-280m
      while (nextTurboX < targetX) {
        var tx = nextTurboX;
        pickups.push({ kind: 'TURBO', x: tx, y: terrainHeight(tx) + 0.9, value: 0, taken: false });
        nextTurboX += 220 + Math.random() * 60;
      }

      // 7B. Rare gleaming Qara Qızıl oil-drop pickups every 350-450m (fun jump arcs / after bridges)
      while (nextBlackGoldX < targetX) {
        var bx = nextBlackGoldX;
        pickups.push({ kind: 'BLACK_GOLD', x: bx, y: terrainHeight(bx) + 1.38, value: 1, taken: false });
        nextBlackGoldX += 350 + Math.random() * 100;
      }

      // 8. Scoped roadside props anchored flush onto terrainHeight(x) with >= 7.5m clearance from landmarks
      var pKeys = activeConfig.propKeys || [];
      if (pKeys.length > 0) {
        while (nextPropX < targetX) {
          if (!findBridgeAt(nextPropX) && isClearOfStructures(nextPropX, 7.5)) {
            var pk = pKeys[Math.floor(Math.random() * pKeys.length)];
            propsList.push({
              key: pk,
              x: nextPropX,
              y: terrainHeight(nextPropX),
              scale: 0.92 + Math.random() * 0.22,
            });
          }
          nextPropX += 28 + Math.random() * 24;
        }
      }

      // Prune behind camera
      var cullX = car.x - 65;
      while (pickups.length > 0 && pickups[0].x < cullX) pickups.shift();
      while (propsList.length > 0 && propsList[0].x < cullX) propsList.shift();
      while (landmarksList.length > 0 && landmarksList[0].x < cullX) landmarksList.shift();
      while (radars.length > 0 && radars[0].x < cullX) radars.shift();
      while (milestones.length > 0 && milestones[0].x < cullX) milestones.shift();
      while (bridges.length > 0 && bridges[0].endX < cullX) bridges.shift();
    }

    var pbFlagCrossed = false;
    var roadCoins = 0;
    var stuntMilestoneCoins = 0;
    var radarCoins = 0;
    var runBlackGold = 0;
    var reviveInvulnTimer = 0;
    var nextBlackGoldX = 360;
    var lastStuntAwardTime = -10;
    var shownFirstNitroHint = false;

    function resetRun() {
      isGameOver = false;
      gameOverReason = null;
      fuel = 100;
      fuelEmptyTimer = 0;
      runCoins = 0;
      roadCoins = 0;
      stuntMilestoneCoins = 0;
      radarCoins = 0;
      runBlackGold = 0;
      reviveInvulnTimer = 0;
      lastStuntAwardTime = -10;
      maxDistance = 0;
      frozenDistance = 0;
      turboRemaining = 0;
      nitroCharge = 0;
      nitroActive = false;
      controls.nitro = 0;
      gaugeRpm = 0.12;
      airTime = 0;
      airAngleAccum = 0;
      airTierAwarded = 0;
      wheelieTime = 0;
      windTimer = 7.0;
      windPhase = 'CALM';
      windStrength = 0;
      radarFlashAlpha = 0;
      pbFlagCrossed = false;

      var startX = 2.0;
      var groundY = baseTerrainHeight(startX);
      car.x = startX;
      car.y = groundY + P.wheelRadius + P.strutRest + P.mountY + 0.12;
      car.vx = 0; car.vy = 0; car.angle = 0; car.omega = 0;

      rearWheel.x = car.x + P.rearMountX;
      rearWheel.y = groundY + P.wheelRadius;
      rearWheel.vx = 0; rearWheel.vy = 0; rearWheel.rotation = 0; rearWheel.omega = 0;
      rearWheel.grounded = true; rearWheel.compression = 0; rearWheel.strutLen = P.strutRest;

      frontWheel.x = car.x + P.frontMountX;
      frontWheel.y = groundY + P.wheelRadius;
      frontWheel.vx = 0; frontWheel.vy = 0; frontWheel.rotation = 0; frontWheel.omega = 0;
      frontWheel.grounded = true; frontWheel.compression = 0; frontWheel.strutLen = P.strutRest;

      driverBob.y = 0; driverBob.vy = 0; driverBob.lean = 0;
      cam.x = car.x + 3.2; cam.y = car.y + 0.9; cam.zoom = 1.0; cam.shake = 0;

      snapshotPrevState();

      bridges = [];
      pickups = [];
      propsList = [];
      landmarksList = [];
      radars = [];
      milestones = [];
      particles = [];
      popups = [];
      nextBridgeX = 205;
      nextCoinClusterX = 26;
      nextFuelX = 132;
      nextTurboX = 230;
      nextBlackGoldX = 360;
      nextPropX = 18;
      nextLandmarkX = 75;
      nextRadarX = 155;
      nextMilestoneDist = 200;

      // Reset Local Missions state (dynamic 4/8/20 for Qarpız/Nar or 1 VIP tray for Novruz Xonçası)
      MELON_MAX_COUNT = getCargoMaxCount();
      var starterCount = (activeConfig.cargoType || 'watermelon') === 'novruz_xonca' ? 1 : 2;
      melons = [];
      for (var miInit = 0; miInit < MELON_MAX_COUNT; miInit++) {
        melons.push({
          intact: miInit < starterCount,
          slot: miInit,
          offsetX: (miInit % 4 - 1.5) * 0.18,
          tilt: 0,
          vel: 0,
          popScale: 1,
        });
      }
      fallingMelons = [];
      smashedMelons = [];
      melonPopCooldown = 0;
      xoncaWarned = false;
      xoncaShakeTimer = 0;
      nextBazaarDist = 500;
      bazaarPending = null;
      smoothLandingGraceTimer = 0;
      lastLandingImpactVy = 0;
      // Reset 3-Vehicle Wedding Convoy & Şənlik Festivity state
      convoyLeadX = 108;
      convoySpeed = 13.4;
      convoyCars = [
        { key: 'convoy_bride_car', offset: 0, x: convoyLeadX, y: terrainHeight(convoyLeadX), angle: 0, bouncePhase: 0, widthM: 3.35 },
        { key: 'convoy_flower_07', offset: -12.5, x: convoyLeadX - 12.5, y: terrainHeight(convoyLeadX - 12.5), angle: 0, bouncePhase: 2.1, widthM: 3.1 },
        { key: 'convoy_zurna_pickup', offset: -25.0, x: convoyLeadX - 25.0, y: terrainHeight(convoyLeadX - 25.0), angle: 0, bouncePhase: 4.2, widthM: 3.4 },
      ];
      weddingFestivity = 0;
      festivityBurstCooldown = 0;
      wasNitroActive = false;
      weddingHornTimer = 1.6;
      weddingNoteTimer = 0.25;
      weddingHornBubbles = [];
      weddingNotes = [];
      nitroFlameLevel = 0;
      runSmoothLandings = 0;
      ghostRecSamples = [];
      ghostSampleTimer = 0;
      ghostPlayCursor = 0;

      spawnWorldAhead(car.x + 190);
    }

    var runSmoothLandings = 0;
    var ghostRecSamples = [];
    var ghostSampleTimer = 0;
    var ghostPlayCursor = 0;
    var xoncaWarned = false;
    var xoncaShakeTimer = 0;

    function getCargoMaxCount() {
      if ((activeConfig.cargoType || 'watermelon') === 'novruz_xonca') return 1;
      if (activeConfig.vehicleId === 'car_moped') return 4;
      if (activeConfig.vehicleId === 'car_truck_village') return 20;
      return 8;
    }

    var MELON_MAX_COUNT = getCargoMaxCount();
    var melons = [];
    var fallingMelons = [];
    var smashedMelons = [];
    var melonPopCooldown = 0;
    var nextBazaarDist = 500;
    var bazaarPending = null;
    var smoothLandingGraceTimer = 0;
    var lastLandingImpactVy = 0;

    function getBazaarMultiplier(dist) {
      if (dist >= 2000) return 3.5;
      if (dist >= 1500) return 2.4;
      if (dist >= 1000) return 1.6;
      return 1.0;
    }

    function getBazaarBlackGold(dist) {
      if (dist >= 2000) return 5;
      if (dist >= 1500) return 3;
      if (dist >= 1000) return 2;
      return 0;
    }

    var convoyLeadX = 108;
    var convoySpeed = 13.4;
    var convoyCars = [];
    var weddingFestivity = 0;
    var festivityBurstCooldown = 0;
    var wasNitroActive = false;
    var weddingHornTimer = 1.6;
    var weddingNoteTimer = 0.25;
    var weddingHornBubbles = [];
    var weddingNotes = [];
    var nitroFlameLevel = 0;

    function awardFestivityBurst(reasonLabel) {
      if (activeConfig.missionId !== 'mission_wedding' || isGameOver) return;
      if (festivityBurstCooldown > 0) return;
      var convoyCenterX = convoyLeadX - 12.5;
      if (Math.abs(convoyCenterX - car.x) > 145) return;
      festivityBurstCooldown = 1.6;
      weddingFestivity = Math.min(100, weddingFestivity + 15);
      AudioEngine.playWeddingHorn(0.95, true);
      burstConfetti(car.x, car.y + 1.6);
      addPopup(
        car.x,
        car.y + 2.45,
        '🎊 +15% ŞƏNLİK! (' + reasonLabel + ')',
        '#FDE047',
        1.16,
        true
      );
    }

    function snapshotPrevState() {
      prevCar.x = car.x; prevCar.y = car.y; prevCar.angle = car.angle;
      prevRearWheel.x = rearWheel.x; prevRearWheel.y = rearWheel.y; prevRearWheel.rotation = rearWheel.rotation; prevRearWheel.strutLen = rearWheel.strutLen;
      prevFrontWheel.x = frontWheel.x; prevFrontWheel.y = frontWheel.y; prevFrontWheel.rotation = frontWheel.rotation; prevFrontWheel.strutLen = frontWheel.strutLen;
      prevCam.x = cam.x; prevCam.y = cam.y; prevCam.zoom = cam.zoom;
    }

    function capturePolaroidSnapshot() {
      if (activeConfig.crashPhotoEnabled === false) return '';
      try {
        // Frame camera cleanly onto the vehicle & road with zero shake before synchronous capture
        var savedCamX = cam.x, savedCamY = cam.y, savedZoom = cam.zoom, savedShake = cam.shake;
        var gSnap = terrainHeight(car.x);
        cam.x = car.x + 0.9;
        cam.y = Math.max(car.y + 0.45, gSnap + 1.05);
        cam.zoom = 0.96;
        cam.shake = 0;
        snapshotPrevState();
        render(1.0);
        var uri = canvas.toDataURL('image/jpeg', 0.72);
        cam.x = savedCamX; cam.y = savedCamY; cam.zoom = savedZoom; cam.shake = savedShake;
        return uri;
      } catch (e) {
        return '';
      }
    }

    function triggerGameOver(reason, extra) {
      if (isGameOver) return;
      isGameOver = true;
      gameOverReason = reason;
      frozenDistance = Math.max(0, Math.floor(car.x - 2));
      maxDistance = Math.max(maxDistance, frozenDistance);
      if (reason === 'CRASH') {
        cam.shake = 0.45;
        AudioEngine.playCrash();
      }
      var snapshotUri = capturePolaroidSnapshot();
      var payload = {
        reason: reason,
        distance: frozenDistance,
        maxDistance: maxDistance,
        runCoins: runCoins,
        runBlackGold: runBlackGold,
        coinBreakdown: {
          road: roadCoins,
          stuntsAndMilestones: stuntMilestoneCoins,
          radar: radarCoins,
        },
        snapshotUri: snapshotUri || undefined,
        smoothLandings: runSmoothLandings,
        ghostSamples:
          !activeConfig.missionId && ghostRecSamples.length >= 2
            ? ghostRecSamples
            : undefined,
      };
      if (extra) {
        if (extra.missionId) payload.missionId = extra.missionId;
        if (typeof extra.missionSuccess === 'boolean') payload.missionSuccess = extra.missionSuccess;
        if (extra.missionTitle) payload.missionTitle = extra.missionTitle;
        if (extra.missionSubtitle) payload.missionSubtitle = extra.missionSubtitle;
        if (typeof extra.missionBonusCoins === 'number') payload.missionBonusCoins = extra.missionBonusCoins;
        if (typeof extra.missionBonusBlackGold === 'number') payload.missionBonusBlackGold = extra.missionBonusBlackGold;
      }
      postToRN({
        type: 'GAME_OVER',
        payload: payload,
      });
    }

    // =========================================================================
    // 6. FIXED-TIMESTEP VEHICLE PHYSICS (1/60s)
    // =========================================================================
    function stepWheel(wheel, mountLocalX, driveShare, gripMul, throttleOn, brakeOn, turboMul, dt) {
      var cosA = Math.cos(car.angle);
      var sinA = Math.sin(car.angle);

      var mx = car.x + mountLocalX * cosA - (-P.mountY) * sinA;
      var my = car.y + mountLocalX * sinA + (-P.mountY) * cosA;
      var sx = sinA;
      var sy = -cosA;

      var maxWx = mx + sx * P.strutMax;
      var maxWy = my + sy * P.strutMax;

      var groundY = terrainHeight(maxWx);
      var contactY = groundY + P.wheelRadius;
      var wasGrounded = wheel.grounded;

      var len = P.strutMax;
      if (maxWy <= contactY) {
        wheel.grounded = true;
        var vertPen = contactY - maxWy;
        var denom = Math.max(0.32, Math.abs(sy));
        len = P.strutMax - vertPen / denom;
      } else {
        wheel.grounded = false;
      }

      var hitHardStop = false;
      if (len < P.strutMin) { len = P.strutMin; hitHardStop = true; }
      if (len > P.strutMax) len = P.strutMax;

      var wx = mx + sx * len;
      var wy = my + sy * len;
      if (wheel.grounded) {
        var exactG = terrainHeight(wx) + P.wheelRadius;
        if (wy < exactG) wy = exactG;
      }

      wheel.x = wx;
      wheel.y = wy;
      wheel.strutLen = len;
      wheel.compression = Math.max(0, P.strutRest - len);

      var rx = mx - car.x;
      var ry = my - car.y;
      var mvx = car.vx - car.omega * ry;
      var mvy = car.vy + car.omega * rx;

      if (!wheel.grounded) {
        if (throttleOn && driveShare > 0 && fuel > 0) {
          wheel.omega += (38 * driveShare * turboMul) * dt;
        } else if (brakeOn) {
          wheel.omega *= Math.max(0, 1 - 10 * dt);
        } else {
          wheel.omega *= Math.max(0, 1 - 2.2 * dt);
        }
        wheel.omega = Math.max(-35, Math.min(68, wheel.omega));
        wheel.rotation += wheel.omega * dt;
        return { fx: 0, fy: 0, torque: 0, normalForce: 0, inMud: false, inSnow: false };
      }

      var n = terrainNormal(wx);
      var vNorm = mvx * n.nx + mvy * n.ny;
      var vTan = mvx * n.tx + mvy * n.ty;

      if (!wasGrounded && vNorm < -3.0) {
        if (-vNorm > lastLandingImpactVy) lastLandingImpactVy = -vNorm;
        var impact = Math.min(1, (-vNorm - 2.6) / 9.0);
        AudioEngine.playBump(impact);
        // Proportional landing micro-shake (2–6px, decays cleanly in ~180ms)
        cam.shake = Math.max(cam.shake, 0.08 + impact * 0.22);
        var burstCount = lowFpsMode ? 4 : Math.round(5 + impact * 5);
        var isSnowLand = activeConfig.mapId === 'map_shahdag' || isInSnowPatch(wx);
        var isMudLand = activeConfig.mapId === 'map_lenkeran' || isInMudPatch(wx);
        for (var d = 0; d < burstCount; d++) {
          var lCol = isSnowLand
            ? (d % 2 === 0 ? 'rgba(240, 249, 255, 0.92)' : 'rgba(186, 230, 253, 0.85)')
            : isMudLand
            ? (d % 2 === 0 ? 'rgba(68, 40, 22, 0.92)' : 'rgba(98, 62, 36, 0.85)')
            : (d % 2 === 0 ? 'rgba(196, 170, 138, 0.68)' : 'rgba(162, 142, 118, 0.56)');
          spawnParticle(
            wx + (Math.random() - 0.5) * 0.35,
            wy - P.wheelRadius,
            (Math.random() - 0.5) * (3.6 + impact * 4.2),
            1.1 + Math.random() * (2.2 + impact * 2.4),
            (isMudLand ? 2.8 : 3.2) + Math.random() * (2.5 + impact * 2.2),
            lCol,
            0.38 + impact * 0.24,
            isMudLand ? 0.85 : 0.32,
            false
          );
        }
      }

      var compression = Math.max(0, P.strutRest - len);
      var damper = vNorm < 0 ? P.damperBump : P.damperRebound;
      var springF = compression * P.springK - vNorm * damper;
      if (hitHardStop) {
        var extraPen = Math.max(0, (terrainHeight(wx) + P.wheelRadius) - (my + sy * P.strutMin));
        springF += extraPen * P.springK * 3.8 + Math.max(0, -vNorm) * P.damperBump * 2.2;
      }
      if (springF < 0) springF = 0;

      // Push down on suspension bridge deck if wheel is on a bridge
      if (activeConfig.hasBridges && springF > 0) {
        applyWheelLoadToBridge(wx, springF, dt);
      }

      // Unique surface traction: Mud (Lenkeran/Gobustan) & Icy Snow (Shahdag/Xinaliq)
      var inMud = isInMudPatch(wx);
      var inSnow = isInSnowPatch(wx);
      var surfaceGrip = 1.0;
      var mudDrag = 0;

      if (inMud) {
        if (!isFull4x4MudGrip) {
          var mBonus = PASSIVE.mudSnowGripBonus || 0;
          surfaceGrip = 1.0 - 0.54 * (1 - mBonus);
          mudDrag = vTan * 420 * (1 - mBonus);
        }
      } else if (inSnow) {
        if (!isFull4x4MudGrip) {
          var sBonus = PASSIVE.mudSnowGripBonus || 0;
          var snowPenalty = activeConfig.mapId === 'map_shahdag' ? 0.52 : 0.42;
          surfaceGrip = 1.0 - snowPenalty * (1 - sBonus);
        }
      } else if (activeConfig.mapId === 'map_night_f1') {
        surfaceGrip = 1.12; // Sticky warm F1 asphalt
      }

      var maxSpd = P.maxForwardSpeed * turboMul;
      var driveForce = 0;
      if (throttleOn && fuel > 0) {
        var spdFactor = Math.max(0, 1 - Math.max(0, vTan) / maxSpd);
        var lowEndBoost = vTan < 4.8 ? (P.lowEndTorqueMul || 1.18) : 1.0;
        driveForce = P.enginePeakForce * driveShare * turboMul * lowEndBoost * (0.28 + 0.72 * spdFactor);
      } else if (brakeOn) {
        if (vTan > 0.65) {
          driveForce = -P.brakePeakForce * 0.5;
        } else if (fuel > 0) {
          var revFactor = Math.max(0, 1 - Math.max(0, -vTan) / P.maxReverseSpeed);
          driveForce = -P.reversePeakForce * driveShare * revFactor;
        }
      }

      driveForce -= vTan * 220 + mudDrag;

      var maxGrip = (P.gripBase + springF * P.gripNormalFactor) * gripMul * surfaceGrip;
      if (driveForce > maxGrip) driveForce = maxGrip;
      if (driveForce < -maxGrip) driveForce = -maxGrip;

      wheel.omega = vTan / Math.max(0.2, P.wheelRadius);
      wheel.rotation += wheel.omega * dt;

      // Surface-matched wheel particles (snow spray, mud splashes, dirt dust, asphalt braking smoke)
      if (brakeOn && vTan > 5.8 && (activeConfig.surfaceType === 'asphalt' || activeConfig.surfaceType === 'f1') && Math.random() < 0.65) {
        spawnParticle(
          wx - n.tx * P.wheelRadius * 0.4,
          wy - P.wheelRadius * 0.82,
          -n.tx * (1.2 + Math.random() * 2.0),
          0.9 + Math.random() * 1.8,
          4.2 + Math.random() * 3.8,
          'rgba(218, 224, 232, 0.48)',
          0.52,
          -0.08,
          false
        );
      } else if (throttleOn && fuel > 0 && Math.abs(vTan) > 2.0 && Math.random() < (inMud ? 0.72 : 0.44)) {
        var pCol = inSnow
          ? 'rgba(240, 249, 255, 0.90)'
          : inMud
          ? 'rgba(72, 44, 24, 0.92)'
          : activeConfig.surfaceType === 'dirt'
          ? 'rgba(168, 138, 104, 0.65)'
          : 'rgba(195, 195, 200, 0.30)';
        spawnParticle(
          wx - n.tx * P.wheelRadius * 0.6,
          wy - P.wheelRadius * 0.85,
          -n.tx * (2.6 + Math.random() * 4.2),
          1.6 + Math.random() * (inMud ? 3.8 : 2.5),
          inMud ? 3.2 + Math.random() * 3.4 : 2.4 + Math.random() * 2.5,
          pCol,
          0.46,
          0.8,
          false
        );
      }

      var fx = n.nx * springF + n.tx * driveForce;
      var fy = n.ny * springF + n.ty * driveForce;
      var armX = wx - car.x;
      var armY = wy - car.y;
      var torque = armX * fy - armY * fx;

      if (throttleOn && fuel > 0 && driveShare > 0.45 && mountLocalX < 0) {
        var wheelieFactor = Math.max(0.2, 1 - Math.max(0, vTan) / (maxSpd * 1.15));
        var motoPitchTaper = 1.0;
        if (activeConfig.riderType === 'moto' && car.angle > 0.52) {
          motoPitchTaper = Math.max(0.12, 1 - (car.angle - 0.52) * 1.45);
        }
        torque += (P.rwdAxleReaction * wheelieFactor + driveForce * P.drivePitchArm * 0.16) * turboMul * motoPitchTaper;
      } else if (brakeOn && vTan > 1.0) {
        torque -= Math.abs(driveForce) * P.brakePitchArm * 0.18;
      }

      return { fx: fx, fy: fy, torque: torque, normalForce: springF, inMud: inMud, inSnow: inSnow };
    }

    function stepPhysics(dt) {
      if (isPaused) return;
      simTime += dt;

      if (activeConfig.hasBridges) stepBridges(dt);
      // Crisp ~120ms camera flash decay
      if (radarFlashAlpha > 0) radarFlashAlpha = Math.max(0, radarFlashAlpha - dt * 7.6);

      // Xəzri wind cycle
      if (activeConfig.hasXezriWind && !isGameOver) {
        windTimer -= dt;
        if (windPhase === 'CALM' && windTimer <= 0) {
          windPhase = 'WARNING'; windTimer = 2.4; windStrength = 0.2;
        } else if (windPhase === 'WARNING' && windTimer <= 0) {
          windPhase = 'GUST'; windTimer = 4.6; windStrength = 1.0;
        } else if (windPhase === 'GUST' && windTimer <= 0) {
          windPhase = 'CALM'; windTimer = 8.5 + Math.random() * 4.5; windStrength = 0;
        }
      } else {
        windPhase = 'CALM'; windStrength = 0;
      }

      if (activeConfig.manualNitro) {
        if (!isGameOver && controls.nitro === 1 && nitroCharge > 0) {
          nitroActive = true;
          nitroCharge = Math.max(0, nitroCharge - (100 / Math.max(1.5, maxTurboDuration)) * dt);
          turboRemaining = (nitroCharge / 100) * maxTurboDuration;
          if (nitroCharge <= 0) {
            nitroActive = false;
            turboRemaining = 0;
          }
        } else {
          nitroActive = false;
          turboRemaining = 0;
        }
      } else {
        if (turboRemaining > 0) turboRemaining = Math.max(0, turboRemaining - dt);
        nitroActive = turboRemaining > 0 && !isGameOver;
        nitroCharge = maxTurboDuration > 0 ? Math.min(100, (turboRemaining / maxTurboDuration) * 100) : 0;
      }
      var turboMul = nitroActive ? 1.48 : 1.0;
      if (nitroActive && !wasNitroActive) {
        awardFestivityBurst('ÇAY NİTRO');
      }
      wasNitroActive = nitroActive;

      // Smooth nitro exhaust ignition ramp (~150ms) and soft fade-out (~220ms)
      if (nitroActive && fuel > 0 && !isGameOver) {
        nitroFlameLevel = Math.min(1, nitroFlameLevel + dt / 0.15);
      } else {
        nitroFlameLevel = Math.max(0, nitroFlameLevel - dt / 0.22);
      }

      var throttleOn = !isGameOver && controls.throttle === 1;
      var brakeOn = !isGameOver && controls.brake === 1;
      // Standalone or simultaneous: holding Çay Nitro drives forward even if Gas isn't pressed
      var driveThrottle = throttleOn || (nitroActive && fuel > 0 && !isGameOver);

      if (!isGameOver) {
        var speedKmhNow = Math.abs(car.vx) * 3.6;
        var passiveFuelMul = (activeConfig.passiveBonus && activeConfig.passiveBonus.fuelBurnMultiplier) || 1.0;
        var drain;
        if (driveThrottle) {
          drain = P.fuelThrottleDrain;
        } else if (speedKmhNow < 3.0) {
          drain = 0.2 * passiveFuelMul;
        } else {
          drain = Math.min(P.fuelIdleDrain * 0.45, 0.7 * passiveFuelMul);
        }
        fuel = Math.max(0, fuel - drain * dt);
        if (fuel <= 0) {
          if (Math.abs(car.vx) < 1.1) {
            fuelEmptyTimer += dt;
            if (fuelEmptyTimer >= 2.2) triggerGameOver('OUT_OF_FUEL');
          } else {
            fuelEmptyTimer = Math.max(0, fuelEmptyTimer - dt * 0.4);
          }
        } else {
          fuelEmptyTimer = 0;
        }
      }

      var rRes = stepWheel(rearWheel, P.rearMountX, P.rearDriveShare, 1.0, driveThrottle, brakeOn, turboMul, dt);
      var fRes = stepWheel(frontWheel, P.frontMountX, P.frontDriveShare, 1.0, driveThrottle, brakeOn, turboMul, dt);

      var totalFx = rRes.fx + fRes.fx;
      var totalFy = rRes.fy + fRes.fy + P.mass * GRAVITY;
      var totalTorque = rRes.torque + fRes.torque;

      // Sensible per-class nitro speed cap (~92–125 km/h max, ~110–125 km/h for sport cars)
      var maxNitroSpeed = Math.min(34.7, Math.max(25.5, P.maxForwardSpeed * 1.38));

      // Strong Çay Nitro forward thrust (works standalone OR simultaneously with Gas, scaled per class)
      if (nitroFlameLevel > 0.05 && fuel > 0 && !isGameOver) {
        var nCos = Math.cos(car.angle);
        var nSin = Math.sin(car.angle);
        var speedRatio = car.vx / maxNitroSpeed;
        var capTaper = speedRatio < 0.85 ? 1.0 : Math.max(0, (1.02 - speedRatio) / 0.17);
        var nitroClassMul = P.nitroThrustMul || 1.0;
        var nitroThrust = P.mass * 7.2 * nitroClassMul * nitroFlameLevel * capTaper;
        totalFx += nCos * nitroThrust;
        totalFy += nSin * nitroThrust * 0.5;

        // Continuous world-space exhaust embers + warm heat-smoke puffs
        var emitRate = lowFpsMode ? 0.35 : 0.72;
        if (Math.random() < emitRate * nitroFlameLevel) {
          var tailX = car.x - nCos * 1.55 - nSin * 0.08;
          var tailY = car.y - nSin * 1.55 + nCos * 0.08;
          var isEmber = Math.random() < 0.62;
          spawnParticle(
            tailX + (Math.random() - 0.5) * 0.14,
            tailY + (Math.random() - 0.5) * 0.14,
            car.vx * 0.35 - nCos * (5.2 + Math.random() * 4.5),
            car.vy * 0.35 - nSin * 4.2 + (Math.random() - 0.5) * 1.8,
            isEmber ? (2.2 + Math.random() * 2.2) : (5.5 + Math.random() * 4.5),
            isEmber
              ? (Math.random() < 0.5 ? '#FDE047' : '#FB923C')
              : 'rgba(255, 224, 178, 0.34)',
            isEmber ? (0.28 + Math.random() * 0.22) : (0.45 + Math.random() * 0.25),
            isEmber ? 0.22 : -0.18,
            false
          );
        }
      }

      var airborne = !rearWheel.grounded && !frontWheel.grounded;
      totalFx -= car.vx * Math.abs(car.vx) * 2.2;
      totalFy -= car.vy * Math.abs(car.vy) * 1.4;

      if (activeConfig.hasXezriWind && windStrength > 0.05) {
        // Mass-aware Xəzri headwind: light vehicles (car_moped) & airborne jumps feel wind noticeably yet fairly
        var windMassScale = Math.max(0.68, Math.min(1.62, 1150 / Math.max(320, P.mass)));
        var gustForce = (airborne ? -5200 : -2650) * windStrength * windMassScale;
        totalFx += gustForce;
        if (airborne) {
          totalTorque -= 1550 * windStrength * windMassScale;
        }
      }

      // Responsive Air Pitch Control (Hava İdarəsi) scaled realistically by vehicle class
      var airPitchInput = 0;
      if (airborne && !isGameOver) {
        if (driveThrottle && !brakeOn) {
          airPitchInput = 1;
          var counterUp = car.omega < -0.25 ? 1.24 : 1.0;
          totalTorque += P.airPitchTorque * counterUp;
        } else if (brakeOn && !driveThrottle) {
          airPitchInput = -1;
          var counterDown = car.omega > 0.25 ? 1.24 : 1.0;
          totalTorque -= P.airPitchTorque * counterDown;
        }
      } else if (!isGameOver) {
        if (driveThrottle && !frontWheel.grounded) {
          var wheelieAirMul = activeConfig.riderType === 'moto' && car.angle > 0.52 ? 0.14 : 0.44;
          totalTorque += P.airPitchTorque * wheelieAirMul;
        }
        if (brakeOn && !rearWheel.grounded) totalTorque -= P.airPitchTorque * 0.44;
      }

      // Progressive pitch-back angular damping for lightweight moto vehicles above 30°
      if (activeConfig.riderType === 'moto' && !airborne && car.angle > 0.52 && car.omega > 0) {
        totalTorque -= car.omega * P.inertia * 2.35 * Math.min(1.6, car.angle - 0.52);
      }

      var baseAirDamp = P.airDamping || 0.52;
      var effectiveAirDamp = airPitchInput !== 0 ? baseAirDamp * 0.82 : baseAirDamp * 1.28;
      totalTorque -= car.omega * P.inertia * (airborne ? effectiveAirDamp : 1.35);

      car.vx += (totalFx / P.mass) * dt;
      car.vy += (totalFy / P.mass) * dt;
      if (car.vx > maxNitroSpeed) {
        car.vx = maxNitroSpeed;
      }
      car.omega += (totalTorque / P.inertia) * dt;

      if (car.omega > P.maxOmega) car.omega = P.maxOmega;
      if (car.omega < -P.maxOmega) car.omega = -P.maxOmega;

      car.x += car.vx * dt;
      car.y += car.vy * dt;
      car.angle += car.omega * dt;

      if (car.x < 0.5) { car.x = 0.5; if (car.vx < 0) car.vx = 0; }

      if (reviveInvulnTimer > 0) reviveInvulnTimer = Math.max(0, reviveInvulnTimer - dt);

      // Roof / driver head crash detection
      if (!isGameOver && reviveInvulnTimer <= 0) {
        var cosA = Math.cos(car.angle);
        var sinA = Math.sin(car.angle);
        var roofLocalY = activeConfig.vehicleId === 'car_moped' ? 1.02 : 0.92;
        var roofX = car.x - sinA * roofLocalY;
        var roofY = car.y + cosA * roofLocalY;
        if (roofY <= terrainHeight(roofX) + 0.14 && Math.cos(car.angle) < 0.35) {
          car.vx *= 0.25;
          car.vy = Math.max(0, car.vy);
          triggerGameOver('CRASH');
        }
      }

      var bellyGround = terrainHeight(car.x) + 0.28;
      if (car.y < bellyGround) {
        car.y = bellyGround;
        if (car.vy < 0) car.vy = -car.vy * 0.15;
      }

      // Smooth analog gauge response
      var spdNorm = Math.min(1.0, Math.abs(car.vx) / Math.max(10, P.maxForwardSpeed));
      var targetRpm = isGameOver ? 0 : Math.min(1.0, 0.12 + spdNorm * 0.56 + (throttleOn && fuel > 0 ? 0.28 : 0) + (turboRemaining > 0 ? 0.18 : 0));
      gaugeRpm += (targetRpm - gaugeRpm) * Math.min(1, 9 * dt);

      // Stunts + Smooth Landing Bonus ("✨ YUMŞAQ ENİŞ!")
      if (!isGameOver) {
        var stuntReady = simTime - lastStuntAwardTime >= 2.5;
        if (airborne) {
          airTime += dt;
          airAngleAccum += car.omega * dt;

          if (airTime >= 0.85 && airTierAwarded < 1 && stuntReady) {
            airTierAwarded = 1;
            lastStuntAwardTime = simTime;
            runCoins += 25;
            stuntMilestoneCoins += 25;
            AudioEngine.playCoin();
            addPopup(car.x, car.y + 1.9, 'HAVADA +25', '#7DD3FC', 1.04, true);
            postToRN({ type: 'STUNT', payload: { stunt: 'HAVA', bonus: 25, label: 'HAVADA +25', runCoins: runCoins } });
          } else if (airTime >= 1.65 && airTierAwarded < 2) {
            airTierAwarded = 2;
            lastStuntAwardTime = simTime;
            runCoins += 50;
            stuntMilestoneCoins += 50;
            AudioEngine.playFlip();
            addPopup(car.x, car.y + 2.1, 'HAVADA +50', '#38BDF8', 1.12, true);
            postToRN({ type: 'STUNT', payload: { stunt: 'HAVA', bonus: 50, label: 'HAVADA +50', runCoins: runCoins } });
          }
        } else {
          if (airTime > 0.12) {
            var fullFlips = Math.floor(Math.abs(airAngleAccum) / (Math.PI * 1.72));
            if (fullFlips >= 1) {
              var isBackflip = airAngleAccum > 0;
              var flipBonus = 100 * fullFlips;
              var flipLabel = (isBackflip ? 'GERİ SALTO! +' : 'ÖN SALTO! +') + flipBonus;
              runCoins += flipBonus;
              stuntMilestoneCoins += flipBonus;
              lastStuntAwardTime = simTime;
              AudioEngine.playFlip();
              addPopup(car.x, car.y + 2.3, flipLabel, '#FFD86B', 1.2, true);
              postToRN({ type: 'STUNT', payload: { stunt: 'SALTO', bonus: flipBonus, label: flipLabel, runCoins: runCoins } });
            }

            // Smooth Landing Bonus ("✨ YUMŞAQ ENİŞ!") after genuine jump (airTime >= 0.45s)
            if (airTime >= 0.45) {
              var nLand = terrainNormal(car.x);
              var slopeAngle = Math.atan2(nLand.ty, nLand.tx);
              var rawAngleDiff = (car.angle - slopeAngle) % (Math.PI * 2);
              if (rawAngleDiff > Math.PI) rawAngleDiff -= Math.PI * 2;
              if (rawAngleDiff < -Math.PI) rawAngleDiff += Math.PI * 2;
              var landingAngleDiff = Math.abs(rawAngleDiff);

              if (landingAngleDiff <= 0.22) {
                smoothLandingGraceTimer = 0.55;
                var smoothBonus = Math.min(120, Math.max(40, Math.round((40 + (airTime - 0.45) * 56) / 5) * 5));
                runCoins += smoothBonus;
                stuntMilestoneCoins += smoothBonus;

                // Recharge +8% Çay Nitro
                if (activeConfig.manualNitro) {
                  nitroCharge = Math.min(100, nitroCharge + 8);
                } else {
                  turboRemaining = Math.min(maxTurboDuration, turboRemaining + maxTurboDuration * 0.08);
                  nitroCharge = maxTurboDuration > 0 ? Math.min(100, (turboRemaining / maxTurboDuration) * 100) : 0;
                }

                // Forward momentum preservation boost along terrain tangent
                var preserveBoost = Math.min(2.6, 1.0 + airTime * 0.72);
                car.vx = Math.min(maxNitroSpeed, car.vx + nLand.tx * preserveBoost);
                car.vy += nLand.ty * preserveBoost * 0.35;

                // Golden spark + dust burst under both tires
                var sparkPerWheel = lowFpsMode ? 4 : 7;
                var wheelsArr = [rearWheel, frontWheel];
                for (var wi = 0; wi < wheelsArr.length; wi++) {
                  var wh = wheelsArr[wi];
                  for (var si = 0; si < sparkPerWheel; si++) {
                    var isSpark = si % 2 === 0;
                    spawnParticle(
                      wh.x + (Math.random() - 0.5) * 0.28,
                      wh.y - P.wheelRadius + 0.04,
                      car.vx * 0.25 + (Math.random() - 0.5) * 4.8,
                      1.4 + Math.random() * 3.0,
                      isSpark ? (2.2 + Math.random() * 2.0) : (3.6 + Math.random() * 2.4),
                      isSpark ? (si % 4 === 0 ? '#FEF08A' : '#F59E0B') : 'rgba(253, 224, 71, 0.45)',
                      0.36 + Math.random() * 0.24,
                      isSpark ? 0.55 : 0.22,
                      false
                    );
                  }
                }

                AudioEngine.playCoin();
                runSmoothLandings++;
                var smoothLabel = '✨ YUMŞAQ ENİŞ! +' + smoothBonus;
                addPopup(car.x, car.y + 2.15, smoothLabel, '#FDE047', 1.15, true);
                awardFestivityBurst('YUMŞAQ ENİŞ');
                postToRN({
                  type: 'STUNT',
                  payload: {
                    stunt: 'LANDING',
                    bonus: smoothBonus,
                    label: smoothLabel,
                    runCoins: runCoins,
                    nitroCharge: Math.round(nitroCharge),
                  },
                });
              } else if (landingAngleDiff > 0.45) {
                // Harsh nose-down or tail-down landing: heavier thud + camera micro-shake, no bonus
                var harshLevel = Math.min(1.0, 0.62 + (landingAngleDiff - 0.45) * 0.55);
                AudioEngine.playBump(harshLevel);
                cam.shake = Math.max(cam.shake, Math.min(0.46, 0.22 + harshLevel * 0.22));
                var harshCount = lowFpsMode ? 4 : 8;
                for (var hi = 0; hi < harshCount; hi++) {
                  spawnParticle(
                    car.x + (Math.random() - 0.5) * 1.1,
                    terrainHeight(car.x) + 0.08,
                    (Math.random() - 0.5) * 5.2,
                    1.2 + Math.random() * 2.8,
                    3.4 + Math.random() * 3.0,
                    'rgba(148, 122, 96, 0.72)',
                    0.44 + Math.random() * 0.2,
                    0.6,
                    false
                  );
                }
              }
            }
          }
          airTime = 0;
          airAngleAccum = 0;
          airTierAwarded = 0;
        }

        if (rearWheel.grounded && !frontWheel.grounded && car.vx > 2.0) {
          wheelieTime += dt;
          if (wheelieTime >= 1.1 && simTime - lastStuntAwardTime >= 2.5) {
            var wMul = PASSIVE.wheelieCoinMultiplier || 1;
            var wBonus = 25 * wMul;
            runCoins += wBonus;
            stuntMilestoneCoins += wBonus;
            lastStuntAwardTime = simTime;
            wheelieTime = 0;
            AudioEngine.playFlip();
            addPopup(car.x, car.y + 2.0, (wMul > 1 ? '2× TƏKƏR! +' : 'TƏKƏR! +') + wBonus, '#FDBA74', 1.1, true);
            awardFestivityBurst('TƏKƏR');
            postToRN({ type: 'STUNT', payload: { stunt: 'TEKER', bonus: wBonus, label: 'TƏKƏR!', runCoins: runCoins } });
          }
        } else {
          wheelieTime = 0;
        }

        // Interactive Speed Radar Flash Bonus (>= 60 km/h -> 120ms flash + shutter chime + 60 coins!)
        var speedKmh = Math.round(Math.abs(car.vx) * 3.6);
        for (var r = 0; r < radars.length; r++) {
          var rad = radars[r];
          if (!rad.triggered && Math.abs(car.x - rad.x) < 2.4) {
            rad.triggered = true;
            if (speedKmh >= 60) {
              radarFlashAlpha = 0.92;
              runCoins += 60;
              radarCoins += 60;
              AudioEngine.playRadar();
              addPopup(rad.x, car.y + 2.3, '⚡ RADAR FLAŞI! ' + speedKmh + ' km/saat · +60', '#FEF08A', 1.1, true);
              postToRN({
                type: 'RADAR',
                payload: { speedKmh: speedKmh, bonus: 60, runCoins: runCoins },
              });
            }
          }
        }

        // Golden Personal Best Flag crossing (activeConfig.bestDistance > 30 -> confetti + chime + 75 coins + 2 Qara Qızıl!)
        if (!pbFlagCrossed && activeConfig.bestDistance > 30) {
          var pbX = activeConfig.bestDistance + 2;
          if (car.x >= pbX) {
            pbFlagCrossed = true;
            runCoins += 75;
            stuntMilestoneCoins += 75;
            runBlackGold += 2;
            AudioEngine.playMilestone();
            burstConfetti(pbX, terrainHeight(pbX) + 1.5);
            addPopup(pbX, car.y + 2.5, '★ REKORDUN KEÇİLDİ! +75 · +2 QARA QIZIL', '#FDE047', 1.16, true);
            postToRN({
              type: 'MILESTONE',
              payload: {
                distance: activeConfig.bestDistance,
                bonus: 75,
                runCoins: runCoins,
                blackGoldBonus: 2,
                runBlackGold: runBlackGold,
              },
            });
          }
        }

        // Distance Level Milestones (200m: +60, 400m: +100, 600m: +150, 800m: +200, 1200m+: +250)
        for (var m = 0; m < milestones.length; m++) {
          var ms = milestones[m];
          if (!ms.crossed && car.x >= ms.x) {
            ms.crossed = true;
            var msBonus = getMilestoneBonus(ms.dist);
            runCoins += msBonus;
            stuntMilestoneCoins += msBonus;
            AudioEngine.playMilestone();
            burstConfetti(ms.x, terrainHeight(ms.x) + 1.4);
            addPopup(ms.x, car.y + 2.4, '🏁 ' + ms.dist + 'm MƏRHƏLƏ! +' + msBonus, '#4ADE80', 1.18, true);
            postToRN({
              type: 'MILESTONE',
              payload: { distance: ms.dist, bonus: msBonus, runCoins: runCoins },
            });
          }
        }
      }

      // Driver springy bobbing
      var targetBob = Math.max(-0.14, Math.min(0.14, -car.vy * 0.015));
      driverBob.vy += ((targetBob - driverBob.y) * 95 - driverBob.vy * 9.5) * dt;
      driverBob.y += driverBob.vy * dt;
      var targetLean = throttleOn ? -0.14 : brakeOn ? 0.14 : 0;
      driverBob.lean += (targetLean - driverBob.lean) * Math.min(1, 8 * dt);

      if (!isGameOver) {
        var curDist = Math.max(0, Math.floor(car.x - 2));
        if (curDist > maxDistance) maxDistance = curDist;
      }

      // Pickups
      var magnetExtra = PASSIVE.coinMagnetBonus ? 1 + PASSIVE.coinMagnetBonus * 2.2 : 1;
      var coinPickupRadius = 1.68 * magnetExtra;
      var coinValMul = PASSIVE.coinValueMultiplier || 1;

      for (var i = 0; i < pickups.length; i++) {
        var pk = pickups[i];
        if (pk.taken) continue;
        var dx = pk.x - car.x;
        var dy = pk.y - car.y;
        var d2 = dx * dx + dy * dy;

        if (pk.kind === 'COIN' && PASSIVE.coinMagnetBonus && d2 < 24 && d2 > 0.2) {
          var invD = 1 / Math.sqrt(d2);
          pk.x -= dx * invD * 9.5 * dt;
          pk.y -= dy * invD * 9.5 * dt;
        }

        var hitRad = pk.kind === 'COIN' ? coinPickupRadius : 1.85;
        if (d2 <= hitRad * hitRad) {
          pk.taken = true;
          if (pk.kind === 'COIN') {
            var amt = Math.round(pk.value * coinValMul);
            runCoins += amt;
            roadCoins += amt;
            AudioEngine.playCoin();
            // Subtle golden sparkle particles at pickup position (rolling combo displays beside HUD!)
            var spCount = lowFpsMode ? 3 : 6;
            for (var sp = 0; sp < spCount; sp++) {
              var spA = (Math.PI * 2 * sp) / spCount + Math.random() * 0.4;
              var spV = 1.6 + Math.random() * 2.2;
              spawnParticle(
                pk.x, pk.y,
                Math.cos(spA) * spV, Math.sin(spA) * spV + 0.8,
                2.5 + Math.random() * 2.0,
                sp % 2 === 0 ? '#FDE047' : '#FFFBEB',
                0.36, 0.25, false
              );
            }
            postToRN({ type: 'PICKUP', payload: { kind: 'COIN', amount: amt, runCoins: runCoins, fuel: Math.round(fuel) } });
          } else if (pk.kind === 'WATERMELON') {
            var cTypePk = activeConfig.cargoType || 'watermelon';
            var isPomPk = cTypePk === 'pomegranate';
            var pkEmoji = isPomPk ? '🔴' : '🍉';
            var addedSlot = -1;
            var curMelons = 0;
            for (var wmi = 0; wmi < melons.length; wmi++) {
              if (melons[wmi].intact) {
                curMelons++;
              } else if (addedSlot < 0) {
                addedSlot = wmi;
              }
            }
            AudioEngine.playCoin();
            var wSpCount = lowFpsMode ? 4 : 8;
            for (var wsp = 0; wsp < wSpCount; wsp++) {
              var wA = (Math.PI * 2 * wsp) / wSpCount + Math.random() * 0.4;
              var wV = 1.8 + Math.random() * 2.4;
              spawnParticle(
                pk.x, pk.y,
                Math.cos(wA) * wV, Math.sin(wA) * wV + 0.9,
                2.8 + Math.random() * 2.2,
                isPomPk
                  ? (wsp % 2 === 0 ? '#FB7185' : '#FDE047')
                  : (wsp % 2 === 0 ? '#4ADE80' : '#FDE047'),
                0.38, 0.28, false
              );
            }
            if (addedSlot >= 0) {
              melons[addedSlot].intact = true;
              melons[addedSlot].tilt = 0;
              melons[addedSlot].vel = 0;
              melons[addedSlot].popScale = 1.42;
              curMelons++;
              addPopup(
                pk.x,
                pk.y + 0.85,
                '+1 ' + pkEmoji + ' (' + curMelons + '/' + MELON_MAX_COUNT + ')',
                isPomPk ? '#FDA4AF' : '#86EFAC',
                1.08,
                false
              );
            } else {
              var fullBonus = isPomPk ? 22 : 15;
              runCoins += fullBonus;
              roadCoins += fullBonus;
              addPopup(pk.x, pk.y + 0.85, pkEmoji + ' DOLU! +' + fullBonus + ' 🪙', '#FDE047', 1.05, false);
              postToRN({ type: 'PICKUP', payload: { kind: 'COIN', amount: fullBonus, runCoins: runCoins, fuel: Math.round(fuel) } });
            }
          } else if (pk.kind === 'FUEL') {
            fuel = 100;
            fuelEmptyTimer = 0;
            AudioEngine.playFuel();
            addPopup(pk.x, pk.y + 0.8, '+BENZİN', '#86EFAC', 1.12, true);
            postToRN({ type: 'PICKUP', payload: { kind: 'FUEL', runCoins: runCoins, fuel: 100 } });
          } else if (pk.kind === 'TURBO') {
            var nitroDur = 3.0 * (PASSIVE.nitroDurationMultiplier || 1);
            maxTurboDuration = nitroDur;
            cam.shake = 0.18;
            AudioEngine.playTurbo();
            if (activeConfig.manualNitro) {
              nitroCharge = Math.min(100, nitroCharge + 45);
              if (!shownFirstNitroHint && nitroCharge >= 45) {
                shownFirstNitroHint = true;
                popups.push({
                  x: pk.x, y: pk.y + 1.0,
                  text: 'ÇAY NİTRO HAZIR! Yoxuşda basılı saxla 🔥',
                  color: '#FDE047', scale: 1.05,
                  slot: 0, isBanner: true,
                  life: 2.5, maxLife: 2.5,
                });
              } else if (!nitroActive) {
                addPopup(pk.x, pk.y + 1.0, '+45% ÇAY NİTRO', '#FDBA74', 1.12, true);
              }
              postToRN({ type: 'PICKUP', payload: { kind: 'TURBO', duration: 0, nitroCharge: Math.round(nitroCharge), runCoins: runCoins, fuel: Math.round(fuel) } });
            } else {
              turboRemaining = nitroDur;
              nitroActive = true;
              nitroCharge = 100;
              // Do NOT spawn overlapping ÇAY NİTRO! floating text because the orange ÇAY TURBO! HUD pill is active
              postToRN({ type: 'PICKUP', payload: { kind: 'TURBO', duration: nitroDur, nitroCharge: 100, runCoins: runCoins, fuel: Math.round(fuel) } });
            }
          } else if (pk.kind === 'BLACK_GOLD') {
            runBlackGold += 1;
            AudioEngine.playMilestone();
            var bgCount = lowFpsMode ? 5 : 10;
            for (var bg = 0; bg < bgCount; bg++) {
              var bgA = (Math.PI * 2 * bg) / bgCount + Math.random() * 0.35;
              var bgV = 2.0 + Math.random() * 2.8;
              spawnParticle(
                pk.x, pk.y,
                Math.cos(bgA) * bgV, Math.sin(bgA) * bgV + 1.1,
                3.2 + Math.random() * 2.4,
                bg % 2 === 0 ? '#FDE047' : '#111827',
                0.55, 0.3, false
              );
            }
            addPopup(pk.x, pk.y + 1.1, '+1 QARA QIZIL!', '#FDE047', 1.18, true);
            postToRN({
              type: 'PICKUP',
              payload: {
                kind: 'BLACK_GOLD',
                amount: 1,
                runBlackGold: runBlackGold,
                runCoins: runCoins,
                fuel: Math.round(fuel),
              },
            });
          }
        }
      }

      // Local Missions Simulation (Regional Cargo Bazaar & Wedding Convoy)
      if (activeConfig.missionId === 'mission_watermelon') {
        var activeCargo = activeConfig.cargoType || 'watermelon';
        var isPom = activeCargo === 'pomegranate';
        var isXonca = activeCargo === 'novruz_xonca';
        var cargoEmoji = isXonca ? '🌿' : isPom ? '🔴' : '🍉';
        var cargoLabel = isXonca ? 'XONÇA' : isPom ? 'NAR' : 'QARPIZ';
        if (melonPopCooldown > 0) melonPopCooldown = Math.max(0, melonPopCooldown - dt);
        if (xoncaShakeTimer > 0) xoncaShakeTimer = Math.max(0, xoncaShakeTimer - dt);
        if (smoothLandingGraceTimer > 0) smoothLandingGraceTimer = Math.max(0, smoothLandingGraceTimer - dt);
        var intactCount = 0;
        var windPush = activeConfig.hasXezriWind ? (windStrength * 0.44) : 0;
        var springStiff = isPom ? 58 : 44;
        var springDamp = isPom ? 4.8 : 6.0;
        var tiltScale = isPom ? 0.68 : 0.58;
        for (var mi = 0; mi < melons.length; mi++) {
          var mel = melons[mi];
          if (!mel.intact) continue;
          intactCount++;
          if (mel.popScale && mel.popScale > 1.001) {
            mel.popScale += (1 - mel.popScale) * Math.min(1, 10 * dt);
          } else {
            mel.popScale = 1;
          }
          // Local inertia/tilt driven by vehicle pitch, angular velocity, suspension bumps, and Xəzri wind
          var windRattle = windPush > 0.05 ? Math.sin(simTime * 19 + mi * 1.7) * 0.09 * windStrength : 0;
          var targetTilt = Math.max(-0.56, Math.min(0.56, -car.angle * tiltScale - car.omega * (isPom ? 0.19 : 0.15) - windPush + windRattle));
          mel.vel += ((targetTilt - mel.tilt) * springStiff - mel.vel * springDamp) * dt;
          mel.tilt += mel.vel * dt;
        }

        if (!isGameOver && !bazaarPending && intactCount > 0 && melonPopCooldown <= 0 && smoothLandingGraceTimer <= 0) {
          var harshTilt = Math.abs(car.angle) > (isXonca ? 0.78 : 0.82);
          var harshLand = lastLandingImpactVy > (isXonca ? 6.2 : 6.5);
          var violentBump = Math.abs(car.omega) > (isXonca ? 3.4 : 3.55);
          var strongWindGust =
            !isXonca &&
            activeConfig.hasXezriWind &&
            windStrength > 0.72 &&
            Math.abs(car.vx) > 10.5 &&
            Math.abs(car.angle) > 0.34;
          if (harshTilt || harshLand || violentBump || strongWindGust) {
            if (isXonca && !xoncaWarned) {
              // First hard slam on VIP Novruz Xonçası: vivid warning shake without spilling yet!
              xoncaWarned = true;
              xoncaShakeTimer = 1.25;
              melonPopCooldown = 1.15;
              AudioEngine.playBump(0.68);
              cam.shake = Math.max(cam.shake, 0.22);
              addPopup(
                car.x,
                car.y + 2.25,
                '⚠️ DİQQƏT! XONÇA TİTRƏDİ — YUMŞAQ SÜR!',
                '#FDE047',
                1.14,
                true
              );
            } else {
              var severeImpact = lastLandingImpactVy > 9.2 || Math.abs(car.angle) > 1.15;
              var toDrop = isXonca ? 1 : (severeImpact && intactCount > 1 ? 2 : 1);
              var droppedNow = 0;
              for (var pi = melons.length - 1; pi >= 0 && droppedNow < toDrop; pi--) {
                if (melons[pi].intact) {
                  melons[pi].intact = false;
                  intactCount--;
                  droppedNow++;
                  var popDir = strongWindGust ? -1 : (car.angle >= 0 ? -1 : 1);
                  fallingMelons.push({
                    x: car.x + melons[pi].offsetX * Math.cos(car.angle) + (droppedNow - 1) * 0.24 * popDir,
                    y: car.y + 1.15 + (droppedNow - 1) * 0.16,
                    vx: car.vx * 0.52 + popDir * (2.6 + Math.random() * 1.8 + droppedNow * 0.5),
                    vy: Math.max(3.4, car.vy * 0.35 + 3.9 + droppedNow * 0.6),
                    rot: 0,
                    vrot: popDir * (5.2 + Math.random() * 4.5),
                    bounces: 0,
                  });
                }
              }
              if (droppedNow > 0) {
                melonPopCooldown = 0.82;
                AudioEngine.playBump(severeImpact ? 0.9 : 0.7);
                cam.shake = Math.max(cam.shake, severeImpact ? 0.26 : 0.16);
                if (isXonca) {
                  addPopup(car.x, car.y + 2.25, '🌿 NOVRUZ XONÇASI AŞDI!', '#F87171', 1.2, true);
                  triggerGameOver('MISSION_FAILED', {
                    missionId: 'mission_watermelon',
                    missionSuccess: false,
                    missionTitle: '🌿 NOVRUZ XONÇASI AŞDI!',
                    missionSubtitle: 'İkinci sərt zərbə xonçanı aşırdı — yumşaq enişlərlə yenidən sına!',
                  });
                } else if (intactCount > 0) {
                  addPopup(
                    car.x,
                    car.y + 2.2,
                    (strongWindGust ? '💨 KÜLƏK! ' : cargoEmoji + ' ') + '-' + droppedNow + ' ' + cargoLabel + ' DÜŞDÜ! (' + intactCount + '/' + MELON_MAX_COUNT + ')',
                    '#FCA5A5',
                    1.1,
                    true
                  );
                } else {
                  addPopup(
                    car.x,
                    car.y + 2.2,
                    cargoEmoji + ' YÜK BOŞALDI! Yoldan ' + cargoLabel.toLowerCase() + ' yığ!',
                    '#FCA5A5',
                    1.15,
                    true
                  );
                }
              }
            }
          }
        }
        lastLandingImpactVy = 0;

        // Update tumbling cargo -> smash into broken sprite on road impact with juicy splash!
        for (var fi = fallingMelons.length - 1; fi >= 0; fi--) {
          var fm = fallingMelons[fi];
          fm.vy += GRAVITY * dt;
          fm.x += fm.vx * dt;
          fm.y += fm.vy * dt;
          fm.rot += fm.vrot * dt;
          var fmGround = terrainHeight(fm.x) + 0.14;
          if (fm.y <= fmGround) {
            fm.y = fmGround;
            var splashN = lowFpsMode ? 8 : 16;
            for (var sp = 0; sp < splashN; sp++) {
              var sA = Math.PI * (0.1 + Math.random() * 0.8);
              var sV = 2.4 + Math.random() * 4.6;
              var sCol = isXonca
                ? (sp % 3 === 0 ? '#FDE047' : sp % 2 === 0 ? '#4ADE80' : '#FB7185')
                : isPom
                  ? (sp % 4 === 0 ? '#9F1239' : sp % 2 === 0 ? '#E11D48' : '#FB7185')
                  : (sp % 5 === 0 ? '#111827' : sp % 4 === 0 ? '#16A34A' : (sp % 2 === 0 ? '#EF4444' : '#DC2626'));
              spawnParticle(
                fm.x, fmGround,
                Math.cos(sA) * sV, Math.sin(sA) * sV + 1.1,
                3.2 + Math.random() * 2.8,
                sCol, 0.65, 0.78, false
              );
            }
            var gAng = Math.atan2(
              terrainHeight(fm.x + 0.45) - terrainHeight(fm.x - 0.45),
              0.9
            );
            smashedMelons.push({
              x: fm.x,
              y: terrainHeight(fm.x),
              angle: gAng,
              life: 3.4,
              maxLife: 3.4,
            });
            AudioEngine.playBump(0.55);
            fallingMelons.splice(fi, 1);
          }
        }

        // Decay smashed cargo decals on the road
        for (var smi = smashedMelons.length - 1; smi >= 0; smi--) {
          smashedMelons[smi].life -= dt;
          if (smashedMelons[smi].life <= 0) {
            smashedMelons.splice(smi, 1);
          }
        }

        // Every-500m Endless Bazaar Checkpoint ("Sat, yoxsa davam et?")
        if (!isGameOver && !bazaarPending && car.x >= nextBazaarDist + 2) {
          if (intactCount > 0) {
            var fullReward = activeConfig.missionFullRewardAvailable !== false;
            var bMult = getBazaarMultiplier(nextBazaarDist);
            var rawBCoins = isXonca
              ? Math.round(450 * 3.0 * bMult)
              : Math.round(intactCount * 85 * (isPom ? 1.5 : 1.0) * bMult);
            var rawBBG = isXonca
              ? (nextBazaarDist >= 2000 ? 8 : nextBazaarDist >= 1500 ? 6 : nextBazaarDist >= 1000 ? 4 : 2)
              : getBazaarBlackGold(nextBazaarDist);
            var payCoins = fullReward ? rawBCoins : Math.round(rawBCoins * 0.35);
            var payBG = fullReward ? rawBBG : 0;
            bazaarPending = {
              checkpointDist: nextBazaarDist,
              nextCheckpointDist: nextBazaarDist + 500,
              cargoType: activeCargo,
              melonsIntact: intactCount,
              melonsMax: MELON_MAX_COUNT,
              multiplier: bMult,
              payoutCoins: payCoins,
              payoutBlackGold: payBG,
              fullRewardActive: fullReward,
            };
            isPaused = true;
            controls.throttle = 0;
            controls.brake = 0;
            controls.nitro = 0;
            AudioEngine.playMilestone();
            postToRN({ type: 'BAZAAR_CHECKPOINT', payload: bazaarPending });
          } else {
            nextBazaarDist += 500;
            addPopup(
              car.x,
              car.y + 2.2,
              cargoEmoji + ' Boş gəldin! Növbəti bazar: ' + nextBazaarDist + 'm',
              '#FDE047',
              1.1,
              true
            );
          }
        }
      } else if (activeConfig.missionId === 'mission_wedding') {
        if (festivityBurstCooldown > 0) {
          festivityBurstCooldown = Math.max(0, festivityBurstCooldown - dt);
        }
        if (!isGameOver) {
          var leadSlope = (terrainHeight(convoyLeadX + 1.0) - terrainHeight(convoyLeadX - 1.0)) * 0.5;
          var convoyCenterX = convoyLeadX - 12.5;
          var gapM = convoyCenterX - car.x;
          var absGap = Math.abs(gapM);

          // Exciting rubber-banded pace (thrilling & achievable, zero unfair teleporting)
          var baseCruise = 13.4 - leadSlope * 3.2;
          var rubberAdj = gapM > 140
            ? -Math.min(2.6, (gapM - 140) * 0.015)
            : gapM < -20
              ? Math.min(2.2, (-20 - gapM) * 0.03)
              : 0;
          var targetSpd = Math.max(10.6, Math.min(15.6, baseCruise + rubberAdj));
          convoySpeed += (targetSpd - convoySpeed) * Math.min(1, 3.2 * dt);
          convoyLeadX += convoySpeed * dt;

          // Update each of the 3 convoy vehicles smoothly onto front & rear axle terrain heights (zero float/sink)
          for (var ci = 0; ci < convoyCars.length; ci++) {
            var cv = convoyCars[ci];
            cv.x = convoyLeadX + cv.offset;
            var yRear = terrainHeight(cv.x - 1.15);
            var yFront = terrainHeight(cv.x + 1.15);
            cv.y = 0.5 * (yRear + yFront);
            var cTargetAng = Math.atan2(yFront - yRear, 2.3);
            cv.angle += (cTargetAng - cv.angle) * Math.min(1, 10.5 * dt);
          }

          // Emit floating musical notes (♪ ♫) and festive rose petals / confetti when convoy is in view
          var brideCar = convoyCars[0];
          var zurnaCar = convoyCars[2];
          weddingNoteTimer -= dt;
          if (weddingNoteTimer <= 0 && zurnaCar && Math.abs(zurnaCar.x - car.x) < 42) {
            weddingNoteTimer = lowFpsMode ? 0.55 : 0.34;
            weddingNotes.push({
              x: zurnaCar.x - 0.3 + (Math.random() - 0.5) * 1.1,
              y: zurnaCar.y + 1.95,
              vx: -1.1 + (Math.random() - 0.5) * 1.0,
              vy: 1.55 + Math.random() * 0.65,
              symbol: Math.random() < 0.5 ? '♪' : '♫',
              color: Math.random() < 0.5 ? '#FDE047' : '#F472B6',
              life: 1.45,
              maxLife: 1.45,
            });
          }

          if (!lowFpsMode || Math.random() < 0.45) {
            if (brideCar && Math.abs(brideCar.x - car.x) < 42 && Math.random() < 0.32) {
              var petalCols = ['#F43F5E', '#FB7185', '#FFFFFF', '#FDE047'];
              spawnParticle(
                brideCar.x - 1.2 + (Math.random() - 0.5) * 0.6,
                brideCar.y + 1.35 + Math.random() * 0.4,
                -2.2 - Math.random() * 1.8,
                0.8 + Math.random() * 1.4,
                2.8 + Math.random() * 2.2,
                petalCols[Math.floor(Math.random() * petalCols.length)],
                0.95,
                0.14,
                false
              );
            }
            if (zurnaCar && Math.abs(zurnaCar.x - car.x) < 42 && Math.random() < 0.28) {
              var confCols = ['#FDE047', '#4ADE80', '#38BDF8', '#FB7185'];
              spawnParticle(
                zurnaCar.x - 1.1 + (Math.random() - 0.5) * 0.7,
                zurnaCar.y + 1.45 + Math.random() * 0.35,
                -2.0 - Math.random() * 2.0,
                1.1 + Math.random() * 1.6,
                2.6 + Math.random() * 2.0,
                confCols[Math.floor(Math.random() * confCols.length)],
                0.9,
                0.18,
                false
              );
            }
          }

          // Proximity ŞƏNLİK meter (fills steadily within ~130m; livelier & louder horns closer up!)
          if (absGap <= 130) {
            var prox = Math.max(0, Math.min(1, 1 - absGap / 130));
            weddingFestivity = Math.min(100, weddingFestivity + (3.8 + prox * 9.5) * dt);

            weddingHornTimer -= dt;
            if (weddingHornTimer <= 0) {
              weddingHornTimer = 2.9 - prox * 1.45 + Math.random() * 0.8;
              var hornSource = brideCar || { x: convoyLeadX, y: terrainHeight(convoyLeadX) };
              weddingHornBubbles.push({
                x: hornSource.x,
                y: hornSource.y + 2.25,
                life: 1.5,
                maxLife: 1.5,
              });
              AudioEngine.playWeddingHorn(0.28 + prox * 0.72, false);
            }
          }

          // Victory at 100% ŞƏNLİK!
          if (weddingFestivity >= 100 && !isGameOver) {
            var fullWed = activeConfig.missionFullRewardAvailable !== false;
            var wCoins = fullWed ? 850 : Math.round(850 * 0.35);
            var wBG = fullWed ? 3 : 0;
            runCoins += wCoins;
            stuntMilestoneCoins += wCoins;
            runBlackGold += wBG;
            AudioEngine.playMilestone();
            AudioEngine.playWeddingHorn(1.0, true);
            burstConfetti(car.x + 1.2, car.y + 1.8);
            burstConfetti(car.x - 1.0, car.y + 2.1);
            addPopup(
              car.x,
              car.y + 2.4,
              fullWed
                ? '🎊 TOY KARVANINA QOŞULDUN! +' + wCoins + ' · +' + wBG + ' QARA QIZIL'
                : '🎊 TOY KARVANINA QOŞULDUN! +' + wCoins + ' (35% gündəlik bonus)',
              '#FDE047',
              1.18,
              true
            );
            triggerGameOver('MISSION_COMPLETE', {
              missionId: 'mission_wedding',
              missionSuccess: true,
              missionTitle: '🎊 TOY KARVANINA QOŞULDUN!',
              missionSubtitle: fullWed
                ? '100% ŞƏNLİK! Gəlin maşını, Güllü 07 və Zurna-Nağara ilə bayram etdin! (+' + wCoins + ' Qəpik, +' + wBG + ' Qara Qızıl)'
                : '100% ŞƏNLİK! Toy karvanı ilə bayram etdin! (+' + wCoins + ' Qəpik · 35% gündəlik rejim)',
              missionBonusCoins: wCoins,
              missionBonusBlackGold: wBG,
            });
          } else if (gapM > 420 && !isGameOver) {
            triggerGameOver('MISSION_FAILED', {
              missionId: 'mission_wedding',
              missionSuccess: false,
              missionTitle: 'KARVAN UZAQLAŞDI!',
              missionSubtitle: 'Karvandan 420m-dən çox geri qaldın. Qazı və Çay Nitronu işə sal!',
            });
          }
        }

        for (var hb = weddingHornBubbles.length - 1; hb >= 0; hb--) {
          weddingHornBubbles[hb].life -= dt;
          weddingHornBubbles[hb].y += 0.9 * dt;
          if (weddingHornBubbles[hb].life <= 0) weddingHornBubbles.splice(hb, 1);
        }
        for (var wn = weddingNotes.length - 1; wn >= 0; wn--) {
          var note = weddingNotes[wn];
          note.life -= dt;
          note.x += note.vx * dt;
          note.y += note.vy * dt;
          if (note.life <= 0) weddingNotes.splice(wn, 1);
        }
      }

      // Particles & popups update
      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(p, 1); continue; }
        pt.vy += GRAVITY * pt.gMul * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.confetti) pt.rot += 7 * dt;
      }
      for (var u = popups.length - 1; u >= 0; u--) {
        var pop = popups[u];
        pop.life -= dt;
        if (pop.life <= 0) { popups.splice(u, 1); continue; }
        pop.y += 1.65 * dt;
      }

      // Weather particles & ambient plane/seagulls update
      if (!lowFpsMode || Math.floor(simTime * 60) % 2 === 0) {
        for (var wd = 0; wd < weatherDrops.length; wd++) {
          var dr = weatherDrops[wd];
          dr.y += dr.v * dt;
          dr.x += (activeConfig.weather === 'rain' ? -95 : dr.drift) * dt;
          if (dr.y > height + 10) { dr.y = -10; dr.x = Math.random() * (width + 120); }
          if (dr.x < -20) dr.x = width + 15;
          if (dr.x > width + 20) dr.x = -15;
        }
        plane.x += 0.0085 * dt;
        if (plane.x > 1.35) { plane.x = -0.35; plane.y = 0.08 + Math.random() * 0.1; }
        ferrisAngle += dt * 0.22;
        for (var sh = 0; sh < caspianShips.length; sh++) {
          var ship = caspianShips[sh];
          ship.offset += ship.speed * ship.dir * dt;
          if (ship.offset > 1.25) ship.offset = -0.25;
          if (ship.offset < -0.25) ship.offset = 1.25;
        }
        for (var sg = 0; sg < seagulls.length; sg++) {
          seagulls[sg].x -= (seagulls[sg].speed + (activeConfig.hasXezriWind ? windStrength * 0.032 : 0)) * dt;
          if (seagulls[sg].x < -0.14) seagulls[sg].x = 1.14;
        }
      }

      // Personal Best Ghost Car recording (every 0.25s during Sərbəst Sürüş, capped at 900 samples)
      if (!activeConfig.missionId && !isGameOver && ghostRecSamples.length < 900) {
        ghostSampleTimer += dt;
        if (ghostRecSamples.length === 0 || ghostSampleTimer >= 0.25) {
          ghostSampleTimer = 0;
          ghostRecSamples.push([
            Math.round(simTime * 100) / 100,
            Math.round(car.x * 100) / 100,
            Math.round(car.y * 100) / 100,
            Math.round(car.angle * 100) / 100,
          ]);
        }
      }

      // Dynamic Speed Look-Ahead & Jump-Aware Zoom-Out so the road surface NEVER drops off the bottom edge
      var spdKmhNow = Math.abs(car.vx) * 3.6;
      var speedT = Math.max(0, Math.min(1, (spdKmhNow - 40) / 70));
      var speedEase = speedT * speedT * (3 - 2 * speedT);
      var groundAtCar = terrainHeight(car.x);
      var airAltitude = Math.max(0, car.y - groundAtCar - 1.1);
      var jumpZoomOut = Math.min(0.36, airAltitude * 0.068);
      var lookAhead = Math.max(2.1, Math.min(4.85, 2.2 + car.vx * 0.095 + speedEase * 1.35));
      cam.x += (car.x + lookAhead - cam.x) * Math.min(1, 5.2 * dt);
      var baseZoom = nitroActive
        ? Math.min(0.86, 1.0 - speedEase * 0.14 - 0.03)
        : 1.0 - speedEase * 0.14;
      var targetZoom = Math.max(0.56, baseZoom - jumpZoomOut);
      cam.zoom += (targetZoom - cam.zoom) * Math.min(1, 3.8 * dt);
      // Blend camera Y between car and ground on big jumps and clamp so road stays >= 64px above bottom
      var estPpm = BASE_PPM * cam.zoom * Math.min(1.22, Math.max(0.84, height / 390));
      var maxCamYForRoad = groundAtCar + Math.max(1.2, ((height - 64) - height * CAM_ANCHOR_Y) / Math.max(18, estPpm));
      var desiredCamY =
        airAltitude > 0.5
          ? groundAtCar + 0.95 + airAltitude * 0.48
          : car.y + 0.65 + Math.max(-0.4, Math.min(1.1, car.vy * 0.055));
      if (desiredCamY > maxCamYForRoad) desiredCamY = maxCamYForRoad;
      cam.y += (desiredCamY - cam.y) * Math.min(1, 5.6 * dt);
      cam.shake = Math.max(0, cam.shake - dt * 1.65);

      spawnWorldAhead(car.x + 185);

      var onLoose =
        rRes.inMud || fRes.inMud || rRes.inSnow || fRes.inSnow ||
        activeConfig.surfaceType === 'dirt' || activeConfig.surfaceType === 'mud' ||
        activeConfig.surfaceType === 'snow' || activeConfig.surfaceType === 'cobble';
      AudioEngine.updateContinuous(
        car.vx, P.maxForwardSpeed, driveThrottle, brakeOn,
        nitroActive, windStrength,
        rearWheel.grounded || frontWheel.grounded, onLoose,
        isGameOver, isPaused
      );

      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        var distOut = isGameOver ? frozenDistance : Math.max(0, Math.floor(car.x - 2));
        var missionHudPayload = undefined;
        if (activeConfig.missionId === 'mission_watermelon') {
          var mLeft = 0;
          for (var mc = 0; mc < melons.length; mc++) if (melons[mc].intact) mLeft++;
          missionHudPayload = {
            missionId: 'mission_watermelon',
            cargoType: activeConfig.cargoType || 'watermelon',
            xoncaWarned: xoncaWarned,
            melonsLeft: mLeft,
            melonsMax: MELON_MAX_COUNT,
            targetDistance: nextBazaarDist,
            bazaarMultiplier: getBazaarMultiplier(nextBazaarDist),
          };
        } else if (activeConfig.missionId === 'mission_wedding') {
          var wCenter = convoyLeadX - 12.5;
          var wDelta = Math.round(wCenter - car.x);
          missionHudPayload = {
            missionId: 'mission_wedding',
            convoyDistance: wDelta,
            festivity: Math.round(weddingFestivity),
            inConvoyZone: Math.abs(wDelta) <= 130,
          };
        }
        postToRN({
          type: 'HUD_UPDATE',
          payload: {
            distance: distOut,
            maxDistance: maxDistance,
            speed: isGameOver ? 0 : Math.round(Math.abs(car.vx) * 3.6),
            fuel: Math.round(fuel),
            runCoins: runCoins,
            isAirborne: airborne,
            turboRemaining: nitroActive ? Number(turboRemaining.toFixed(1)) : 0,
            nitroCharge: Math.round(nitroCharge),
            nitroActive: nitroActive,
            windPhase: windPhase,
            windStrength: windStrength,
            inMud: !!(rRes.inMud || fRes.inMud),
            inSnow: !!(rRes.inSnow || fRes.inSnow),
            fps: displayFps,
            missionHud: missionHudPayload,
          },
        });
      }
    }

    // =========================================================================
    // 7. CANVAS 2D RENDERER (Feathered Panorama, Grounded Props/Landmarks, 6 Gauges)
    // =========================================================================
    function lerp(a, b, t) { return a + (b - a) * t; }

    var CAM_ANCHOR_X = 0.46;
    var CAM_ANCHOR_Y = 0.56;

    function worldToScreen(wx, wy, camX, camY, ppm) {
      return {
        sx: width * CAM_ANCHOR_X + (wx - camX) * ppm,
        sy: height * CAM_ANCHOR_Y - (wy - camY) * ppm,
      };
    }

    function roundRectPath(x, y, w, h, r) {
      var rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }

    // Cached offscreen tile with wide 240px alpha-feathered edge for slow 0.028x distant panorama
    var featheredBg = null;
    var featheredBgW = 0;
    var featheredBgH = 0;
    var FEATHER_PX = 240;

    function getFeatheredBg(bg) {
      var targetH = Math.ceil(height * 1.12);
      var scale = targetH / Math.max(1, bg.naturalHeight);
      var drawW = Math.ceil(bg.naturalWidth * scale);
      var drawH = targetH;
      if (featheredBg && featheredBgW === drawW && featheredBgH === drawH) {
        return featheredBg;
      }
      var off = document.createElement('canvas');
      off.width = drawW;
      off.height = drawH;
      var octx = off.getContext('2d');
      octx.drawImage(bg, 0, 0, drawW, drawH);
      // Smooth horizontal alpha crossfade on left edge
      octx.globalCompositeOperation = 'destination-in';
      var mask = octx.createLinearGradient(0, 0, drawW, 0);
      var fFrac = Math.min(0.24, FEATHER_PX / Math.max(480, drawW));
      mask.addColorStop(0, 'rgba(0,0,0,0)');
      mask.addColorStop(fFrac, 'rgba(0,0,0,1)');
      mask.addColorStop(1, 'rgba(0,0,0,1)');
      octx.fillStyle = mask;
      octx.fillRect(0, 0, drawW, drawH);
      octx.globalCompositeOperation = 'source-over';
      featheredBg = off;
      featheredBgW = drawW;
      featheredBgH = drawH;
      return off;
    }

    // Helper for deterministic mid-ground hill Y at parallax X so grazing sheep stand flush on the hills
    function getMidgroundHillY(wx, baseY, amp1, amp2, freq1, freq2) {
      return baseY - 10 - (Math.sin(wx * freq1) * amp1 + Math.cos(wx * freq2) * amp2);
    }

    // Soft, atmospheric horizon-blended terrain silhouette layer (0.30x parallax) + Grazing Sheep Flocks + Near 0.60x foliage depth
    function drawMidgroundSilhouette(camX) {
      var mapId = activeConfig.mapId;
      var scroll = camX * BASE_PPM * 0.30;
      var baseY = height * 0.74;
      var step = lowFpsMode ? 28 : 16;

      var topCol = 'rgba(46, 76, 86, 0.20)';
      var botCol = 'rgba(46, 76, 86, 0.02)';
      var amp1 = 18, amp2 = 9, freq1 = 0.0045, freq2 = 0.012;

      if (mapId === 'map_shahdag') {
        topCol = 'rgba(130, 166, 198, 0.24)'; botCol = 'rgba(195, 222, 244, 0.03)';
        amp1 = 28; amp2 = 12;
      } else if (mapId === 'map_night_f1') {
        return;
      } else if (mapId === 'map_lenkeran') {
        topCol = 'rgba(34, 78, 44, 0.30)'; botCol = 'rgba(34, 78, 44, 0.04)';
        amp1 = 26; amp2 = 12;
      } else if (mapId === 'map_xinaliq') {
        topCol = 'rgba(72, 82, 102, 0.26)'; botCol = 'rgba(180, 198, 224, 0.04)';
        amp1 = 34; amp2 = 15;
      } else if (mapId === 'map_gobustan') {
        topCol = 'rgba(104, 74, 52, 0.24)'; botCol = 'rgba(104, 74, 52, 0.03)';
        amp1 = 30; amp2 = 13;
      } else if (mapId === 'map_icherisheher' || mapId === 'map_sheki') {
        topCol = 'rgba(64, 74, 48, 0.18)'; botCol = 'rgba(64, 74, 48, 0.02)';
        amp1 = 18; amp2 = 8;
      } else if (mapId === 'map_dagustu') {
        topCol = 'rgba(54, 42, 66, 0.24)'; botCol = 'rgba(54, 42, 66, 0.03)';
        amp1 = 20; amp2 = 9;
      }

      ctx.save();
      var grad = ctx.createLinearGradient(0, baseY - amp1 - amp2 - 14, 0, height);
      grad.addColorStop(0, topCol);
      grad.addColorStop(1, botCol);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (var sx = 0; sx <= width + step; sx += step) {
        var wx = sx + scroll;
        ctx.lineTo(sx, getMidgroundHillY(wx, baseY, amp1, amp2, freq1, freq2));
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Grazing Sheep Flocks (sheep_grazing.png) on Lənkəran, Şəki, and Xınalıq mid-ground hills (0.30x parallax)
      if (mapId === 'map_lenkeran' || mapId === 'map_sheki' || mapId === 'map_xinaliq') {
        var sheepImg = getImg('sheep_grazing');
        if (sheepImg && sheepImg.complete && sheepImg.naturalWidth > 0) {
          var sAsp = sheepImg.naturalWidth / Math.max(1, sheepImg.naturalHeight);
          var flockStride = 420;
          var firstFlock = Math.floor((scroll - 120) / flockStride);
          var lastFlock = Math.ceil((scroll + width + 120) / flockStride);
          for (var fi = firstFlock; fi <= lastFlock; fi++) {
            var flockSeed = Math.abs(fi * 97 + 13);
            var flockCount = 2 + (flockSeed % 3); // 2 to 4 sheep per picturesque cluster
            var flockBaseWx = fi * flockStride + ((flockSeed * 53) % 140);
            for (var si = 0; si < flockCount; si++) {
              var shWx = flockBaseWx + si * 34 + (((flockSeed + si * 19) % 13) - 6);
              var shSx = shWx - scroll;
              if (shSx < -50 || shSx > width + 50) continue;
              var hillY = getMidgroundHillY(shWx, baseY, amp1, amp2, freq1, freq2);
              var shScale = 0.82 + (((flockSeed + si * 7) % 10) * 0.032);
              var shH = 26 * shScale;
              var shW = shH * sAsp;
              var flipDir = (flockSeed + si) % 2 === 0 ? 1 : -1;
              var grazeBob = Math.sin(simTime * 2.1 + flockSeed + si * 1.4) * 1.4;
              var grazeTilt = Math.sin(simTime * 1.7 + si * 2.1) * 0.045;
              ctx.save();
              ctx.globalAlpha = 0.92;
              ctx.translate(shSx, hillY + 8 + grazeBob);
              ctx.scale(flipDir, 1);
              ctx.rotate(grazeTilt);
              ctx.drawImage(sheepImg, -shW * 0.5, -shH * 0.85, shW, shH);
              ctx.restore();
            }
          }
        }
      }

      // Layer 3: Near-depth subtle swaying roadside foliage / coastal rail silhouette (0.60x parallax)
      if (!lowFpsMode && (mapId === 'map_lenkeran' || mapId === 'map_bulvar' || mapId === 'map_dagustu')) {
        var nearScroll = camX * BASE_PPM * 0.60;
        var nearY = height * 0.84;
        var windLean = (activeConfig.hasXezriWind ? windStrength * 9 : 0) + Math.sin(simTime * 2.6) * 2.5;
        ctx.save();
        ctx.fillStyle =
          mapId === 'map_lenkeran'
            ? 'rgba(22, 68, 36, 0.24)'
            : mapId === 'map_dagustu'
              ? 'rgba(42, 34, 58, 0.22)'
              : 'rgba(28, 62, 74, 0.18)';
        var bushStride = 96;
        var b0 = Math.floor((nearScroll - 60) / bushStride);
        var b1 = Math.ceil((nearScroll + width + 60) / bushStride);
        for (var bi = b0; bi <= b1; bi++) {
          var bsx = bi * bushStride - nearScroll + ((Math.abs(bi * 31) % 28) - 14);
          var bh = 16 + (Math.abs(bi * 17) % 14);
          var bw = 28 + (Math.abs(bi * 23) % 22);
          ctx.beginPath();
          ctx.moveTo(bsx - bw * 0.5, height);
          ctx.quadraticCurveTo(bsx + windLean, nearY - bh, bsx + bw * 0.5, height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawPaintedBackgroundAndAmbience(camX) {
      // Base matching sky gradient underneath so crossfade is 100% seamless
      var skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (activeConfig.mapId === 'map_night_f1') {
        skyGrad.addColorStop(0, '#090F24'); skyGrad.addColorStop(1, '#1B2A4A');
      } else if (activeConfig.mapId === 'map_dagustu') {
        skyGrad.addColorStop(0, '#222848'); skyGrad.addColorStop(1, '#C4774A');
      } else if (activeConfig.mapId === 'map_shahdag') {
        skyGrad.addColorStop(0, '#5B84B1'); skyGrad.addColorStop(1, '#D5E6F5');
      } else {
        skyGrad.addColorStop(0, '#3C6E9E'); skyGrad.addColorStop(1, '#A9CCE3');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Layer 1: Distant Panorama at smooth Far parallax (0.10x on Bulvar/Dagustu/Lenkeran, 0.045x on others)
      var bg = getImg('mapBg');
      if (bg) {
        var tileImg = getFeatheredBg(bg);
        var drawW = featheredBgW;
        var drawH = featheredBgH;
        var drawY = Math.round(-(drawH - height) * 0.42);
        var overlap = Math.min(FEATHER_PX, Math.floor(drawW * 0.22));
        var stride = Math.max(240, drawW - overlap);
        var farParallax =
          activeConfig.mapId === 'map_bulvar' ||
          activeConfig.mapId === 'map_dagustu' ||
          activeConfig.mapId === 'map_lenkeran'
            ? 0.10
            : 0.045;
        var scrollX = ((camX * BASE_PPM * farParallax) % stride + stride) % stride;
        var maxTiles = Math.ceil((width + stride * 2) / stride);

        ctx.drawImage(bg, -scrollX, drawY, drawW, drawH);
        for (var tile = 0; tile <= maxTiles; tile++) {
          var tileX = tile * stride - scrollX;
          if (tileX > width || tileX + drawW < 0) continue;
          ctx.drawImage(tileImg, tileX, drawY, drawW, drawH);
        }
      }

      // Gradual Day -> Sunset -> Night sky tint progression on daylight maps
      if (activeConfig.isDaylightCycle) {
        var cycle = ((Math.max(0, car.x) % 2400) / 2400);
        if (cycle > 0.35 && cycle < 0.7) {
          var sunsetA = Math.sin(((cycle - 0.35) / 0.35) * Math.PI) * 0.22;
          ctx.fillStyle = 'rgba(249, 115, 22, ' + sunsetA.toFixed(3) + ')';
          ctx.fillRect(0, 0, width, height * 0.72);
        } else if (cycle >= 0.7) {
          var nightA = Math.sin(((cycle - 0.7) / 0.3) * Math.PI) * 0.36;
          ctx.fillStyle = 'rgba(12, 20, 48, ' + nightA.toFixed(3) + ')';
          ctx.fillRect(0, 0, width, height * 0.75);
        }
      }

      // Passing airplane contrail high in the sky (skipped in lowFpsMode)
      if (!lowFpsMode && plane.x > -0.25 && plane.x < 1.25) {
        var px = plane.x * width;
        var py = plane.y * height;
        var cGrad = ctx.createLinearGradient(px - 120, py, px, py);
        cGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        cGrad.addColorStop(1, 'rgba(255, 255, 255, 0.36)');
        ctx.strokeStyle = cGrad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px - 120, py);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(px + 2, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rotating Baku Eye (baku_ferris_wheel.png) on Baku Boulevard & Dağüstü Park (0.28x mid-far parallax)
      if (activeConfig.mapId === 'map_bulvar' || activeConfig.mapId === 'map_dagustu') {
        var ferrisImg = getImg('baku_ferris_wheel');
        if (ferrisImg && ferrisImg.complete && ferrisImg.naturalWidth > 0) {
          var ferrisStride = Math.max(1500, width * 2.1);
          var ferrisScroll = ((camX * BASE_PPM * 0.28) % ferrisStride + ferrisStride) % ferrisStride;
          var fx = ferrisStride * 0.56 - ferrisScroll;
          if (fx < -160) fx += ferrisStride;
          if (fx > -160 && fx < width + 160) {
            var wheelDiam = Math.max(92, Math.min(138, height * 0.34));
            var fy = height * 0.43;
            var baseGroundY = height * 0.65;
            ctx.save();
            // Subtle A-frame steel support legs underneath the rotating hub
            ctx.strokeStyle =
              activeConfig.mapId === 'map_dagustu'
                ? 'rgba(38, 28, 52, 0.74)'
                : 'rgba(30, 41, 59, 0.68)';
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.lineTo(fx - wheelDiam * 0.26, baseGroundY);
            ctx.moveTo(fx, fy);
            ctx.lineTo(fx + wheelDiam * 0.26, baseGroundY);
            ctx.moveTo(fx - wheelDiam * 0.16, fy + (baseGroundY - fy) * 0.62);
            ctx.lineTo(fx + wheelDiam * 0.16, fy + (baseGroundY - fy) * 0.62);
            ctx.stroke();

            // Smoothly rotate baku_ferris_wheel.png around its exact dead-center
            ctx.translate(fx, fy);
            ctx.rotate(ferrisAngle);
            ctx.drawImage(
              ferrisImg,
              -wheelDiam * 0.5,
              -wheelDiam * 0.5,
              wheelDiam,
              wheelDiam
            );
            ctx.restore();
          }
        }
      }

      // Gliding Caspian Ships (caspian_ship.png) along distant sea horizon with gentle bobbing & faint wake ripples
      if (activeConfig.isCoastal) {
        var seaY = height * 0.54;
        var shipImg = getImg('caspian_ship');
        if (shipImg && shipImg.complete && shipImg.naturalWidth > 0) {
          var shAsp = shipImg.naturalWidth / Math.max(1, shipImg.naturalHeight);
          var shipScroll = (camX * BASE_PPM * 0.22) % Math.max(1000, width * 1.6);
          for (var shi = 0; shi < caspianShips.length; shi++) {
            var sp = caspianShips[shi];
            var spanW = Math.max(1000, width * 1.6);
            var sx = (((sp.offset * spanW - shipScroll) % spanW) + spanW) % spanW - 140;
            if (sx < -140 || sx > width + 140) continue;
            var shipW = 76 * sp.scale;
            var shipH = shipW / Math.max(0.5, shAsp);
            var bobY = Math.sin(simTime * 1.65 + sp.phase) * 2.1;
            var sy = seaY + 4 + (shi * 7) + bobY;
            ctx.save();
            ctx.globalAlpha = activeConfig.mapId === 'map_night_f1' ? 0.62 : 0.88;
            ctx.translate(sx, sy);
            // Tiny faint white wake ripples trailing behind hull
            ctx.strokeStyle = 'rgba(241, 245, 249, 0.42)';
            ctx.lineWidth = 1.4;
            var wakeDir = -sp.dir;
            for (var wk = 0; wk < 3; wk++) {
              var wkOff = (shipW * 0.46 + wk * 12 + ((simTime * 14) % 10)) * wakeDir;
              ctx.beginPath();
              ctx.moveTo(wkOff, 2 + wk * 1.2);
              ctx.lineTo(wkOff + 10 * wakeDir, 2 + wk * 1.2);
              ctx.stroke();
            }
            if (sp.dir < 0) ctx.scale(-1, 1);
            ctx.drawImage(shipImg, -shipW * 0.5, -shipH * 0.84, shipW, shipH);
            ctx.restore();
          }
        }
      }

      // Flapping Caspian Seagulls (seagull_up.png / seagull_down.png alternating every ~0.28s)
      if (activeConfig.isCoastal && !lowFpsMode) {
        var gullUp = getImg('seagull_up');
        var gullDown = getImg('seagull_down');
        if (
          gullUp && gullUp.complete && gullUp.naturalWidth > 0 &&
          gullDown && gullDown.complete && gullDown.naturalWidth > 0
        ) {
          for (var sg = 0; sg < seagulls.length; sg++) {
            var g = seagulls[sg];
            var gx = g.x * width;
            var gy = g.y * height + Math.sin(simTime * 2.4 + g.phase * 10) * 5.5;
            var wingUp = Math.floor((simTime + g.phase) / 0.28) % 2 === 0;
            var gImg = wingUp ? gullUp : gullDown;
            var gAsp = gImg.naturalWidth / Math.max(1, gImg.naturalHeight);
            var gW = 30 * (g.scale || 1);
            var gH = gW / Math.max(0.5, gAsp);
            ctx.save();
            ctx.globalAlpha = activeConfig.mapId === 'map_night_f1' ? 0.55 : 0.92;
            ctx.translate(gx, gy);
            ctx.drawImage(gImg, -gW * 0.5, -gH * 0.5, gW, gH);
            ctx.restore();
          }
        }
      }

      // Shimmering Caspian Sea waves & Night F1 glowing city reflections
      if (activeConfig.isCoastal) {
        var seaWaveY = height * 0.54;
        ctx.save();
        var waveCount = lowFpsMode ? 5 : 11;
        for (var wv = 0; wv < waveCount; wv++) {
          var wy = seaWaveY + wv * 7;
          var wx = (((wv * 137 - camX * 10) % width) + width) % width;
          var wLen = 28 + (wv % 3) * 18;
          ctx.strokeStyle = activeConfig.mapId === 'map_night_f1'
            ? (wv % 2 === 0 ? 'rgba(56, 189, 248, 0.34)' : 'rgba(244, 63, 94, 0.30)')
            : 'rgba(224, 244, 255, 0.28)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + wLen, wy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Drifting Xinaliq valley fog ribbons
      if (activeConfig.weather === 'fog') {
        ctx.save();
        var fogA = 0.22 + Math.sin(simTime * 0.8) * 0.05;
        var fGrad = ctx.createLinearGradient(0, height * 0.42, 0, height * 0.78);
        fGrad.addColorStop(0, 'rgba(226, 236, 250, 0)');
        fGrad.addColorStop(0.5, 'rgba(226, 236, 250, ' + fogA.toFixed(2) + ')');
        fGrad.addColorStop(1, 'rgba(226, 236, 250, 0)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(0, height * 0.42, width, height * 0.36);
        ctx.restore();
      }

      // Layer 2 & 3: Mid-Ground Silhouette (0.30x) + Grazing Sheep + Near Foliage (0.60x)
      drawMidgroundSilhouette(camX);

      ctx.fillStyle = activeConfig.horizonFogColor || 'rgba(0,0,0,0)';
      ctx.fillRect(0, height * 0.48, width, height * 0.52);
    }

    function drawPropsRadarsAndFlags(camX, camY, ppm) {
      // 0. Grounded Landmarks anchored flush onto terrainHeight(lm.x) — NEVER floating in sky!
      for (var l = 0; l < landmarksList.length; l++) {
        var lm = landmarksList[l];
        var lmImg = getImg(lm.key);
        if (!lmImg) continue;
        var lp = worldToScreen(lm.x, terrainHeight(lm.x), camX, camY, ppm);
        var lmH = Math.min(188, 4.0 * ppm);
        var lmW = lmH * (lmImg.naturalWidth / lmImg.naturalHeight);
        if (lp.sx + lmW < -60 || lp.sx - lmW > width + 60) continue;
        ctx.drawImage(lmImg, lp.sx - lmW * 0.5, lp.sy - lmH + 6, lmW, lmH);
      }

      // 1. Roadside props anchored flush onto terrainHeight(pr.x) (+4px planted into ground)
      for (var i = 0; i < propsList.length; i++) {
        var pr = propsList[i];
        var img = getImg(pr.key);
        if (!img) continue;
        var pt = worldToScreen(pr.x, terrainHeight(pr.x), camX, camY, ppm);
        if (pt.sx < -140 || pt.sx > width + 140) continue;
        var hPx = Math.min(114, 2.2 * ppm) * pr.scale;
        var wPx = hPx * (img.naturalWidth / img.naturalHeight);
        ctx.drawImage(img, pt.sx - wPx * 0.5, pt.sy - hPx + 4, wPx, hPx);
      }

      // 2. Interactive Speed Radars (clean sprite only — no duplicate code-drawn red 90 circle!)
      var radImg = getImg('prop_radar_camera');
      for (var r = 0; r < radars.length; r++) {
        var rad = radars[r];
        var ry = terrainHeight(rad.x);
        var rp = worldToScreen(rad.x, ry, camX, camY, ppm);
        if (rp.sx < -90 || rp.sx > width + 90) continue;
        if (radImg) {
          var rh = 2.35 * ppm;
          var rw = rh * (radImg.naturalWidth / radImg.naturalHeight);
          ctx.drawImage(radImg, rp.sx - rw * 0.5, rp.sy - rh + 4, rw, rh);
        }
      }

      // 3. Distance Level Milestone Flags (200m, 400m, 600m, 800m, +400m...)
      var flagImg = getImg('prop_record_flag');
      for (var m = 0; m < milestones.length; m++) {
        var ms = milestones[m];
        var my = terrainHeight(ms.x);
        var mp = worldToScreen(ms.x, my, camX, camY, ppm);
        if (mp.sx < -90 || mp.sx > width + 90) continue;
        if (flagImg) {
          var fh = 2.2 * ppm;
          var fw = fh * (flagImg.naturalWidth / flagImg.naturalHeight);
          ctx.drawImage(flagImg, mp.sx - fw * 0.5, mp.sy - fh + 4, fw, fh);
        }
        ctx.save();
        ctx.fillStyle = ms.crossed ? '#4ADE80' : '#FACC15';
        ctx.font = '900 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ms.dist + 'm', mp.sx, mp.sy - 2.3 * ppm);
        ctx.restore();
      }

      // 3B. Golden Personal Best Flag (planted directly on the road at activeConfig.bestDistance)
      if (activeConfig.bestDistance > 30) {
        var pbX = activeConfig.bestDistance + 2;
        var pbY = terrainHeight(pbX);
        var pbp = worldToScreen(pbX, pbY, camX, camY, ppm);
        if (pbp.sx >= -110 && pbp.sx <= width + 110) {
          var poleH = Math.min(108, 2.55 * ppm);
          var wave = Math.sin(simTime * 5.2) * 3.5;
          ctx.save();
          // Soft golden glow behind flag
          var gGlow = ctx.createRadialGradient(pbp.sx, pbp.sy - poleH * 0.72, 4, pbp.sx, pbp.sy - poleH * 0.72, 46);
          gGlow.addColorStop(0, pbFlagCrossed ? 'rgba(74, 222, 128, 0.55)' : 'rgba(250, 204, 21, 0.58)');
          gGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = gGlow;
          ctx.beginPath();
          ctx.arc(pbp.sx, pbp.sy - poleH * 0.72, 46, 0, Math.PI * 2);
          ctx.fill();

          // Golden flagpole planted into ground
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(pbp.sx - 2.5, pbp.sy - poleH, 5, poleH + 4);
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(pbp.sx, pbp.sy - poleH, 4.5, 0, Math.PI * 2);
          ctx.fill();

          // Waving golden pennant
          ctx.fillStyle = pbFlagCrossed ? '#22C55E' : '#F59E0B';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pbp.sx + 2, pbp.sy - poleH + 4);
          ctx.quadraticCurveTo(pbp.sx + 26, pbp.sy - poleH + 10 + wave, pbp.sx + 48, pbp.sy - poleH + 16 - wave * 0.5);
          ctx.lineTo(pbp.sx + 2, pbp.sy - poleH + 30);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crisp REKORDUN (XXX m) pill label
          var pbLabel = '★ REKORDUN (' + activeConfig.bestDistance + ' m)';
          ctx.font = '900 10px sans-serif';
          var tw = ctx.measureText(pbLabel).width + 14;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = pbFlagCrossed ? '#4ADE80' : '#FACC15';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(pbp.sx - tw * 0.5, pbp.sy - poleH - 25, tw, 19, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pbFlagCrossed ? '#86EFAC' : '#FDE047';
          ctx.textAlign = 'center';
          ctx.fillText(pbLabel, pbp.sx, pbp.sy - poleH - 12);
          ctx.restore();
        }
      }

      // 4. Distance Zone Signs (0m / 450m / 950m / 1450m+)
      var zones = [
        { d: 0, label: '0m · START' },
        { d: 450, label: '450m · ZONA II' },
        { d: 950, label: '950m · ZONA III' },
        { d: 1450, label: '1450m+ · RALLİ' },
      ];
      for (var z = 0; z < zones.length; z++) {
        var zx = zones[z].d + 2;
        var zp = worldToScreen(zx, terrainHeight(zx), camX, camY, ppm);
        if (zp.sx < -90 || zp.sx > width + 90) continue;
        ctx.save();
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(zp.sx - 2, zp.sy - 52, 4, 54);
        ctx.fillStyle = '#1E3A8A';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(zp.sx - 44, zp.sy - 72, 88, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(zones[z].label, zp.sx, zp.sy - 58);
        ctx.restore();
      }
    }

    function drawTerrainAndBridges(camX, camY, ppm) {
      var stepPx = 10;
      var pts = [];
      for (var sx = -stepPx; sx <= width + stepPx * 2; sx += stepPx) {
        var wx = camX + (sx - width * CAM_ANCHOR_X) / ppm;
        var wy = ravineFloorHeight(wx);
        var sy = height * CAM_ANCHOR_Y - (wy - camY) * ppm;
        pts.push({ sx: sx, sy: sy, wx: wx, inBridge: !!findBridgeAt(wx) });
      }

      var mapId = activeConfig.mapId;
      var isAsphaltBiome = mapId === 'map_bulvar' || mapId === 'map_dagustu' || mapId === 'map_night_f1';
      var isCobbleBiome = mapId === 'map_sheki' || mapId === 'map_icherisheher';
      var isSnowBiome = mapId === 'map_shahdag';
      var isForestBiome = mapId === 'map_lenkeran';

      // 1. Multi-layer Subterranean Strata Fill (clipped to exact terrain contour)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].sx, height + 24);
      for (var i = 0; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
      ctx.lineTo(pts[pts.length - 1].sx, height + 24);
      ctx.closePath();

      var subGrad = ctx.createLinearGradient(0, height * 0.42, 0, height);
      if (isSnowBiome) {
        subGrad.addColorStop(0, '#3B4D61');
        subGrad.addColorStop(0.45, '#253345');
        subGrad.addColorStop(1, '#121A26');
      } else if (isAsphaltBiome) {
        subGrad.addColorStop(0, '#3D352E');
        subGrad.addColorStop(0.42, '#2A221D');
        subGrad.addColorStop(1, '#141110');
      } else if (isCobbleBiome) {
        subGrad.addColorStop(0, '#6E563F');
        subGrad.addColorStop(0.45, '#4A3828');
        subGrad.addColorStop(1, '#261C14');
      } else if (isForestBiome) {
        subGrad.addColorStop(0, '#3E2B1E');
        subGrad.addColorStop(0.48, '#281B12');
        subGrad.addColorStop(1, '#140D08');
      } else {
        // Gobustan & Xinaliq: layered sandstone & mountain rock strata
        subGrad.addColorStop(0, activeConfig.subsoilTopColor || '#6B523E');
        subGrad.addColorStop(0.45, '#4A3628');
        subGrad.addColorStop(1, activeConfig.subsoilBotColor || '#211812');
      }
      ctx.fillStyle = subGrad;
      ctx.fill();

      // Subtle wavy subterranean rock/earth strata bands clipped inside terrain
      ctx.clip();
      var bandColors = isSnowBiome
        ? ['rgba(148, 197, 238, 0.12)', 'rgba(15, 23, 42, 0.28)']
        : isForestBiome
        ? ['rgba(86, 60, 38, 0.24)', 'rgba(20, 12, 6, 0.30)']
        : isCobbleBiome
        ? ['rgba(168, 134, 98, 0.16)', 'rgba(42, 30, 20, 0.24)']
        : ['rgba(196, 154, 114, 0.12)', 'rgba(24, 18, 14, 0.26)'];

      for (var band = 0; band < 2; band++) {
        var depthOff = band === 0 ? 34 : 74;
        ctx.strokeStyle = bandColors[band];
        ctx.lineWidth = band === 0 ? 16 : 24;
        ctx.beginPath();
        for (var bi = 0; bi < pts.length; bi++) {
          var waveY = Math.sin(pts[bi].wx * 0.26 + band * 2.1) * 5;
          var by = pts[bi].sy + depthOff + waveY;
          if (bi === 0) ctx.moveTo(pts[bi].sx, by);
          else ctx.lineTo(pts[bi].sx, by);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Helper to stroke contiguous non-bridge road segments at a given vertical offset
      function strokeRoadOffset(yOff, color, lineW, dashArr) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineW;
        ctx.lineCap = 'butt';
        if (dashArr) ctx.setLineDash(dashArr);
        ctx.beginPath();
        var drawing = false;
        for (var j = 0; j < pts.length; j++) {
          if (pts[j].inBridge) { drawing = false; continue; }
          if (!drawing) { ctx.moveTo(pts[j].sx, pts[j].sy + yOff); drawing = true; }
          else ctx.lineTo(pts[j].sx, pts[j].sy + yOff);
        }
        ctx.stroke();
        ctx.restore();
      }

      var capH = 14;

      // 2. Biome-Authentic Road Top Cap (exact top edge aligned pixel-for-pixel with terrainHeight(x)!)
      if (isAsphaltBiome) {
        // Concrete curb rim underneath asphalt
        strokeRoadOffset(capH + 1.5, mapId === 'map_night_f1' ? '#475569' : '#94A3B8', 3.5);
        // Dark textured asphalt top cap (14px)
        strokeRoadOffset(capH * 0.5, mapId === 'map_night_f1' ? '#171C28' : '#262C36', capH);
        // Subtle light asphalt crown edge right at y = sy + 1.2
        strokeRoadOffset(1.2, mapId === 'map_night_f1' ? '#334155' : '#4B5563', 2.4);
        // World-locked dashed white/yellow lane lines along the asphalt cap
        ctx.save();
        ctx.strokeStyle = mapId === 'map_dagustu' ? 'rgba(250, 204, 21, 0.78)' : 'rgba(241, 245, 249, 0.75)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (var al = 0; al < pts.length - 1; al++) {
          var ap0 = pts[al]; var ap1 = pts[al + 1];
          if (ap0.inBridge || ap1.inBridge) continue;
          if ((Math.floor(ap0.wx * 0.55) & 1) === 0) {
            ctx.moveTo(ap0.sx, ap0.sy + 7.5);
            ctx.lineTo(ap1.sx, ap1.sy + 7.5);
          }
        }
        ctx.stroke();
        ctx.restore();
      } else if (isCobbleBiome) {
        // Warm cobblestone bed + mortar base
        strokeRoadOffset(capH + 1, '#3F3226', 3);
        strokeRoadOffset(capH * 0.5, '#8A7660', capH);
        strokeRoadOffset(1.4, '#B5A18A', 2.5);
        // Repeating world-locked cobblestone blocks & mortar joints
        ctx.save();
        var lastStone = -99999;
        for (var ci = 0; ci < pts.length - 1; ci++) {
          var cp0 = pts[ci]; var cp1 = pts[ci + 1];
          if (cp0.inBridge || cp1.inBridge) continue;
          var stoneIdx = Math.floor(cp0.wx * 2.2);
          if (stoneIdx !== lastStone) {
            lastStone = stoneIdx;
            var ang = Math.atan2(cp1.sy - cp0.sy, cp1.sx - cp0.sx);
            ctx.save();
            ctx.translate(cp0.sx, cp0.sy + 7);
            ctx.rotate(ang);
            ctx.fillStyle = stoneIdx % 2 === 0 ? '#9E8972' : '#7C6854';
            ctx.fillRect(-5, -5.5, 9, 5);
            ctx.fillStyle = stoneIdx % 2 === 0 ? '#796552' : '#94806B';
            ctx.fillRect(-3, 0.5, 9, 5);
            ctx.strokeStyle = 'rgba(42, 30, 20, 0.55)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-5, 0); ctx.lineTo(5, 0);
            ctx.moveTo(0, -5.5); ctx.lineTo(0, 5.5);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      } else if (isSnowBiome) {
        // Thick bright snow crust cap with icy cyan underside highlight
        strokeRoadOffset(capH + 1.5, '#7DD3FC', 4);
        strokeRoadOffset(capH * 0.5, '#E2F1FA', capH);
        strokeRoadOffset(1.5, '#FFFFFF', 3);
        // Subtle icy glint dashes
        ctx.save();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (var si = 0; si < pts.length - 1; si++) {
          var sp0 = pts[si]; var sp1 = pts[si + 1];
          if (sp0.inBridge || sp1.inBridge) continue;
          if (Math.floor(sp0.wx * 0.9) % 3 === 0) {
            ctx.moveTo(sp0.sx, sp0.sy + 9);
            ctx.lineTo(sp1.sx, sp1.sy + 9);
          }
        }
        ctx.stroke();
        ctx.restore();
      } else if (isForestBiome) {
        // Wet muddy forest trail cap + lush green grass edge tufts
        strokeRoadOffset(capH + 1.5, '#2A1B10', 3.5);
        strokeRoadOffset(capH * 0.5, '#593E2A', capH);
        strokeRoadOffset(1.6, '#4D7C3E', 3.2);
        // Small world-locked green grass edge tufts along the road edge
        if (!lowFpsMode) {
          ctx.save();
          ctx.strokeStyle = '#65A30D';
          ctx.lineWidth = 1.8;
          var lastTuft = -99999;
          for (var fi = 0; fi < pts.length; fi++) {
            var fp = pts[fi];
            if (fp.inBridge || isInMudPatch(fp.wx)) continue;
            var tIdx = Math.floor(fp.wx * 1.4);
            if (tIdx !== lastTuft && tIdx % 2 === 0) {
              lastTuft = tIdx;
              ctx.beginPath();
              ctx.moveTo(fp.sx, fp.sy + 2);
              ctx.lineTo(fp.sx - 2.5, fp.sy - 4);
              ctx.moveTo(fp.sx + 1, fp.sy + 2);
              ctx.lineTo(fp.sx + 3.5, fp.sy - 3.5);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      } else {
        // Gobustan & Xinaliq: cracked rocky ridge cap
        strokeRoadOffset(capH + 1.5, '#3E2D22', 3.5);
        strokeRoadOffset(capH * 0.5, activeConfig.roadBodyColor || '#6B5544', capH);
        strokeRoadOffset(1.5, activeConfig.roadTopColor || '#9A8068', 3);
        // Subtle world-locked rock crack ticks
        ctx.save();
        ctx.strokeStyle = 'rgba(32, 22, 16, 0.55)';
        ctx.lineWidth = 1.4;
        var lastCrack = -99999;
        for (var ri = 0; ri < pts.length; ri++) {
          var rp = pts[ri];
          if (rp.inBridge) continue;
          var rIdx = Math.floor(rp.wx * 1.1);
          if (rIdx !== lastCrack && rIdx % 2 === 0) {
            lastCrack = rIdx;
            ctx.beginPath();
            ctx.moveTo(rp.sx, rp.sy + 3);
            ctx.lineTo(rp.sx + (rIdx % 3 === 0 ? 4 : -4), rp.sy + 12);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 3. Surface overlays: Mud / Snow / Speed bumps / Night F1 neon curb
      for (var s = 0; s < pts.length - 1; s++) {
        var p0 = pts[s];
        var p1 = pts[s + 1];
        if (p0.inBridge || p1.inBridge) continue;
        if (isInMudPatch(p0.wx)) {
          ctx.strokeStyle = '#4A2B16';
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy + 3); ctx.lineTo(p1.sx, p1.sy + 3); ctx.stroke();
        } else if (isInSnowPatch(p0.wx)) {
          ctx.strokeStyle = '#F0F9FF';
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy + 2); ctx.lineTo(p1.sx, p1.sy + 2); ctx.stroke();
        } else if (activeConfig.hasSpeedBumps && speedBumpHeight(p0.wx) > 0.08 && speedBumpHeight(p0.wx) < 0.35) {
          ctx.strokeStyle = Math.floor(p0.wx * 3) % 2 === 0 ? '#FACC15' : '#111827';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy + 2); ctx.lineTo(p1.sx, p1.sy + 2); ctx.stroke();
        } else if (activeConfig.surfaceType === 'f1') {
          ctx.strokeStyle = Math.floor(p0.wx * 0.7) % 2 === 0 ? '#F43F5E' : '#38BDF8';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy + capH); ctx.lineTo(p1.sx, p1.sy + capH); ctx.stroke();
        }
      }

      // Draw Wobbly Wooden Suspension Bridges
      for (var bIdx = 0; bIdx < bridges.length; bIdx++) {
        var b = bridges[bIdx];
        var pStart = worldToScreen(b.nodes[0].x, b.nodes[0].y, camX, camY, ppm);
        var pEnd = worldToScreen(b.nodes[b.segs].x, b.nodes[b.segs].y, camX, camY, ppm);
        if (pEnd.sx < -60 || pStart.sx > width + 60) continue;

        ctx.save();
        // Wooden pylons at both ends
        var postH = 2.0 * ppm;
        ctx.fillStyle = '#5C3A21';
        ctx.fillRect(pStart.sx - 5, pStart.sy - postH, 10, postH + 14);
        ctx.fillRect(pEnd.sx - 5, pEnd.sy - postH, 10, postH + 14);

        // Suspension rope curve + vertical hangers
        ctx.strokeStyle = '#D6B98C';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pStart.sx, pStart.sy - postH + 4);
        var midNode = b.nodes[Math.floor(b.segs / 2)];
        var pMid = worldToScreen(midNode.x, midNode.y, camX, camY, ppm);
        ctx.quadraticCurveTo(pMid.sx, pMid.sy - postH * 0.12, pEnd.sx, pEnd.sy - postH + 4);
        ctx.stroke();

        // Individual swaying wooden planks
        for (var k = 0; k < b.segs; k++) {
          var n0 = worldToScreen(b.nodes[k].x, b.nodes[k].y, camX, camY, ppm);
          var n1 = worldToScreen(b.nodes[k + 1].x, b.nodes[k + 1].y, camX, camY, ppm);

          // Vertical rope hanger
          if (k > 0) {
            var frac = k / b.segs;
            var ropeY = (1 - frac) * (1 - frac) * (pStart.sy - postH + 4) +
                        2 * (1 - frac) * frac * (pMid.sy - postH * 0.12) +
                        frac * frac * (pEnd.sy - postH + 4);
            ctx.strokeStyle = 'rgba(214, 185, 140, 0.55)';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(n0.sx, ropeY); ctx.lineTo(n0.sx, n0.sy); ctx.stroke();
          }

          ctx.strokeStyle = k % 2 === 0 ? '#8B5A2B' : '#734822';
          ctx.lineWidth = 9;
          ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(n0.sx, n0.sy + 4); ctx.lineTo(n1.sx, n1.sy + 4); ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawPickups(camX, camY, ppm) {
      var bob = Math.sin(simTime * 4.5) * 0.1;
      for (var i = 0; i < pickups.length; i++) {
        var pk = pickups[i];
        if (pk.taken) continue;
        var pt = worldToScreen(pk.x, pk.y + bob, camX, camY, ppm);
        if (pt.sx < -60 || pt.sx > width + 60) continue;

        ctx.save();
        if (pk.kind === 'COIN') {
          var coinImg = getImg('pickup_coin');
          var sz = Math.max(24, 0.72 * ppm);
          if (coinImg) ctx.drawImage(coinImg, pt.sx - sz * 0.5, pt.sy - sz * 0.5, sz, sz);
        } else if (pk.kind === 'WATERMELON') {
          var isPomDraw = (activeConfig.cargoType || 'watermelon') === 'pomegranate';
          var wmImg = getImg(isPomDraw ? 'pomegranate_whole' : 'watermelon_whole');
          var wH = Math.max(30, 0.92 * ppm);
          var wAsp = wmImg ? wmImg.naturalWidth / Math.max(1, wmImg.naturalHeight) : 0.88;
          var wW = wH * wAsp;
          var wmHalo = ctx.createRadialGradient(pt.sx, pt.sy, wH * 0.12, pt.sx, pt.sy, wH * 0.9);
          wmHalo.addColorStop(0, isPomDraw ? 'rgba(251, 113, 133, 0.5)' : 'rgba(74, 222, 128, 0.45)');
          wmHalo.addColorStop(1, isPomDraw ? 'rgba(251, 113, 133, 0)' : 'rgba(74, 222, 128, 0)');
          ctx.fillStyle = wmHalo;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, wH * 0.9, 0, Math.PI * 2);
          ctx.fill();
          if (wmImg && wmImg.complete && wmImg.naturalWidth > 0) {
            ctx.drawImage(wmImg, pt.sx - wW * 0.5, pt.sy - wH * 0.5, wW, wH);
          }
        } else if (pk.kind === 'FUEL') {
          var fuelImg = getImg('pickup_fuel');
          var fsz = Math.max(34, 1.02 * ppm);
          if (fuelImg) ctx.drawImage(fuelImg, pt.sx - fsz * 0.5, pt.sy - fsz * 0.5, fsz, fsz);
        } else if (pk.kind === 'TURBO') {
          var teaImg = getImg('pickup_armudu');
          var tsz = Math.max(36, 1.12 * ppm);
          if (teaImg) ctx.drawImage(teaImg, pt.sx - tsz * 0.5, pt.sy - tsz * 0.5, tsz, tsz);
        } else if (pk.kind === 'BLACK_GOLD') {
          var dRad = Math.max(13, 0.42 * ppm);
          var pulse = 1 + Math.sin(simTime * 6.5) * 0.08;
          // Golden radial aura halo
          var halo = ctx.createRadialGradient(pt.sx, pt.sy, dRad * 0.2, pt.sx, pt.sy, dRad * 1.9 * pulse);
          halo.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
          halo.addColorStop(0.55, 'rgba(245, 158, 11, 0.28)');
          halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, dRad * 1.9 * pulse, 0, Math.PI * 2);
          ctx.fill();

          // Glossy obsidian teardrop body with gold trim
          ctx.translate(pt.sx, pt.sy);
          var dropGrad = ctx.createLinearGradient(-dRad * 0.6, -dRad, dRad * 0.7, dRad);
          dropGrad.addColorStop(0, '#334155');
          dropGrad.addColorStop(0.35, '#0F172A');
          dropGrad.addColorStop(1, '#020617');
          ctx.beginPath();
          ctx.moveTo(0, -dRad * 1.25);
          ctx.bezierCurveTo(dRad * 0.95, -dRad * 0.15, dRad * 1.05, dRad * 0.95, 0, dRad * 1.05);
          ctx.bezierCurveTo(-dRad * 1.05, dRad * 0.95, -dRad * 0.95, -dRad * 0.15, 0, -dRad * 1.25);
          ctx.closePath();
          ctx.fillStyle = dropGrad;
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#F59E0B';
          ctx.stroke();

          // Golden specular highlight crescent
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(-dRad * 0.26, dRad * 0.12, dRad * 0.18, dRad * 0.36, -0.32, 0, Math.PI * 2);
          ctx.fill();
          // Tiny gold glint dot
          ctx.fillStyle = '#FFFBEB';
          ctx.beginPath();
          ctx.arc(-dRad * 0.14, -dRad * 0.42, dRad * 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawVehicle(alpha, camX, camY, ppm) {
      var cx = lerp(prevCar.x, car.x, alpha);
      var cy = lerp(prevCar.y, car.y, alpha);
      var ang = lerp(prevCar.angle, car.angle, alpha);

      var rwRot = lerp(prevRearWheel.rotation, rearWheel.rotation, alpha);
      var fwRot = lerp(prevFrontWheel.rotation, frontWheel.rotation, alpha);
      var rStrutLen = lerp(prevRearWheel.strutLen, rearWheel.strutLen, alpha);
      var fStrutLen = lerp(prevFrontWheel.strutLen, frontWheel.strutLen, alpha);

      var cPt = worldToScreen(cx, cy, camX, camY, ppm);

      // Exact chassis geometry anchored to the sprite's actual wheel-arch cutouts
      var wheelbasePx = (P.frontMountX - P.rearMountX) * ppm;
      var uSpan = Math.max(0.25, spriteLayout.uFront - spriteLayout.uRear);
      var spriteW = wheelbasePx / uSpan;
      var spriteH = spriteW / spriteLayout.aspect;

      var rearLocalX = P.rearMountX * ppm;
      var frontLocalX = P.frontMountX * ppm;
      var wheelRestLocalY = (P.mountY + P.strutRest) * ppm;
      var spriteLeft = rearLocalX - spriteLayout.uRear * spriteW;
      var spriteTop = wheelRestLocalY - spriteLayout.vWheel * spriteH;

      // Clamp visual suspension travel so wheels NEVER detach awkwardly on jumps or clip fenders on landings
      var maxDroop = 0.28 * P.wheelRadius;
      var maxComp = 0.22 * P.wheelRadius;
      var rDelta = Math.max(-maxComp, Math.min(maxDroop, rStrutLen - P.strutRest));
      var fDelta = Math.max(-maxComp, Math.min(maxDroop, fStrutLen - P.strutRest));

      var rearWheelLocalY = wheelRestLocalY + rDelta * ppm;
      var frontWheelLocalY = wheelRestLocalY + fDelta * ppm;

      // Match Garage preview proportions (~92% of arch opening)
      var wDrawSize = spriteLayout.wheelWidthFrac
        ? spriteW * spriteLayout.wheelWidthFrac * 1.04
        : P.wheelRadius * spriteLayout.canvasWheelScale * ppm;

      ctx.save();
      ctx.translate(cPt.sx, cPt.sy);
      ctx.rotate(-ang);

      // 1. Subtle suspension struts tucked behind arches
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(2.5, 0.065 * ppm);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rearLocalX, wheelRestLocalY - 12);
      ctx.lineTo(rearLocalX, rearWheelLocalY);
      ctx.moveTo(frontLocalX, wheelRestLocalY - 12);
      ctx.lineTo(frontLocalX, frontWheelLocalY);
      ctx.stroke();

      // 2. Headlight beam
      var beamAlpha = activeConfig.mapId === 'map_night_f1' ? 0.36 : activeConfig.mapId === 'map_dagustu' ? 0.22 : 0.11;
      var hlX = spriteLeft + spriteW * 0.96;
      var hlY = spriteTop + spriteH * 0.58;
      var beamGrad = ctx.createLinearGradient(hlX, hlY, hlX + spriteW * 0.95, hlY);
      beamGrad.addColorStop(0, 'rgba(255, 240, 185, ' + beamAlpha + ')');
      beamGrad.addColorStop(1, 'rgba(255, 240, 185, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(hlX, hlY - 6);
      ctx.lineTo(hlX + spriteW * 0.95, hlY - 34);
      ctx.lineTo(hlX + spriteW * 0.95, hlY + 34);
      ctx.lineTo(hlX, hlY + 8);
      ctx.closePath();
      ctx.fill();

      // 3. Living Dynamic Multi-Layer Procedural Exhaust Jet (smooth ramp-in/fade-out, zero static sprite)
      if (nitroFlameLevel > 0.01 && !isGameOver) {
        var speedFactor = Math.min(1.35, 0.72 + Math.abs(car.vx) * 0.028 + gaugeRpm * 0.28);
        var flick1 = 0.88 + Math.sin(simTime * 68) * 0.14 + Math.cos(simTime * 113) * 0.08;
        var flick2 = 0.92 + Math.sin(simTime * 91 + 1.4) * 0.12;
        var wobbleY = Math.sin(simTime * 79) * 2.4 * nitroFlameLevel;
        var jetLen = spriteW * (0.56 * speedFactor * nitroFlameLevel * flick1);
        var jetH = Math.max(8, spriteH * 0.19 * nitroFlameLevel * flick2);
        var pipeX = spriteLeft + spriteW * 0.03;
        var pipeY = spriteTop + spriteH * 0.74;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, nitroFlameLevel * 1.15);

        // Layer 1: Golden-orange outer plasma tongue
        var outerGrad = ctx.createLinearGradient(pipeX, pipeY, pipeX - jetLen * 1.15, pipeY);
        outerGrad.addColorStop(0, 'rgba(255, 180, 40, 0.95)');
        outerGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.72)');
        outerGrad.addColorStop(0.82, 'rgba(234, 88, 12, 0.26)');
        outerGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.moveTo(pipeX, pipeY - jetH * 0.55);
        ctx.quadraticCurveTo(pipeX - jetLen * 0.52, pipeY - jetH * 0.82 + wobbleY * 0.5, pipeX - jetLen * 1.15, pipeY + wobbleY);
        ctx.quadraticCurveTo(pipeX - jetLen * 0.52, pipeY + jetH * 0.82 + wobbleY * 0.5, pipeX, pipeY + jetH * 0.55);
        ctx.closePath();
        ctx.fill();

        // Layer 2: Glowing cyan / amber mid-jet
        var midLen = jetLen * 0.76 * flick2;
        var midH = jetH * 0.62;
        var midGrad = ctx.createLinearGradient(pipeX, pipeY, pipeX - midLen, pipeY);
        midGrad.addColorStop(0, 'rgba(125, 211, 252, 0.95)');
        midGrad.addColorStop(0.38, 'rgba(253, 224, 71, 0.88)');
        midGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = midGrad;
        ctx.beginPath();
        ctx.moveTo(pipeX, pipeY - midH * 0.5);
        ctx.quadraticCurveTo(pipeX - midLen * 0.55, pipeY - midH * 0.68 - wobbleY * 0.35, pipeX - midLen, pipeY - wobbleY * 0.45);
        ctx.quadraticCurveTo(pipeX - midLen * 0.55, pipeY + midH * 0.68 - wobbleY * 0.35, pipeX, pipeY + midH * 0.5);
        ctx.closePath();
        ctx.fill();

        // Layer 3: Bright white-hot inner core
        var coreLen = jetLen * 0.42;
        var coreH = jetH * 0.32;
        var coreGrad = ctx.createLinearGradient(pipeX, pipeY, pipeX - coreLen, pipeY);
        coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        coreGrad.addColorStop(0.65, 'rgba(224, 242, 254, 0.85)');
        coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.moveTo(pipeX, pipeY - coreH * 0.5);
        ctx.quadraticCurveTo(pipeX - coreLen * 0.5, pipeY - coreH * 0.55, pipeX - coreLen, pipeY);
        ctx.quadraticCurveTo(pipeX - coreLen * 0.5, pipeY + coreH * 0.55, pipeX, pipeY + coreH * 0.5);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

      var isMotoRider = activeConfig.riderType === 'moto';

      // 4. Car Driver seated INSIDE cabin (behind chassis sprite, visible through open side window) + Illustrated Steering Wheel PNG
      if (spriteLayout.showDriver && !isMotoRider) {
        var drvImg = getImg('driver');
        var swImg = getImg('steering_wheel');
        if (drvImg) {
          var isOpenBuggy = activeConfig.vehicleId === 'car_buggy';
          var isBakuBus = activeConfig.vehicleId === 'car_bakubus';
          var isTruck = activeConfig.vehicleId === 'car_truck_village';
          var isSportCompact =
            activeConfig.vehicleId === 'car_supra' ||
            activeConfig.vehicleId === 'car_m4' ||
            activeConfig.vehicleId === 'car_e220' ||
            activeConfig.vehicleId === 'car_astra' ||
            activeConfig.vehicleId === 'car_elantra' ||
            activeConfig.vehicleId === 'car_cruze';
          var cabinDropPx =
            activeConfig.vehicleId === 'car_supra' ||
            activeConfig.vehicleId === 'car_m4' ||
            activeConfig.vehicleId === 'car_e220'
              ? spriteH * 0.022
              : 0;
          var rawBobPx = driverBob.y * ppm;
          var clampedBobPx = isOpenBuggy
            ? Math.max(-2.6, Math.min(2.6, rawBobPx))
            : Math.max(-0.5, Math.min(2.5, rawBobPx));
          var drvSz = spriteW * spriteLayout.drvSizeFrac;
          var drvAspect = drvImg.naturalWidth / Math.max(1, drvImg.naturalHeight);
          var drvDrawW = drvSz;
          var drvDrawH = drvSz / drvAspect;
          var drvCx = spriteLeft + spriteLayout.drvU * spriteW;
          var drvCy = spriteTop + spriteLayout.drvV * spriteH + cabinDropPx + clampedBobPx;

          // Draw driver (driver_bus for BakuBus, driver for all other cars)
          ctx.save();
          ctx.translate(drvCx, drvCy);
          ctx.rotate(isOpenBuggy ? driverBob.lean : driverBob.lean * 0.55);
          ctx.drawImage(drvImg, -drvDrawW * 0.5, -drvDrawH * 0.5, drvDrawW, drvDrawH);
          ctx.restore();

          // Draw illustrated steering_wheel.png sprite angled naturally where driver's hands meet the wheel
          if (swImg) {
            var swScale = isBakuBus
              ? 0.52
              : isTruck
                ? 0.5
                : isSportCompact
                  ? 0.36
                  : 0.42;
            var swW = drvSz * swScale;
            var swH = swW * (swImg.naturalHeight / Math.max(1, swImg.naturalWidth));
            var swX = drvCx + drvDrawW * (isBakuBus ? 0.32 : 0.3);
            var swY = drvCy + drvDrawH * (isBakuBus ? 0.14 : 0.16) - clampedBobPx * 0.55;
            var swAngle = isBakuBus || isTruck ? -0.18 : 0.06;

            ctx.save();
            ctx.translate(swX, swY);
            ctx.rotate(swAngle);
            ctx.drawImage(swImg, -swW * 0.5, -swH * 0.5, swW, swH);
            ctx.restore();
          }
        }
      }

      // 5. Vehicle Chassis Sprite
      var chImg = getImg('chassis');
      if (chImg) ctx.drawImage(chImg, spriteLeft, spriteTop, spriteW, spriteH);

      // 5b. Illustrated BakuBus Passengers (dayi, xanim, genc) clipped to the 3 side windows + subtle glass sheen
      if (activeConfig.vehicleId === 'car_bakubus') {
        var suspBounce = Math.max(-2.2, Math.min(2.2, -(rStrutLen - P.strutRest) * ppm * 0.28 + driverBob.y * ppm * 0.45));
        var busPassengers = [
          {
            key: 'passenger_dayi',
            winU0: 0.123, winU1: 0.352, winV0: 0.268, winV1: 0.528,
            u: 0.24, v: 0.435, scaleH: 0.295, phase: 0.0,
          },
          {
            key: 'passenger_xanim',
            winU0: 0.523, winU1: 0.660, winV0: 0.295, winV1: 0.578,
            u: 0.592, v: 0.468, scaleH: 0.29, phase: 1.7,
          },
          {
            key: 'passenger_genc',
            winU0: 0.675, winU1: 0.810, winV0: 0.29, winV1: 0.568,
            u: 0.742, v: 0.458, scaleH: 0.29, phase: 3.1,
          },
        ];

        for (var bpI = 0; bpI < busPassengers.length; bpI++) {
          var bp = busPassengers[bpI];
          var pImg = getImg(bp.key);
          var rx0 = spriteLeft + bp.winU0 * spriteW;
          var ry0 = spriteTop + bp.winV0 * spriteH;
          var rw = (bp.winU1 - bp.winU0) * spriteW;
          var rh = (bp.winV1 - bp.winV0) * spriteH;

          if (pImg) {
            var pBob = Math.max(-2.4, Math.min(2.4, suspBounce + Math.sin(simTime * 5.0 + bp.phase) * 0.8));
            var pH = spriteH * bp.scaleH;
            var pW = pH * (pImg.naturalWidth / Math.max(1, pImg.naturalHeight));
            var pCx = spriteLeft + bp.u * spriteW;
            var pCy = spriteTop + bp.v * spriteH + pBob;

            ctx.save();
            ctx.beginPath();
            ctx.rect(rx0, ry0, rw, rh);
            ctx.clip();
            ctx.globalAlpha = 0.92;
            ctx.drawImage(pImg, pCx - pW * 0.5, pCy - pH * 0.5, pW, pH);
            ctx.restore();
          }

          // Subtle semi-transparent glass tint & diagonal reflection highlight over each passenger window
          ctx.save();
          ctx.beginPath();
          ctx.rect(rx0, ry0, rw, rh);
          ctx.clip();
          var gTint = ctx.createLinearGradient(rx0, ry0, rx0 + rw, ry0 + rh);
          gTint.addColorStop(0, 'rgba(186, 230, 253, 0.16)');
          gTint.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
          gTint.addColorStop(1, 'rgba(15, 23, 42, 0.14)');
          ctx.fillStyle = gTint;
          ctx.fillRect(rx0, ry0, rw, rh);
          ctx.restore();
        }

        // Subtle glass highlight over front driver cockpit window too
        var fx0 = spriteLeft + 0.842 * spriteW;
        var fy0 = spriteTop + 0.305 * spriteH;
        var fw = 0.08 * spriteW;
        var fh = 0.355 * spriteH;
        ctx.save();
        var fTint = ctx.createLinearGradient(fx0, fy0, fx0 + fw, fy0 + fh);
        fTint.addColorStop(0, 'rgba(186, 230, 253, 0.16)');
        fTint.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
        fTint.addColorStop(1, 'rgba(15, 23, 42, 0.12)');
        ctx.fillStyle = fTint;
        ctx.fillRect(fx0, fy0, fw, fh);
        ctx.restore();
      }

      // Red brake-light glow when braking
      if (controls.brake === 1 && !isGameOver) {
        var tlX = spriteLeft + spriteW * 0.04;
        var tlY = spriteTop + spriteH * 0.56;
        var tlGrad = ctx.createRadialGradient(tlX, tlY, 2, tlX, tlY, 20);
        tlGrad.addColorStop(0, 'rgba(255, 56, 56, 0.92)');
        tlGrad.addColorStop(1, 'rgba(255, 56, 56, 0)');
        ctx.fillStyle = tlGrad;
        ctx.beginPath(); ctx.arc(tlX, tlY, 20, 0, Math.PI * 2); ctx.fill();
      }

      // 6. Rotating Wheel Sprites centered dead-on inside the rear & front wheel arches
      var wImg = getImg('wheel');
      var wheelSpecs = [
        { lx: rearLocalX, ly: rearWheelLocalY, rot: rwRot },
        { lx: frontLocalX, ly: frontWheelLocalY, rot: fwRot },
      ];
      for (var w = 0; w < 2; w++) {
        ctx.save();
        ctx.translate(wheelSpecs[w].lx, wheelSpecs[w].ly);
        ctx.rotate(wheelSpecs[w].rot);
        if (wImg) ctx.drawImage(wImg, -wDrawSize * 0.5, -wDrawSize * 0.5, wDrawSize, wDrawSize);
        ctx.restore();
      }

      // 7. Full-Body Seated Motorcycle Rider IN FRONT OF moped body (foreground z-order!)
      if (spriteLayout.showDriver && isMotoRider) {
        var motoImg = getImg('driver');
        if (motoImg) {
          var motoAspect = motoImg.naturalWidth / Math.max(1, motoImg.naturalHeight);
          var motoW = spriteW * spriteLayout.drvSizeFrac;
          var motoH = motoW / motoAspect;
          var motoBob = Math.max(-2.5, Math.min(2.5, driverBob.y * ppm));
          var motoCx = spriteLeft + spriteLayout.drvU * spriteW;
          var motoCy = spriteTop + spriteLayout.drvV * spriteH + motoBob;
          ctx.save();
          ctx.translate(motoCx, motoCy);
          ctx.rotate(driverBob.lean * 0.6);
          ctx.drawImage(motoImg, -motoW * 0.5, -motoH * 0.5, motoW, motoH);
          ctx.restore();
        }
      }

      // 7b. Real Attached PNG Cargo Racks (rack_moped / rack_07 / rack_truck) & Regional Cargoes (Qarpız / Nar / VIP Novruz Xonçası)
      if (activeConfig.missionId === 'mission_watermelon') {
        var vehId = activeConfig.vehicleId;
        var activeCargoDraw = activeConfig.cargoType || 'watermelon';
        var isXoncaDraw = activeCargoDraw === 'novruz_xonca';
        var isPomDrawVeh = activeCargoDraw === 'pomegranate';
        var rackKey =
          vehId === 'car_moped'
            ? 'rack_moped'
            : vehId === 'car_truck_village'
              ? 'rack_truck'
              : 'rack_07';
        var rackImg = getImg(rackKey);
        var cargoSpriteKey = isXoncaDraw
          ? 'novruz_xonca'
          : isPomDrawVeh
            ? 'pomegranate_whole'
            : 'watermelon_whole';
        var melonImg = getImg(cargoSpriteKey);

        // Exact pixel-flush rack anchoring per cargo vehicle (strictly inside chassis transform!)
        var rackW, rackH, rackX, rackY, colsPerRow, melonW, rowStepY, baseY;
        if (vehId === 'car_moped') {
          rackW = spriteW * 0.31;
          rackH = rackImg
            ? rackW * (rackImg.naturalHeight / Math.max(1, rackImg.naturalWidth))
            : rackW / 1.53;
          rackX = spriteLeft + spriteW * 0.025;
          rackY = spriteTop + spriteH * 0.45 - rackH;
          colsPerRow = 2;
          melonW = rackW * 0.46;
          rowStepY = melonW * 0.72;
          baseY = rackY + rackH * 0.46;
        } else if (vehId === 'car_truck_village') {
          rackW = spriteW * 0.46;
          rackH = rackImg
            ? rackW * (rackImg.naturalHeight / Math.max(1, rackImg.naturalWidth))
            : rackW / 4.04;
          rackX = spriteLeft + spriteW * 0.03;
          rackY = spriteTop + spriteH * 0.44 - rackH;
          colsPerRow = 7;
          melonW = rackW * 0.165;
          rowStepY = melonW * 0.74;
          baseY = rackY + rackH * 0.38;
        } else {
          rackW = spriteW * 0.44;
          rackH = rackImg
            ? rackW * (rackImg.naturalHeight / Math.max(1, rackImg.naturalWidth))
            : rackW / 3.24;
          rackX = spriteLeft + spriteW * 0.235;
          rackY = spriteTop + spriteH * 0.288 - rackH;
          colsPerRow = 4;
          melonW = rackW * 0.245;
          rowStepY = melonW * 0.72;
          baseY = rackY + rackH * 0.34;
        }

        // Layer 1: Regional cargo inside the rack (behind front slats/rim)
        if (melonImg && melonImg.complete && melonImg.naturalWidth > 0) {
          if (isXoncaDraw) {
            if (melons[0] && melons[0].intact) {
              var xMel = melons[0];
              var xAsp = melonImg.naturalWidth / Math.max(1, melonImg.naturalHeight);
              var xW = rackW * (vehId === 'car_moped' ? 0.92 : 0.72);
              var xH = xW / Math.max(0.5, xAsp);
              var warnVibX = xoncaShakeTimer > 0 ? Math.sin(simTime * 54) * 3.5 : 0;
              var warnVibRot = xoncaShakeTimer > 0 ? Math.sin(simTime * 46) * 0.12 : 0;
              var xCx = rackX + rackW * 0.5 + xMel.tilt * 5 + warnVibX;
              var xCy = rackY + rackH * 0.16;
              ctx.save();
              ctx.translate(xCx, xCy);
              // Subtle pulsing golden VIP aura (turns amber-red briefly on warning!)
              var auraR = Math.max(xW, xH) * 0.78;
              var auraPulse = 0.42 + 0.18 * Math.sin(simTime * 5.2);
              var xAura = ctx.createRadialGradient(0, 0, auraR * 0.15, 0, 0, auraR);
              if (xoncaWarned) {
                xAura.addColorStop(0, 'rgba(251, 146, 60, ' + (auraPulse + 0.18).toFixed(2) + ')');
                xAura.addColorStop(1, 'rgba(251, 146, 60, 0)');
              } else {
                xAura.addColorStop(0, 'rgba(253, 224, 71, ' + auraPulse.toFixed(2) + ')');
                xAura.addColorStop(1, 'rgba(253, 224, 71, 0)');
              }
              ctx.fillStyle = xAura;
              ctx.beginPath();
              ctx.arc(0, 0, auraR, 0, Math.PI * 2);
              ctx.fill();
              ctx.rotate(xMel.tilt * 0.6 + warnVibRot);
              ctx.drawImage(melonImg, -xW * 0.5, -xH * 0.62, xW, xH);
              ctx.restore();
            }
          } else {
            var melonAspect = melonImg.naturalWidth / Math.max(1, melonImg.naturalHeight);
            var melonH = melonW / Math.max(0.5, melonAspect);
            for (var mi = 0; mi < melons.length; mi++) {
              var mel = melons[mi];
              if (!mel.intact) continue;
              var row = Math.floor(mi / colsPerRow);
              var col = mi % colsPerRow;
              var rowItems =
                vehId === 'car_truck_village' && row === 2 ? 6 : colsPerRow;
              var uSpan = 0.78;
              var uStart = 0.5 - uSpan * 0.5;
              var uPos =
                rowItems <= 1
                  ? 0.5
                  : uStart + (col / (rowItems - 1)) * uSpan;
              var sway = mel.tilt * (3.6 + row * 3.2);
              var jiggleY = Math.abs(mel.tilt) * (isPomDrawVeh ? 2.2 : 1.4);
              var mx = rackX + rackW * uPos + sway;
              var my = baseY - row * rowStepY + jiggleY;
              var sc = mel.popScale || 1;
              ctx.save();
              ctx.translate(mx, my);
              ctx.rotate(mel.tilt * 0.9);
              ctx.drawImage(
                melonImg,
                (-melonW * sc) * 0.5,
                (-melonH * sc) * 0.5,
                melonW * sc,
                melonH * sc
              );
              ctx.restore();
            }
          }
        }

        // Layer 2: Preloaded transparent PNG cargo rack in front so slats/rim cradle the cargo
        if (rackImg && rackImg.complete && rackImg.naturalWidth > 0) {
          ctx.drawImage(rackImg, rackX, rackY, rackW, rackH);
        }
      }

      // 8. Brief golden invulnerability aura after Qara Qızıl Revive
      if (reviveInvulnTimer > 0 && !isGameOver) {
        var shieldPulse = 0.45 + 0.35 * Math.sin(simTime * 18);
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, ' + shieldPulse.toFixed(2) + ')';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(
          spriteLeft + spriteW * 0.5,
          spriteTop + spriteH * 0.52,
          spriteW * 0.58,
          spriteH * 0.66,
          0, 0, Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    function drawWeatherParticlesAndStreaks(camX, camY, ppm) {
      // World particles (mud splashes, snow sprays, milestone confetti)
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        var pt = worldToScreen(p.x, p.y, camX, camY, ppm);
        var a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        if (p.confetti) {
          ctx.translate(pt.sx, pt.sy);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, p.size * (0.6 + 0.4 * a), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Falling snow (Shahdag) / Soft rain streaks (Lenkeran)
      if (weatherDrops.length > 0) {
        var stride = lowFpsMode ? 2 : 1;
        ctx.save();
        if (activeConfig.weather === 'snow') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          for (var sn = 0; sn < weatherDrops.length; sn += stride) {
            var d = weatherDrops[sn];
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeConfig.weather === 'rain') {
          ctx.strokeStyle = 'rgba(200, 232, 255, 0.42)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (var rn = 0; rn < weatherDrops.length; rn += stride) {
            var rd = weatherDrops[rn];
            ctx.moveTo(rd.x, rd.y);
            ctx.lineTo(rd.x - 4, rd.y + rd.r);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Clean horizontal speed streaks during Armudu Tea Nitro
      if (nitroActive && !isGameOver) {
        var nCount = lowFpsMode ? 6 : 12;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.45)';
        ctx.lineWidth = 2;
        for (var ns = 0; ns < nCount; ns++) {
          var nx = width - (((simTime * 1150 + ns * 181) % (width + 240)) - 120);
          var ny = ((ns * 67 + 40) % (height - 90)) + 45;
          ctx.beginPath();
          ctx.moveTo(nx, ny);
          ctx.lineTo(nx - 68, ny);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Xəzri wind streaks
      if (windPhase === 'GUST' || windPhase === 'WARNING') {
        var streakCount = lowFpsMode ? 6 : 14;
        ctx.save();
        ctx.strokeStyle = windPhase === 'GUST' ? 'rgba(215, 240, 255, 0.42)' : 'rgba(215, 240, 255, 0.18)';
        ctx.lineWidth = windPhase === 'GUST' ? 2.2 : 1.3;
        for (var s = 0; s < streakCount; s++) {
          var sx = width - (((simTime * 780 + s * 197) % (width + 260)) - 130);
          var sy = ((s * 83 + 47) % (height * 0.78)) + 24;
          var len = windPhase === 'GUST' ? 75 + (s % 3) * 28 : 42;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - len, sy + 6); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Larger, Vehicle-Specific Realistic Instrument Cluster (6 authentic zero-trademark styles)
    function drawCompactAnalogGauges() {
      if (isGameOver) return;
      var style = activeConfig.gaugeStyle || 'classic_retro';
      var r = style === 'moto_retro' ? 37 : 40;
      var cy = height - 48;
      var rpmCx = width * 0.5 - 48;
      var nitroCx = width * 0.5 + 48;
      var speedKmh = Math.round(Math.abs(car.vx) * 3.6);

      var themes = {
        classic_retro: {
          bezel: '#CBD5E1', face: 'rgba(18, 22, 26, 0.88)', tick: '#86EFAC',
          accent: '#4ADE80', needle: '#FB923C', label: '#D1FAE5', redline: '#EF4444'
        },
        sport_carbon: {
          bezel: '#475569', face: 'rgba(12, 14, 20, 0.92)', tick: '#CBD5E1',
          accent: '#F43F5E', needle: '#FF2E4D', label: '#F8FAFC', redline: '#FF1E42'
        },
        luxury_silver: {
          bezel: '#E2E8F0', face: 'rgba(15, 23, 38, 0.88)', tick: '#BAE6FD',
          accent: '#7DD3FC', needle: '#F8FAFC', label: '#E0F2FE', redline: '#F87171'
        },
        hybrid_eco: {
          bezel: '#38BDF8', face: 'rgba(10, 22, 42, 0.90)', tick: '#67E8F9',
          accent: '#22D3EE', needle: '#38BDF8', label: '#CFFAFE', redline: '#F97316'
        },
        moto_retro: {
          bezel: '#FDBA74', face: 'rgba(24, 18, 16, 0.88)', tick: '#FFFFFF',
          accent: '#FB923C', needle: '#F97316', label: '#FFEDD5', redline: '#EF4444'
        },
        commercial_diesel: {
          bezel: '#94A3B8', face: 'rgba(16, 22, 32, 0.88)', tick: '#E2E8F0',
          accent: '#FACC15', needle: '#F59E0B', label: '#F1F5F9', redline: '#EF4444'
        },
      };
      var th = themes[style] || themes.classic_retro;
      var startA = Math.PI * 0.75;
      var endA = Math.PI * 2.25;

      function drawDial(cx, value01, label, isRpmDial) {
        var clamped = Math.max(0, Math.min(1, value01));
        var needleA = startA + (endA - startA) * clamped;

        ctx.save();
        // Outer bezel & dial face
        ctx.fillStyle = th.face;
        ctx.strokeStyle = th.bezel;
        ctx.lineWidth = style === 'classic_retro' || style === 'luxury_silver' ? 2.8 : 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Subtle inner bezel highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
        ctx.stroke();

        // Base arc track
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 8, startA, endA);
        ctx.stroke();

        // Style-specific colored arc segments
        if (isRpmDial && style === 'hybrid_eco') {
          // CHG / ECO / PWR segments
          ctx.strokeStyle = '#38BDF8';
          ctx.beginPath(); ctx.arc(cx, cy, r - 8, startA, startA + (endA - startA) * 0.25); ctx.stroke();
          ctx.strokeStyle = '#4ADE80';
          ctx.beginPath(); ctx.arc(cx, cy, r - 8, startA + (endA - startA) * 0.27, startA + (endA - startA) * 0.72); ctx.stroke();
          ctx.strokeStyle = '#F97316';
          ctx.beginPath(); ctx.arc(cx, cy, r - 8, startA + (endA - startA) * 0.74, endA); ctx.stroke();
        } else {
          // Active progress arc
          ctx.strokeStyle = isRpmDial ? (clamped > 0.78 ? th.redline : th.accent) : (nitroActive ? '#FB923C' : '#F59E0B');
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(cx, cy, r - 8, startA, needleA);
          ctx.stroke();

          // High-speed zone on KM/SAAT dial (110-140 km/h) + subtle 60 km/h radar tick
          if (isRpmDial) {
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, cy, r - 8, startA + (endA - startA) * 0.78, endA);
            ctx.stroke();

            var radarA = startA + (endA - startA) * (60 / 140);
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(radarA) * (r - 15), cy + Math.sin(radarA) * (r - 15));
            ctx.lineTo(cx + Math.cos(radarA) * (r - 4), cy + Math.sin(radarA) * (r - 4));
            ctx.stroke();
          }
        }

        // Crisp high-DPI graduation ticks (0..140 km/h in 20 km/h steps)
        ctx.strokeStyle = th.tick;
        for (var t = 0; t <= 7; t++) {
          var ta = startA + (endA - startA) * (t / 7);
          var inner = t % 2 === 0 ? r - 15 : r - 12;
          ctx.lineWidth = t % 2 === 0 ? 1.6 : 1.0;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ta) * inner, cy + Math.sin(ta) * inner);
          ctx.lineTo(cx + Math.cos(ta) * (r - 5), cy + Math.sin(ta) * (r - 5));
          ctx.stroke();
        }

        // Digital km/h (with crisp G1-G5 gear badge) or nitro charge readout inset
        if (isRpmDial) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
          ctx.beginPath();
          ctx.roundRect(cx - 21, cy + 8, 26, 13, 3);
          ctx.fill();
          ctx.fillStyle = style === 'hybrid_eco' ? '#67E8F9' : '#FFFFFF';
          ctx.font = '900 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(speedKmh), cx - 8, cy + 17.5);

          // Crisp G1-G5 Gear Badge
          var curGear = AudioEngine.getGear ? AudioEngine.getGear() : 1;
          ctx.fillStyle = 'rgba(245, 158, 11, 0.88)';
          ctx.beginPath();
          ctx.roundRect(cx + 7, cy + 8, 15, 13, 3);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.font = '900 8px sans-serif';
          ctx.fillText('G' + curGear, cx + 14.5, cy + 17.2);
        } else {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
          ctx.beginPath();
          ctx.roundRect(cx - 17, cy + 9, 34, 13, 3);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(Math.round(clamped * 100) + '%', cx, cy + 18.5);
        }

        // Label above center
        ctx.fillStyle = th.label;
        ctx.font = '900 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, cx, cy - 11);

        // Needle
        ctx.strokeStyle = isRpmDial ? th.needle : '#FBBF24';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(needleA) * (r - 11), cy + Math.sin(needleA) * (r - 11));
        ctx.stroke();

        // Center cap
        ctx.fillStyle = th.bezel;
        ctx.beginPath();
        ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      var speedDialFrac = Math.max(0, Math.min(1, speedKmh / 140));
      drawDial(rpmCx, speedDialFrac, 'KM/SAAT', true);
      var nitroFrac = Math.max(0, Math.min(1, nitroCharge / 100));
      drawDial(nitroCx, nitroFrac, 'ÇAY NİTRO', false);
    }

    function drawPopupsAndFlash(camX, camY, ppm) {
      for (var i = 0; i < popups.length; i++) {
        var pop = popups[i];
        var a = Math.min(1, (pop.life / pop.maxLife) * 1.6);
        var drawX, drawY;

        if (pop.isBanner) {
          drawX = width * 0.5;
          var bannerBaseY = activeConfig.missionId === 'mission_wedding' ? 156 : 114;
          drawY = bannerBaseY + pop.slot * 28;
        } else {
          var pt = worldToScreen(pop.x, pop.y, camX, camY, ppm);
          drawX = Math.max(112, Math.min(width - 112, pt.sx));
          drawY = Math.max(106, Math.min(height - 76, pt.sy - pop.slot * 28));
        }

        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = '900 ' + Math.round(15 * pop.scale) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(8, 12, 22, 0.88)';
        ctx.strokeText(pop.text, drawX, drawY);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, drawX, drawY);
        ctx.restore();
      }

      if (radarFlashAlpha > 0.01) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, ' + radarFlashAlpha.toFixed(3) + ')';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }

    function drawMissionWorld(camX, camY, ppm) {
      if (activeConfig.missionId === 'mission_watermelon') {
        // 1. Illustrated roadside Bazaar stall (prop_melon_stand) anchored flush at every 500m checkpoint
        var stallImg = getImg('prop_melon_stand');
        var minCp = Math.max(500, Math.floor((camX - 30) / 500) * 500);
        var maxCp = Math.ceil((camX + 45) / 500) * 500;
        for (var cpDist = minCp; cpDist <= maxCp; cpDist += 500) {
          if (cpDist < 500) continue;
          var stallX = cpDist + 2;
          var stallGroundY = terrainHeight(stallX);
          var gPt = worldToScreen(stallX, stallGroundY, camX, camY, ppm);
          if (gPt.sx < -220 || gPt.sx > width + 220) continue;
          var stallH = Math.max(96, 3.35 * ppm);
          var stallAspect = stallImg
            ? stallImg.naturalWidth / Math.max(1, stallImg.naturalHeight)
            : 1.35;
          var stallW = stallH * stallAspect;
          ctx.save();
          if (stallImg) {
            ctx.drawImage(
              stallImg,
              gPt.sx - stallW * 0.5,
              gPt.sy - stallH + 6,
              stallW,
              stallH
            );
          }
          // Crisp floating market price badge above the illustrated stall
          var multStr = getBazaarMultiplier(cpDist).toFixed(1) + '×';
          var badgeText = '🍉 KƏND BAZARI · ' + cpDist + 'm (' + multStr + ')';
          ctx.font = '900 11.5px sans-serif';
          var bw = Math.max(150, ctx.measureText(badgeText).width + 20);
          var bh = 24;
          var bx = gPt.sx - bw * 0.5;
          var by = gPt.sy - stallH - 22;
          ctx.fillStyle = 'rgba(13, 21, 38, 0.9)';
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.6;
          roundRectPath(bx, by, bw, bh, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, gPt.sx, by + bh * 0.5 + 0.5);
          ctx.restore();
        }

        // 2. Smashed regional cargo sitting briefly on the road
        var wCargoType = activeConfig.cargoType || 'watermelon';
        var brokenKey =
          wCargoType === 'pomegranate'
            ? 'pomegranate_broken'
            : wCargoType === 'novruz_xonca'
              ? 'novruz_xonca'
              : 'watermelon_broken';
        var wholeKey =
          wCargoType === 'pomegranate'
            ? 'pomegranate_whole'
            : wCargoType === 'novruz_xonca'
              ? 'novruz_xonca'
              : 'watermelon_whole';
        var brokenImg = getImg(brokenKey);
        if (brokenImg && brokenImg.complete && brokenImg.naturalWidth > 0) {
          var bAsp = brokenImg.naturalWidth / Math.max(1, brokenImg.naturalHeight);
          for (var smi = 0; smi < smashedMelons.length; smi++) {
            var sm = smashedMelons[smi];
            var spPt = worldToScreen(sm.x, sm.y, camX, camY, ppm);
            if (spPt.sx < -60 || spPt.sx > width + 60) continue;
            var smH = Math.max(22, (wCargoType === 'novruz_xonca' ? 0.85 : 0.62) * ppm);
            var smW = smH * bAsp;
            ctx.save();
            ctx.globalAlpha = Math.min(1, sm.life / 0.9);
            ctx.translate(spPt.sx, spPt.sy + 2);
            ctx.rotate(-sm.angle);
            ctx.drawImage(brokenImg, -smW * 0.5, -smH * 0.78, smW, smH);
            ctx.restore();
          }
        }

        // 3. Tumbling falling regional cargo
        var fallImg = getImg(wholeKey);
        if (fallImg && fallImg.complete && fallImg.naturalWidth > 0) {
          var fAsp = fallImg.naturalWidth / Math.max(1, fallImg.naturalHeight);
          for (var fi = 0; fi < fallingMelons.length; fi++) {
            var fm = fallingMelons[fi];
            var fp = worldToScreen(fm.x, fm.y, camX, camY, ppm);
            if (fp.sx < -50 || fp.sx > width + 50) continue;
            var fH = Math.max(22, (wCargoType === 'novruz_xonca' ? 0.88 : 0.66) * ppm);
            var fW = fH * fAsp;
            ctx.save();
            ctx.translate(fp.sx, fp.sy);
            ctx.rotate(fm.rot);
            ctx.drawImage(fallImg, -fW * 0.5, -fH * 0.5, fW, fH);
            ctx.restore();
          }
        }
      } else if (activeConfig.missionId === 'mission_wedding') {
        // Render all 3 illustrated convoy PNG sprites (rear -> middle -> front) cleanly anchored onto terrain
        var anyConvoyVisible = false;
        for (var ci = convoyCars.length - 1; ci >= 0; ci--) {
          var cv = convoyCars[ci];
          var cImg = getImg(cv.key);
          var cPt = worldToScreen(cv.x, cv.y, camX, camY, ppm);
          if (cPt.sx < -220 || cPt.sx > width + 220) continue;
          anyConvoyVisible = true;
          if (!cImg || !cImg.complete || cImg.naturalWidth <= 0) continue;
          var drawW = Math.max(96, cv.widthM * ppm);
          var cAspect = cImg.naturalWidth / Math.max(1, cImg.naturalHeight);
          var drawH = drawW / Math.max(0.5, cAspect);
          var bouncePx = Math.sin(simTime * 8.8 + cv.bouncePhase) * 2.2;
          ctx.save();
          ctx.translate(cPt.sx, cPt.sy + 4 + bouncePx);
          ctx.rotate(-cv.angle);
          // Subtle ground contact shadow
          ctx.fillStyle = 'rgba(8, 12, 22, 0.34)';
          ctx.beginPath();
          ctx.ellipse(0, -2, drawW * 0.42, Math.max(4, drawH * 0.08), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(cImg, -drawW * 0.5, -drawH, drawW, drawH);
          ctx.restore();
        }

        // Crisp right/left edge directional indicator pill whenever the 3-car convoy is outside the camera viewport
        var convoyCenterX = convoyLeadX - 12.5;
        var deltaM = convoyCenterX - car.x;
        if (!anyConvoyVisible && deltaM > 16 && !isGameOver) {
          var aheadM = Math.max(1, Math.round(deltaM));
          var aheadText = '🎊 Karvan → ' + aheadM + 'm';
          ctx.save();
          ctx.font = '900 12px sans-serif';
          var pillW = Math.max(126, ctx.measureText(aheadText).width + 24);
          var badgeX = width - 16;
          var badgeY = height * 0.42;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.6;
          roundRectPath(badgeX - pillW, badgeY - 17, pillW, 34, 17);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(aheadText, badgeX - pillW * 0.5, badgeY);
          ctx.restore();
        } else if (!anyConvoyVisible && deltaM < -16 && !isGameOver) {
          var behindM = Math.max(1, Math.abs(Math.round(deltaM)));
          var behindText = '← Karvan ' + behindM + 'm';
          ctx.save();
          ctx.font = '900 12px sans-serif';
          var lPillW = Math.max(124, ctx.measureText(behindText).width + 24);
          var lBadgeX = 16;
          var lBadgeY = height * 0.42;
          ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
          ctx.strokeStyle = '#F87171';
          ctx.lineWidth = 1.6;
          roundRectPath(lBadgeX, lBadgeY - 17, lPillW, 34, 17);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FEE2E2';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(behindText, lBadgeX + lPillW * 0.5, lBadgeY);
          ctx.restore();
        }

        // Floating musical notes (♪ ♫) trailing from Zurna-Nağara pickup
        for (var wn = 0; wn < weddingNotes.length; wn++) {
          var nt = weddingNotes[wn];
          var np = worldToScreen(nt.x, nt.y, camX, camY, ppm);
          if (np.sx < -40 || np.sx > width + 40) continue;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, nt.life / nt.maxLife));
          ctx.font = '900 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
          ctx.shadowBlur = 4;
          ctx.fillStyle = nt.color;
          ctx.fillText(nt.symbol, np.sx, np.sy);
          ctx.restore();
        }

        // Playful "Bip-Bip! 🎺" floating bubbles
        for (var hb = 0; hb < weddingHornBubbles.length; hb++) {
          var bub = weddingHornBubbles[hb];
          var bp = worldToScreen(bub.x, bub.y, camX, camY, ppm);
          if (bp.sx < -40 || bp.sx > width + 40) continue;
          var ba = Math.min(1, (bub.life / bub.maxLife) * 1.6);
          ctx.save();
          ctx.globalAlpha = ba;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
          ctx.strokeStyle = '#E11D48';
          ctx.lineWidth = 1.6;
          roundRectPath(bp.sx - 44, bp.sy - 13, 88, 24, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0F172A';
          ctx.font = '900 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Bip-Bip! 🎺', bp.sx, bp.sy - 1);
          ctx.restore();
        }
      }
    }

    // Personal Best Ghost Car ("REKORD KÖLGƏSİ") rendered as a glowing cyan/gold 0.35-alpha silhouette
    function drawGhostCar(camX, camY, ppm) {
      if (activeConfig.missionId || activeConfig.ghostEnabled === false) return;
      var samples = activeConfig.ghostSamples;
      if (!samples || samples.length < 2) return;
      var lastIdx = samples.length - 1;
      if (simTime > samples[lastIdx][0] + 1.5) return;

      while (ghostPlayCursor < lastIdx - 1 && samples[ghostPlayCursor + 1][0] < simTime) {
        ghostPlayCursor++;
      }
      var s0 = samples[ghostPlayCursor];
      var s1 = samples[Math.min(lastIdx, ghostPlayCursor + 1)];
      var span = Math.max(0.001, s1[0] - s0[0]);
      var frac = Math.max(0, Math.min(1, (simTime - s0[0]) / span));
      var gx = s0[1] + (s1[1] - s0[1]) * frac;
      var gy = s0[2] + (s1[2] - s0[2]) * frac;
      var gAng = s0[3] + (s1[3] - s0[3]) * frac;

      var gPt = worldToScreen(gx, gy, camX, camY, ppm);
      if (gPt.sx < -220 || gPt.sx > width + 220) return;

      var rearOffX = P.rearMountX * ppm;
      var frontOffX = P.frontMountX * ppm;
      var axleSpanPx = frontOffX - rearOffX;
      var spriteW = axleSpanPx / Math.max(0.35, spriteLayout.uFront - spriteLayout.uRear);
      var spriteH = spriteW / Math.max(0.8, spriteLayout.aspect);
      var spriteLeft = rearOffX - spriteLayout.uRear * spriteW;
      var archCenterY = (P.mountY + P.strutRest) * ppm;
      var spriteTop = archCenterY - spriteLayout.vAxle * spriteH;

      var bodyImg = getImg('chassis');
      ctx.save();
      ctx.translate(gPt.sx, gPt.sy);
      ctx.rotate(-gAng);
      ctx.globalAlpha = 0.35;
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 14;
      if (bodyImg && bodyImg.complete && bodyImg.naturalWidth > 0) {
        ctx.drawImage(bodyImg, spriteLeft, spriteTop, spriteW, spriteH);
        // Subtle cyan/gold ghost sheen overlay
        ctx.globalCompositeOperation = 'source-atop';
        var gGrad = ctx.createLinearGradient(spriteLeft, spriteTop, spriteLeft + spriteW, spriteTop + spriteH);
        gGrad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
        gGrad.addColorStop(1, 'rgba(253, 224, 71, 0.45)');
        ctx.fillStyle = gGrad;
        ctx.fillRect(spriteLeft, spriteTop, spriteW, spriteH);
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.6)';
        roundRectPath(spriteLeft, spriteTop, spriteW, spriteH * 0.72, 10);
        ctx.fill();
      }
      ctx.restore();

      // Tiny floating "REKORD" label above the ghost car
      ctx.save();
      ctx.globalAlpha = 0.86;
      var labelY = gPt.sy + spriteTop - 16;
      ctx.font = '900 9.5px sans-serif';
      var lw = 54;
      ctx.fillStyle = 'rgba(8, 20, 38, 0.78)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.2;
      roundRectPath(gPt.sx - lw * 0.5, labelY - 9, lw, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7DD3FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('REKORD', gPt.sx, labelY + 0.5);
      ctx.restore();
    }

    function render(alpha) {
      var camX = lerp(prevCam.x, cam.x, alpha);
      var camY = lerp(prevCam.y, cam.y, alpha);
      var zoom = lerp(prevCam.zoom, cam.zoom, alpha);

      if (cam.shake > 0) {
        camX += (Math.random() - 0.5) * cam.shake * 0.45;
        camY += (Math.random() - 0.5) * cam.shake * 0.45;
      }

      var ppm = BASE_PPM * zoom * Math.min(1.22, Math.max(0.84, height / 390));

      drawPaintedBackgroundAndAmbience(camX);
      drawPropsRadarsAndFlags(camX, camY, ppm);
      drawTerrainAndBridges(camX, camY, ppm);
      drawPickups(camX, camY, ppm);
      try {
        drawMissionWorld(camX, camY, ppm);
      } catch (e) {}
      try {
        drawGhostCar(camX, camY, ppm);
      } catch (e) {}
      drawVehicle(alpha, camX, camY, ppm);
      drawWeatherParticlesAndStreaks(camX, camY, ppm);
      drawCompactAnalogGauges();
      drawPopupsAndFlash(camX, camY, ppm);
    }

    // =========================================================================
    // 8. UNIVERSAL ADAPTIVE FPS LOOP
    // =========================================================================
    var lastFrameTime = performance.now();
    var accumulator = 0;

    function frameLoop(now) {
      var rawDt = (now - lastFrameTime) / 1000;
      lastFrameTime = now;

      if (rawDt > 0.0005 && rawDt < 0.5) {
        fpsHistory.push(1 / rawDt);
        if (fpsHistory.length > 30) fpsHistory.shift();
        var sum = 0;
        for (var i = 0; i < fpsHistory.length; i++) sum += fpsHistory[i];
        var avgFps = sum / fpsHistory.length;
        displayFps = Math.round(avgFps);
        lowFpsMode = avgFps < 45;
      }

      if (!isPaused) {
        var clampedDt = Math.min(rawDt, 0.05);
        accumulator += clampedDt;
        var steps = 0;
        while (accumulator >= FIXED_DT && steps < 4) {
          snapshotPrevState();
          stepPhysics(FIXED_DT);
          accumulator -= FIXED_DT;
          steps++;
        }
        if (steps === 4) accumulator = 0;
      }

      var alpha = Math.max(0, Math.min(1, accumulator / FIXED_DT));
      render(alpha);
      requestAnimationFrame(frameLoop);
    }

    // =========================================================================
    // 9. REACT NATIVE BRIDGE
    // =========================================================================
    window.__YOXUS_BRIDGE__ = {
      setControls: function (throttle, brake) {
        AudioEngine.unlock();
        controls.throttle = throttle ? 1 : 0;
        controls.brake = brake ? 1 : 0;
      },
      setNitro: function (active) {
        AudioEngine.unlock();
        controls.nitro = active ? 1 : 0;
      },
      setManualNitro: function (enabled) {
        activeConfig.manualNitro = !!enabled;
        if (!enabled) controls.nitro = 0;
      },
      setCrashPhotoEnabled: function (enabled) {
        activeConfig.crashPhotoEnabled = !!enabled;
      },
      setGhostEnabled: function (enabled) {
        activeConfig.ghostEnabled = !!enabled;
      },
      restart: function (newBestDistance) {
        AudioEngine.unlock();
        if (typeof newBestDistance === 'number') activeConfig.bestDistance = newBestDistance;
        resetRun();
      },
      revive: function () {
        AudioEngine.unlock();
        isGameOver = false;
        gameOverReason = null;
        isPaused = false;
        reviveInvulnTimer = 1.5;
        fuel = Math.max(fuel, 60);
        fuelEmptyTimer = 0;
        controls.throttle = 0;
        controls.brake = 0;
        controls.nitro = 0;
        var gy = terrainHeight(car.x);
        car.y = gy + P.wheelRadius + P.strutRest + P.mountY + 0.28;
        car.vx = 0;
        car.vy = 0;
        car.angle = 0;
        car.omega = 0;
        rearWheel.x = car.x + P.rearMountX;
        rearWheel.y = gy + P.wheelRadius;
        rearWheel.strutLen = P.strutRest;
        rearWheel.prevStrutLen = P.strutRest;
        rearWheel.omega = 0;
        frontWheel.x = car.x + P.frontMountX;
        frontWheel.y = gy + P.wheelRadius;
        frontWheel.strutLen = P.strutRest;
        frontWheel.prevStrutLen = P.strutRest;
        frontWheel.omega = 0;
        airTime = 0;
        airAngleAccum = 0;
        airTierAwarded = 0;
        wheelieTime = 0;
        snapshotPrevState();
        AudioEngine.playFuel();
        addPopup(car.x, car.y + 2.0, 'DAVAM ET! +60% BENZİN', '#FDE047', 1.16, true);
      },
      setPaused: function (paused) {
        isPaused = !!paused;
        if (isPaused) { controls.throttle = 0; controls.brake = 0; controls.nitro = 0; }
      },
      setAudioSettings: function (soundEnabled, musicWindEnabled) {
        activeConfig.soundEnabled = !!soundEnabled;
        activeConfig.musicWindEnabled = !!musicWindEnabled;
        AudioEngine.setSettings(soundEnabled, musicWindEnabled);
      },
      setMissionFullReward: function (available) {
        activeConfig.missionFullRewardAvailable = !!available;
      },
      sellAtBazaar: function () {
        if (!bazaarPending || isGameOver) return;
        var bp = bazaarPending;
        bazaarPending = null;
        isPaused = false;
        runCoins += bp.payoutCoins;
        stuntMilestoneCoins += bp.payoutCoins;
        runBlackGold += bp.payoutBlackGold;
        AudioEngine.playMilestone();
        burstConfetti(car.x, car.y + 1.8);
        addPopup(
          car.x,
          car.y + 2.4,
          bp.payoutBlackGold > 0
            ? '💰 SATILDI! +' + bp.payoutCoins + ' · +' + bp.payoutBlackGold + ' QARA QIZIL'
            : '💰 SATILDI! +' + bp.payoutCoins + ' Qəpik',
          '#4ADE80',
          1.2,
          true
        );
        triggerGameOver('MISSION_COMPLETE', {
          missionId: 'mission_watermelon',
          missionSuccess: true,
          missionTitle: '🍉 BAZARDA SATILDI!',
          missionSubtitle:
            bp.melonsIntact +
            '/' +
            bp.melonsMax +
            ' qarpız ' +
            bp.checkpointDist +
            'm bazarda (' +
            bp.multiplier.toFixed(1) +
            '×) satıldı!' +
            (bp.fullRewardActive ? '' : ' (35% gündəlik rejim)'),
          missionBonusCoins: bp.payoutCoins,
          missionBonusBlackGold: bp.payoutBlackGold,
          deliveredMelons: bp.melonsIntact,
        });
      },
      continueFromBazaar: function () {
        if (!bazaarPending || isGameOver) return;
        var bp = bazaarPending;
        bazaarPending = null;
        nextBazaarDist = bp.nextCheckpointDist;
        fuel = Math.min(100, fuel + 35);
        fuelEmptyTimer = 0;
        isPaused = false;
        AudioEngine.playFuel();
        addPopup(
          car.x,
          car.y + 2.2,
          '🔥 +35% BENZİN · NÖVBƏTİ BAZAR: ' + nextBazaarDist + 'm',
          '#FDE047',
          1.14,
          true
        );
      },
      playSfx: function (key) {
        AudioEngine.unlock();
        AudioEngine.playSfx(key);
      },
      triggerCameraShutter: function () {
        AudioEngine.unlock();
        radarFlashAlpha = 0.85;
        AudioEngine.playRadar();
        addPopup(car.x, car.y + 2.2, '📸 FOTO ÇƏKİLDİ!', '#E0F2FE', 1.04, true);
      },
      unlockAudio: function () {
        AudioEngine.unlock();
      },
    };

    // Cross-platform Web iframe incoming message bridge
    window.addEventListener('message', function (ev) {
      var msg = ev.data;
      if (typeof msg === 'string') {
        try { msg = JSON.parse(msg); } catch (e) { return; }
      }
      if (!msg || typeof msg !== 'object' || !msg.type) return;
      var B = window.__YOXUS_BRIDGE__;
      if (!B) return;
      if (msg.type === 'SET_CONTROLS') B.setControls(msg.throttle, msg.brake);
      else if (msg.type === 'SET_NITRO') B.setNitro(msg.active);
      else if (msg.type === 'SET_MANUAL_NITRO') B.setManualNitro(msg.enabled);
      else if (msg.type === 'SET_CRASH_PHOTO') B.setCrashPhotoEnabled(msg.enabled);
      else if (msg.type === 'SET_GHOST_ENABLED') B.setGhostEnabled(msg.enabled);
      else if (msg.type === 'SET_MISSION_FULL_REWARD') B.setMissionFullReward(msg.available);
      else if (msg.type === 'BAZAAR_SELL') B.sellAtBazaar();
      else if (msg.type === 'BAZAAR_CONTINUE') B.continueFromBazaar();
      else if (msg.type === 'RESTART') B.restart(msg.bestDistance);
      else if (msg.type === 'REVIVE') B.revive();
      else if (msg.type === 'SET_PAUSED') B.setPaused(msg.paused);
      else if (msg.type === 'SET_AUDIO_SETTINGS') B.setAudioSettings(msg.soundEnabled, msg.musicWindEnabled);
      else if (msg.type === 'PLAY_SFX') B.playSfx(msg.key);
      else if (msg.type === 'TRIGGER_CAMERA_SHUTTER') B.triggerCameraShutter();
      else if (msg.type === 'UNLOCK_AUDIO') B.unlockAudio();
    });

    // PC Keyboard Controls (works directly when iframe is focused)
    var keysDown = Object.create(null);
    function syncKeyboardControls() {
      var th = (keysDown.ArrowRight || keysDown.KeyD) ? 1 : 0;
      var br = (keysDown.ArrowLeft || keysDown.KeyA) ? 1 : 0;
      var ni = (keysDown.Space || keysDown.ShiftLeft || keysDown.ShiftRight) ? 1 : 0;
      controls.throttle = th;
      controls.brake = br;
      controls.nitro = ni;
    }

    window.addEventListener('keydown', function (e) {
      AudioEngine.unlock();
      var code = e.code;
      if (
        code === 'ArrowRight' || code === 'KeyD' ||
        code === 'ArrowLeft' || code === 'KeyA' ||
        code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight'
      ) {
        e.preventDefault();
        if (!keysDown[code]) {
          keysDown[code] = true;
          syncKeyboardControls();
        }
      } else if (code === 'KeyR' && !e.repeat) {
        e.preventDefault();
        postToRN({ type: 'KEY_ACTION', payload: { action: 'RESTART' } });
      } else if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
        e.preventDefault();
        postToRN({ type: 'KEY_ACTION', payload: { action: 'PAUSE_TOGGLE' } });
      }
    });

    window.addEventListener('keyup', function (e) {
      var code = e.code;
      if (keysDown[code]) {
        keysDown[code] = false;
        syncKeyboardControls();
      }
    });

    window.addEventListener('blur', function () {
      keysDown = Object.create(null);
      controls.throttle = 0;
      controls.brake = 0;
      controls.nitro = 0;
    });

    document.addEventListener('pointerdown', function () { AudioEngine.unlock(); }, { passive: true });
    document.addEventListener('touchstart', function () { AudioEngine.unlock(); }, { passive: true });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    resetRun();
    postToRN({ type: 'READY' });
    requestAnimationFrame(frameLoop);
  })();
  </script>
</body>
</html>`;
}
