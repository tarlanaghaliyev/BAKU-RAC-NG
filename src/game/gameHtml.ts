/**
 * Self-contained, 100% offline HTML5 Canvas + custom 120 Hz 2D rigid-body & dual
 * spring-damper wheel suspension engine for "Yoxuş" (Phase 2: Baku "Dağüstü Park" MVP).
 *
 * ZERO external CDN links, fonts, images, or network calls.
 * Features:
 * - Sweet-spot RWD "07" wheelie & controllable 360° air-flip physics (~60 km/h stock)
 * - Hard suspension compression bump-stop so tires never clip through 07 fenders
 * - Fuel tank drain, procedural red fuel canisters, tiered golden coin arcs (5/25/100)
 * - Stunt detection & floating popups: SALTO! +1000, TƏKƏR! +250, HAVA! +100
 * - Baku "Dağüstü Park" sunset/twilight sky & multi-layer parallax (Caspian Sea,
 *   Alov Qüllələri / Flame Towers, Baku TV Tower, highland pines & streetlights)
 */

export const GAME_HTML = `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover"
  />
  <title>Yoxuş — Dağüstü Park</title>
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

      // =========================================================================
      // 3. MATH HELPERS & PROCEDURAL BAKU "DAĞÜSTÜ PARK" HILL TERRAIN (y = f(x))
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

      /**
       * Continuous procedural heightfield in meters (y points UP).
       * - x < -7m: smooth backstop berm
       * - 0..115m: rhythmic warmup hills for feeling RWD nose-lift & suspension
       * - 115m..800m+: progressive steep climbs & launch crests for wheelies and 360° flips
       */
      function terrainHeight(x) {
        var backstop = 0;
        if (x < -7.0) {
          var bx = -7.0 - x;
          backstop = Math.min(22.0, 0.16 * bx * bx);
        }

        var startBlend = smoothstep(7.0, 25.0, x);
        if (startBlend <= 0.0001) {
          return backstop;
        }

        var prog = Math.max(0, (x - 130.0) / 760.0);
        var diff = Math.min(1.0, prog) + Math.max(0, prog - 1.0) * 0.30;

        // Layer 1: Long macro hills & valleys (wavelength ~90m - 150m)
        var amp1 = 1.30 + diff * 5.10;
        var wave1 = Math.sin(x * 0.062 - 0.35) * 0.65 + Math.cos(x * 0.038 + 0.85) * 0.35;

        // Layer 2: Primary hill-climb rollers & launch ramps (wavelength ~26m)
        var amp2 = 0.90 + diff * 3.10;
        var packet2 = 0.64 + 0.36 * Math.sin(x * 0.028 - 0.4);
        var wave2 = Math.sin(x * 0.238 - 0.8) * packet2;

        // Layer 3: Mid-frequency crests & takeoff lips (wavelength ~14.5m, intensifies toward 800m+)
        var ridgeBlend = smoothstep(85.0, 240.0, x);
        var amp3 = ridgeBlend * (0.24 + diff * 0.96);
        var wave3 = Math.cos(x * 0.435 + 1.15) * (0.55 + 0.45 * Math.sin(x * 0.079 + 0.3));

        // Layer 4: Subtle park cobblestone texture patches (wavelength ~6.2m)
        var roughGate = Math.max(0, Math.sin(x * 0.051 + 1.9));
        var amp4 = smoothstep(50.0, 180.0, x) * roughGate * (0.05 + diff * 0.18);
        var wave4 = Math.sin(x * 1.01 + 0.4);

        // Overall Baku Dağüstü Park highland ascent
        var macroClimb = smoothstep(25.0, 125.0, x) * Math.max(0, x - 25.0) * (0.016 + 0.014 * Math.min(1.3, diff));

        var rawY = amp1 * wave1 + amp2 * wave2 + amp3 * wave3 + amp4 * wave4 + macroClimb;
        return backstop + startBlend * rawY;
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
      // 4. PHASE 2 "SWEET SPOT" VEHICLE PARAMETERS (07 RWD + FLIP + HARD BUMP STOP)
      // =========================================================================
      var FIXED_DT = 1 / 120;        // True 120 Hz native fixed step (2 steps/frame on 60 Hz)
      var SUBSTEPS = 2;              // 240 Hz internal solver precision
      var GRAVITY = 13.4;            // Sweet-spot gravity: weighty landings + clean air-flip arcs

      var CHASSIS_MASS = 1180;       // kg
      var CHASSIS_INERTIA = 1380;    // kg * m^2 — responsive RWD nose lift & mid-air rotation
      var WHEEL_RADIUS = 0.38;       // m

      // Clean "07" wheel-arch geometry with STRICT fender bump-stop:
      // mountY = +0.06 => at STRUT_MIN (0.19), wheel center ly = -0.13, tire top = +0.25
      // (strictly below +0.29 hood/trunk line and inside dark wheel-well arch!)
      var STRUT_MIN = 0.19;          // Hard compression stop — tires NEVER clip fenders
      var STRUT_REST = 0.27;         // Classic planted 07 static stance
      var STRUT_MAX = 0.35;          // Tight droop limit — zero spider-leg wheel hang

      var SPRING_K = 86000;          // N/m per strut
      var DAMPER_BUMP = 7600;        // N*s/m
      var DAMPER_REBOUND = 12800;    // N*s/m — absorbs heavy valley landings without pogoing

      // Stock Level-1 "07" speed curve (~60 km/h) + authentic RWD wheelie reaction torque
      var MAX_FORWARD_SPEED = 16.8;  // m/s (~60.5 km/h stock top speed)
      var MAX_REVERSE_SPEED = 8.5;   // m/s (~31 km/h)
      var ENGINE_PEAK_FORCE = 22600; // N punchy low-end hill torque (reaches 800m+ with skill)
      var BRAKE_PEAK_FORCE = 17200;  // N firm 4-wheel brake
      var REVERSE_PEAK_FORCE = 11000;// N reverse torque

      // RWD pitch-up torque tuning: lifts nose on climbs/crests, flips if QAZ held blindly!
      var DRIVE_PITCH_ARM = 0.68;    // m longitudinal thrust reaction arm
      var RWD_AXLE_REACTION = 6100;  // N*m direct rear-axle drivetrain reaction torque
      var BRAKE_PITCH_ARM = 0.28;    // m nose-dive torque on braking

      // Mid-air 360° flip control (smooth, controllable 360° flips without accidental double-flips)
      var AIR_PITCH_TORQUE = 14200;  // N*m mid-air pitch torque (QAZ = backflip, ƏYLƏC = frontflip)
      var MAX_OMEGA = 6.3;           // rad/s (~360 deg/s smooth cap)

      // Fuel system tuning (guaranteed reachable canisters spaced every ~90-108m on stock speed)
      var FUEL_IDLE_DRAIN = 1.10;    // % per second coasting/idling
      var FUEL_THROTTLE_DRAIN = 2.05;// additional % per second under full QAZ (~3.15%/s total)

      var debugOptions = {
        showHitboxes: false
      };

      var BODY_COLLIDERS = [
        { lx: -1.72, ly: -0.10 },
        { lx: -1.70, ly: 0.28 },
        { lx: 0.0,   ly: -0.21 },
        { lx: 1.72,  ly: -0.10 },
        { lx: 1.70,  ly: 0.22 }
      ];

      var ROOF_SENSORS = [
        { lx: -0.78, ly: 0.74 },
        { lx: -0.16, ly: 0.79 },
        { lx: 0.48,  ly: 0.74 }
      ];

      // =========================================================================
      // 5. POOLED PARTICLES, FLOATING POPUPS & PROCEDURAL PICKUPS
      // =========================================================================
      var MAX_DUST = 32;
      var dustPool = [];
      for (var d = 0; d < MAX_DUST; d++) {
        dustPool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, r: 0.1 });
      }
      var dustCursor = 0;

      function spawnDust(x, y, vx, vy, radius) {
        var p = dustPool[dustCursor];
        dustCursor = (dustCursor + 1) % MAX_DUST;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = 0;
        p.maxLife = 0.28 + Math.random() * 0.24;
        p.r = radius;
      }

      // Floating world/HUD popups (+25, +BENZİN, SALTO! +1000, TƏKƏR! +250, HAVA! +100)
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

      // Procedural fuel canisters & golden coin arcs
      var fuelCanisters = [];
      var coins = [];
      var nextFuelX = 82;
      var fuelSpawnIndex = 0;
      var nextCoinGroupX = 24;
      var coinGroupIndex = 0;

      function ensureWorldPickups(aheadX) {
        // 1. Spawn red fuel canisters every ~88 - 104m (guaranteed reachable on stock 60 km/h speed)
        while (nextFuelX <= aheadX) {
          var fx = nextFuelX;
          var fy = terrainHeight(fx) + 0.50;
          fuelCanisters.push({
            x: fx,
            y: fy,
            collected: false,
            phase: fuelSpawnIndex * 1.3
          });
          fuelSpawnIndex++;
          nextFuelX += 88 + hash01(fuelSpawnIndex * 19.7) * 16;
        }

        // 2. Spawn golden coin arcs (5, 25, 100 tiers) following hill crests & jump arcs
        while (nextCoinGroupX <= aheadX) {
          var gx = nextCoinGroupX;
          coinGroupIndex++;

          // Avoid overlapping fuel canisters
          var nearFuel = false;
          for (var f = 0; f < fuelCanisters.length; f++) {
            if (Math.abs(fuelCanisters[f].x - gx) < 7.0) {
              nearFuel = true;
              break;
            }
          }

          if (!nearFuel) {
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
                ? Math.sin(normT * Math.PI) * clamp(crestLift * 2.15, 0.48, 1.85)
                : 0.08 * Math.sin(normT * Math.PI);
              var cy = terrainHeight(cx) + 0.56 + arcLift;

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
        while (fuelCanisters.length > 0 && fuelCanisters[0].x < minKeepX) {
          fuelCanisters.shift();
        }
        while (coins.length > 0 && coins[0].x < minKeepX) {
          coins.shift();
        }
      }

      // =========================================================================
      // 6. SIMULATION STATE, DRIVER HEAD G-BOB & RESET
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
        gameOver: false,
        gameOverReason: null,
        maxDistance: 0,
        frozenDistance: 0,
        frozenMaxDistance: 0,
        airborneFrames: 0,
        outOfFuelStopTimer: 0,
        outOfFuelTotalTimer: 0,
        // Driver head damped spring-mass for lively G-force bobbing
        headBobX: 0,
        headBobY: 0,
        headBobVx: 0,
        headBobVy: 0,
        wheels: [
          {
            // Rear wheel (RWD dominant axle: 86% drive share)
            mountX: -1.14,
            mountY: 0.06,
            driveShare: 0.86,
            brakeShare: 0.42,
            strutLen: STRUT_REST,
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
            // Front wheel (stabilizing/braking axle)
            mountX: 1.20,
            mountY: 0.06,
            driveShare: 0.14,
            brakeShare: 0.58,
            strutLen: STRUT_REST,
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
        lookY: 0.72,
        zoom: 1.0
      };

      var worldClockSec = 0;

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
        var ground0 = terrainHeight(0);
        vehicle.x = 0;
        vehicle.y = ground0 + WHEEL_RADIUS + STRUT_REST - 0.06;
        vehicle.vx = 0;
        vehicle.vy = 0;
        vehicle.prevVx = 0;
        vehicle.prevVy = 0;
        vehicle.angle = 0;
        vehicle.omega = 0;
        vehicle.fuel = 100;
        vehicle.runCoins = 0;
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

        for (var i = 0; i < 2; i++) {
          var w = vehicle.wheels[i];
          w.strutLen = STRUT_REST;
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
        coins.length = 0;
        nextFuelX = 82;
        fuelSpawnIndex = 0;
        nextCoinGroupX = 24;
        coinGroupIndex = 0;
        ensureWorldPickups(140);

        camera.lookX = 2.0;
        camera.lookY = 0.75;
        camera.x = vehicle.x + camera.lookX;
        camera.y = vehicle.y + camera.lookY;
        camera.zoom = 1.0;

        if (emitImmediateHud) {
          sendHudSnapshot();
        }
      }

      // =========================================================================
      // 7. DETERMINISTIC RIGID-BODY + RWD/FLIP PHYSICS & GAMEPLAY TRIGGERS
      // =========================================================================
      function triggerGameOver(reason) {
        if (vehicle.gameOver) return;
        vehicle.gameOver = true;
        vehicle.gameOverReason = reason;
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
        var hasFuel = vehicle.fuel > 0.001;
        var activeThrottle = (vehicle.gameOver || !hasFuel) ? 0 : controls.throttle;
        var activeBrake = vehicle.gameOver ? 0 : controls.brake;

        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);

        var strutX = sinA;
        var strutY = -cosA;

        var totalFx = 0;
        var totalFy = -CHASSIS_MASS * GRAVITY;
        var totalTorque = 0;

        // Aerodynamic drag
        var speedSq = vehicle.vx * vehicle.vx + vehicle.vy * vehicle.vy;
        if (speedSq > 0.001) {
          var speedMag = Math.sqrt(speedSq);
          var dragCoef = 0.48;
          totalFx -= dragCoef * speedMag * vehicle.vx;
          totalFy -= dragCoef * speedMag * vehicle.vy;
        }

        var groundedCount = 0;

        for (var i = 0; i < 2; i++) {
          var w = vehicle.wheels[i];

          var mountRelX = w.mountX * cosA - w.mountY * sinA;
          var mountRelY = w.mountX * sinA + w.mountY * cosA;
          var mx = vehicle.x + mountRelX;
          var my = vehicle.y + mountRelY;

          var vMountX = vehicle.vx - vehicle.omega * mountRelY;
          var vMountY = vehicle.vy + vehicle.omega * mountRelX;

          // Controlled wheel rebound droop toward tight STRUT_MAX
          var freeLen = Math.min(STRUT_MAX, w.strutLen + 1.85 * h);
          var candWx = mx + strutX * freeLen;
          var candWy = my + strutY * freeLen;

          solveWheelFloor(candWx, WHEEL_RADIUS, wheelFloorScratch);

          if (candWy > wheelFloorScratch.floorY) {
            w.grounded = false;
            w.strutLen = freeLen;
            w.wx = candWx;
            w.wy = candWy;
            w.loadRatio = 0;

            if (activeThrottle > 0 && w.driveShare > 0.5) {
              w.spin = clamp(w.spin + 58.0 * h, -30, 72);
            } else if (activeBrake > 0) {
              w.spin *= Math.exp(-10.0 * h);
              if (Math.abs(w.spin) < 3.0) {
                w.spin = clamp(w.spin - 24.0 * h, -28, 72);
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
              newLen = clamp(freeLen - shorten, STRUT_MIN, STRUT_MAX);
              w.wx = mx + strutX * newLen;
              w.wy = my + strutY * newLen;

              solveWheelFloor(w.wx, WHEEL_RADIUS, wheelFloorScratch);
              nx = wheelFloorScratch.nx;
              ny = wheelFloorScratch.ny;
              tx = wheelFloorScratch.tx;
              ty = wheelFloorScratch.ty;
              align = Math.max(0.24, -(strutX * nx + strutY * ny));

              if (w.wy < wheelFloorScratch.floorY && newLen > STRUT_MIN) {
                var extraShorten = ((wheelFloorScratch.floorY - w.wy) * ny) / align;
                newLen = clamp(newLen - extraShorten, STRUT_MIN, STRUT_MAX);
                w.wx = mx + strutX * newLen;
                w.wy = my + strutY * newLen;
              }
            } else {
              newLen = clamp(w.strutLen, STRUT_MIN, STRUT_MAX);
              w.wx = mx + strutX * newLen;
              w.wy = my + strutY * newLen;
              solveWheelFloor(w.wx, WHEEL_RADIUS, wheelFloorScratch);
            }

            // HARD SUSPENSION COMPRESSION BUMP-STOP AT STRUT_MIN:
            // Strictly prevents tires from ever clipping into 07 fenders or ground on heavy valley hits
            newLen = clamp(newLen, STRUT_MIN, STRUT_MAX);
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
                var effInvMass = (1 / CHASSIS_MASS) + (rCrossN * rCrossN) / CHASSIS_INERTIA;
                var jBump = -(1.04 * vInward) / effInvMass;
                vehicle.vx += (jBump * nx) / CHASSIS_MASS;
                vehicle.vy += (jBump * ny) / CHASSIS_MASS;
                vehicle.omega += (rCrossN * jBump) / CHASSIS_INERTIA;
                vMountX = vehicle.vx - vehicle.omega * mountRelY;
                vMountY = vehicle.vy + vehicle.omega * mountRelX;
              }
            }

            w.strutLen = newLen;
            w.nx = nx;
            w.ny = ny;
            w.contactX = wheelFloorScratch.contactX;
            w.contactY = wheelFloorScratch.contactY;

            var compression = STRUT_MAX - newLen;
            var bumpStopBoost = 0;
            if (newLen < STRUT_MIN + 0.045) {
              var deep = (STRUT_MIN + 0.045 - newLen) / 0.045;
              bumpStopBoost = 42000 * deep * deep;
            }

            var vNormal = vMountX * nx + vMountY * ny;
            var damperC = vNormal < 0 ? DAMPER_BUMP : DAMPER_REBOUND;
            var fNormal = Math.max(0, SPRING_K * compression + bumpStopBoost - damperC * vNormal);
            fNormal = Math.min(fNormal, 88000);
            w.loadRatio = clamp(fNormal / 22000, 0, 1.5);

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

            var fTangent = 0;
            var gripLimit = 2200 + fNormal * 1.52;

            if (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') {
              fTangent = -clamp(vTangent * 1800, -gripLimit, gripLimit);
            } else if (activeThrottle > 0 && activeBrake === 0) {
              var normSpd = vTangent / MAX_FORWARD_SPEED;
              var speedHeadroom = normSpd < 0.58
                ? 1.0
                : clamp((1.0 - normSpd) / 0.42, -0.22, 1.0);
              var rawDrive = ENGINE_PEAK_FORCE * w.driveShare * activeThrottle * speedHeadroom;
              fTangent = clamp(rawDrive, -gripLimit, gripLimit);

              // Direct RWD axle reaction torque on rear wheel -> lifts front nose into wheelies!
              if (w.driveShare > 0.5 && fTangent > 0) {
                var rwdScale = clamp(1.12 - Math.max(0, normSpd) * 0.45, 0.45, 1.12);
                totalTorque += RWD_AXLE_REACTION * activeThrottle * rwdScale;
              }
            } else if (activeBrake > 0 && activeThrottle === 0) {
              if (vTangent > 0.55 || !hasFuel) {
                var brakeScale = clamp(Math.abs(vTangent) / 2.2, 0.25, 1.0);
                var signV = vTangent >= 0 ? 1 : -1;
                var rawBrake = -signV * BRAKE_PEAK_FORCE * w.brakeShare * activeBrake * brakeScale;
                fTangent = clamp(rawBrake, -gripLimit, gripLimit);
              } else {
                var revHeadroom = clamp(1.0 + vTangent / MAX_REVERSE_SPEED, -0.15, 1.0);
                var rawRev = -REVERSE_PEAK_FORCE * w.driveShare * activeBrake * revHeadroom;
                fTangent = clamp(rawRev, -gripLimit * 0.85, gripLimit * 0.85);
              }
            } else if (activeThrottle > 0 && activeBrake > 0) {
              fTangent = clamp(-vTangent * 3200 * w.brakeShare, -gripLimit, gripLimit);
            } else {
              fTangent = -clamp(vTangent * 44, -460, 460);
            }

            totalFx += fTangent * tx;
            totalFy += fTangent * ty;

            var pitchArm = fTangent >= 0 ? DRIVE_PITCH_ARM : BRAKE_PITCH_ARM;
            totalTorque += fTangent * pitchArm;

            var slipBonus = (activeThrottle > 0 && w.driveShare > 0.5 && vTangent < 5.5) ? 6.8 : 0;
            w.spin = (vTangent / WHEEL_RADIUS) + slipBonus;
            w.rotation += w.spin * h;

            if (
              !vehicle.gameOver &&
              ((w.driveShare > 0.5 && activeThrottle > 0 && vTangent < 8.5 && Math.random() < 0.35) ||
                (fNormal > 30000 && Math.random() < 0.45))
            ) {
              spawnDust(
                w.contactX - tx * 0.15,
                w.contactY + ny * 0.08,
                -tx * (1.5 + Math.random() * 2.4) + (Math.random() - 0.5) * 0.8,
                ny * (0.7 + Math.random() * 1.4),
                0.11 + Math.random() * 0.13
              );
            }
          }
        }

        // Responsive Mid-Air Pitch Control (360° flips + crisp landing leveling, zero auto-upright glue)
        if (!vehicle.gameOver && hasFuel) {
          var airInput = controls.throttle - controls.brake;
          if (airInput !== 0) {
            var airAuthority = groundedCount === 0 ? 1.0 : (groundedCount === 1 ? 0.28 : 0.0);
            if (airAuthority > 0) {
              // Strong counter-torque authority when arresting an opposite spin to stick a landing
              var isCountering = (airInput > 0 && vehicle.omega < -0.25) || (airInput < 0 && vehicle.omega > 0.25);
              var counterBoost = isCountering ? 1.75 : 1.0;
              totalTorque += airInput * AIR_PITCH_TORQUE * airAuthority * counterBoost;
            }
          }
        }

        // Semi-implicit Euler integration
        vehicle.vx += (totalFx / CHASSIS_MASS) * h;
        vehicle.vy += (totalFy / CHASSIS_MASS) * h;
        vehicle.omega += (totalTorque / CHASSIS_INERTIA) * h;

        // Snappy air control when holding pedal; smooth stabilization when releasing pedals
        var pedalHeld = (controls.throttle !== 0 || controls.brake !== 0) && hasFuel;
        var angDamp = groundedCount === 2
          ? 1.85
          : (groundedCount === 1 ? 0.85 : (pedalHeld ? 0.22 : 1.35));
        vehicle.omega *= Math.exp(-angDamp * h);
        vehicle.omega = clamp(vehicle.omega, -MAX_OMEGA, MAX_OMEGA);

        vehicle.x += vehicle.vx * h;
        vehicle.y += vehicle.vy * h;
        vehicle.angle += vehicle.omega * h;

        if (vehicle.angle > Math.PI) vehicle.angle -= Math.PI * 2;
        if (vehicle.angle <= -Math.PI) vehicle.angle += Math.PI * 2;

        // Keep wheels locked cleanly to chassis mounts after integration
        cosA = Math.cos(vehicle.angle);
        sinA = Math.sin(vehicle.angle);

        // Chassis bumper / belly scrape contacts
        for (var b = 0; b < BODY_COLLIDERS.length; b++) {
          var bc = BODY_COLLIDERS[b];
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
              var invM = (1 / CHASSIS_MASS) + (rn * rn) / CHASSIS_INERTIA;
              var jN = -(1.05 * vn) / invM;
              vehicle.vx += (jN * scratchNormal.nx) / CHASSIS_MASS;
              vehicle.vy += (jN * scratchNormal.ny) / CHASSIS_MASS;
              vehicle.omega += (rn * jN) / CHASSIS_INERTIA;

              var vt = vPtX * scratchNormal.tx + vPtY * scratchNormal.ty;
              var jT = clamp(-vt * CHASSIS_MASS * 0.25, -jN * 0.55, jN * 0.55);
              vehicle.vx += (jT * scratchNormal.tx) / CHASSIS_MASS;
              vehicle.vy += (jT * scratchNormal.ty) / CHASSIS_MASS;
            }
            cosA = Math.cos(vehicle.angle);
            sinA = Math.sin(vehicle.angle);
          }
        }

        // Cabin roof / driver head zone terrain impact -> QƏZA!
        for (var s = 0; s < ROOF_SENSORS.length; s++) {
          var rs = ROOF_SENSORS[s];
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
                var rInvM = (1 / CHASSIS_MASS) + (rCross * rCross) / CHASSIS_INERTIA;
                var rJ = -(1.02 * rvn) / rInvM;
                vehicle.vx += (rJ * scratchNormal.nx) / CHASSIS_MASS;
                vehicle.vy += (rJ * scratchNormal.ny) / CHASSIS_MASS;
                vehicle.omega += (rCross * rJ) / CHASSIS_INERTIA;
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

      function updateGameplayAndStunts(dt) {
        worldClockSec += dt;

        // 1. Driver head G-force bobbing spring-damper
        var axWorld = (vehicle.vx - vehicle.prevVx) / Math.max(dt, 0.001);
        var ayWorld = (vehicle.vy - vehicle.prevVy) / Math.max(dt, 0.001);
        vehicle.prevVx = vehicle.vx;
        vehicle.prevVy = vehicle.vy;

        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);
        var localAx = axWorld * cosA + ayWorld * sinA;
        var localAy = -axWorld * sinA + ayWorld * cosA;

        // Inertial reaction pulls head slightly opposite to chassis acceleration
        var targetBobX = clamp(-localAx * 0.0042, -0.085, 0.085);
        var targetBobY = clamp(-localAy * 0.0036, -0.075, 0.065);
        vehicle.headBobVx += ((targetBobX - vehicle.headBobX) * 150 - vehicle.headBobVx * 16) * dt;
        vehicle.headBobVy += ((targetBobY - vehicle.headBobY) * 170 - vehicle.headBobVy * 18) * dt;
        vehicle.headBobX = clamp(vehicle.headBobX + vehicle.headBobVx * dt, -0.10, 0.10);
        vehicle.headBobY = clamp(vehicle.headBobY + vehicle.headBobVy * dt, -0.09, 0.08);

        // Update floating text popups even after Game Over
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

        // 2. Generate pickups ahead & prune far behind
        ensureWorldPickups(camera.x + 60);
        pruneBehindCamera(camera.x - 45);

        // 3. Collect Fuel Canisters & Golden Coins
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
            spawnPopup(can.x, can.y + 0.95, '+BENZİN', '#56d364', true);
            sendToRN({
              type: 'PICKUP',
              payload: {
                kind: 'FUEL',
                fuel: 100,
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
          var hitBody = (dxK * dxK + dyK * dyK) < (1.42 * 1.42);
          var hitW0 = ((w0.wx - coin.x) * (w0.wx - coin.x) + (w0.wy - coin.y) * (w0.wy - coin.y)) < (1.02 * 1.02);
          var hitW1 = ((w1.wx - coin.x) * (w1.wx - coin.x) + (w1.wy - coin.y) * (w1.wy - coin.y)) < (1.02 * 1.02);

          if (hitBody || hitW0 || hitW1) {
            coin.collected = true;
            vehicle.runCoins += coin.value;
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

        // 4. Fuel Drain & Out-of-Fuel Coasting Game Over ("BENZİN BİTDİ!")
        if (vehicle.fuel > 0) {
          var drainRate = FUEL_IDLE_DRAIN + (controls.throttle > 0 ? FUEL_THROTTLE_DRAIN : 0);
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

        // 5. Stunt Detection: SALTO! +1000, HAVA! +100, TƏKƏR! +250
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
          // Require 0.14s of non-crashed wheel contact to confirm a clean landing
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

            if (stuntTracker.airTime >= 1.2) {
              awardStunt('HAVA', 100, 'HAVA! +100', bannerOffset);
            }

            stuntTracker.airTime = 0;
            stuntTracker.airRotation = 0;
            stuntTracker.landingGrace = 0;
            stuntTracker.pendingCheck = false;
          }
        }

        // Sustained Rear-Wheel Wheelie (TƏKƏR! +250 for 1.5s+)
        var inWheeliePose = rearGrounded && !frontGrounded && vehicle.angle > 0.10 && vehicle.vx > 1.0;
        if (inWheeliePose) {
          stuntTracker.wheelieTime += dt;
          stuntTracker.wheelieBounceGrace = 0;
          if (stuntTracker.wheelieTime >= 1.5) {
            awardStunt('TEKER', 250, 'TƏKƏR! +250', 0);
            stuntTracker.wheelieTime -= 1.5;
          }
        } else if (vehicle.angle < 0.03) {
          stuntTracker.wheelieTime = 0;
          stuntTracker.wheelieBounceGrace = 0;
        } else {
          // Tolerate brief micro-bounces / 1-frame front grazes over bumps while holding a wheelie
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
            p.vy -= 2.2 * dt;
            p.r += 0.35 * dt;
          }
        }

        updateGameplayAndStunts(dt);

        // Smooth camera follow with velocity look-ahead & high-speed zoom-out
        var speedMag = Math.hypot(vehicle.vx, vehicle.vy);
        var targetLookX = clamp(1.9 + vehicle.vx * 0.26, -1.2, 7.6);
        var targetLookY = clamp(0.78 + vehicle.vy * 0.14, -1.0, 3.2);

        var lookLerp = 1.0 - Math.exp(-4.5 * dt);
        camera.lookX += (targetLookX - camera.lookX) * lookLerp;
        camera.lookY += (targetLookY - camera.lookY) * lookLerp;

        var camLerpX = 1.0 - Math.exp(-8.5 * dt);
        var camLerpY = 1.0 - Math.exp(-6.0 * dt);
        camera.x += (vehicle.x + camera.lookX - camera.x) * camLerpX;
        camera.y += (vehicle.y + camera.lookY - camera.y) * camLerpY;

        var speedRatio = clamp(speedMag / 20.0, 0, 1);
        var airZoom = vehicle.airborneFrames > 14 ? 0.08 : 0;
        var targetZoom = 1.0 / (1.0 + 0.23 * speedRatio + airZoom);
        camera.zoom += (targetZoom - camera.zoom) * (1.0 - Math.exp(-3.0 * dt));
      }

      // =========================================================================
      // 8. BAKU "DAĞÜSTÜ PARK" OFFLINE CANVAS 2D RENDERER
      // =========================================================================
      var ANCHOR_X = 0.32;
      var ANCHOR_Y = 0.58;

      function getPixelsPerMeter() {
        var base = Math.min(viewW / 21.5, viewH / 11.2);
        return Math.max(16, base * camera.zoom);
      }

      function worldToScreenX(wx, ppm) {
        return viewW * ANCHOR_X + (wx - camera.x) * ppm;
      }

      function worldToScreenY(wy, ppm) {
        return viewH * ANCHOR_Y - (wy - camera.y) * ppm;
      }

      var TWILIGHT_STARS = [
        [0.08, 0.11, 1.2], [0.19, 0.07, 0.9], [0.28, 0.16, 1.1],
        [0.41, 0.09, 1.4], [0.53, 0.14, 1.0], [0.64, 0.06, 1.3],
        [0.76, 0.13, 0.9], [0.87, 0.08, 1.2], [0.94, 0.18, 1.0]
      ];

      function drawFlameTower(ox, baseY, w, h, pulse) {
        // Curved flame silhouette using Bezier arcs
        ctx.fillStyle = '#121829';
        ctx.beginPath();
        ctx.moveTo(ox, baseY);
        ctx.quadraticCurveTo(ox - w * 0.16, baseY - h * 0.52, ox + w * 0.32, baseY - h);
        ctx.quadraticCurveTo(ox + w * 1.06, baseY - h * 0.46, ox + w * 0.88, baseY);
        ctx.closePath();
        ctx.fill();

        // Warm glowing amber/sunset window strips inside the Flame Tower
        ctx.save();
        ctx.clip();
        var strips = 10;
        for (var s = 1; s < strips; s++) {
          var sy = baseY - (s / strips) * h * 0.88;
          var alpha = 0.22 + 0.18 * Math.sin(pulse + s * 0.55);
          ctx.strokeStyle = 'rgba(255, 166, 77, ' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox - w * 0.2, sy);
          ctx.lineTo(ox + w * 1.1, sy - 4);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawTvTower(ox, baseY, h, pulse) {
        ctx.fillStyle = '#141b2d';
        // Lower flared concrete base & shaft
        ctx.beginPath();
        ctx.moveTo(ox - 11, baseY);
        ctx.lineTo(ox - 3.5, baseY - h * 0.56);
        ctx.lineTo(ox - 1.2, baseY - h);
        ctx.lineTo(ox + 1.2, baseY - h);
        ctx.lineTo(ox + 3.5, baseY - h * 0.56);
        ctx.lineTo(ox + 11, baseY);
        ctx.closePath();
        ctx.fill();

        // Characteristic Baku TV Tower observation pod discs
        var podY = baseY - h * 0.58;
        ctx.fillRect(ox - 9, podY, 18, 6);
        ctx.fillRect(ox - 6.5, podY - 9, 13, 5);

        // Warm observation pod windows + red aviation beacon
        ctx.fillStyle = 'rgba(255, 198, 109, 0.55)';
        ctx.fillRect(ox - 7, podY + 1.5, 14, 2.2);

        var blink = 0.45 + 0.5 * Math.sin(pulse * 2.4);
        ctx.fillStyle = 'rgba(255, 77, 77, ' + blink.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(ox, baseY - h, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      function drawBakuTwilightBackdrop(ppm) {
        // 1. Rich Baku Twilight / Sunset Sky Gradient
        var skyGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.86);
        skyGrad.addColorStop(0.0,  '#0c1428'); // Deep Caspian zenith indigo
        skyGrad.addColorStop(0.34, '#1b2949'); // Royal twilight blue
        skyGrad.addColorStop(0.64, '#5a3d5c'); // Dusky Baku violet-rose
        skyGrad.addColorStop(0.86, '#c96f44'); // Warm sunset terracotta
        skyGrad.addColorStop(1.0,  '#efb069'); // Golden horizon amber
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        // Subtle twilight stars near zenith
        for (var st = 0; st < TWILIGHT_STARS.length; st++) {
          var star = TWILIGHT_STARS[st];
          var tw = 0.35 + 0.35 * Math.sin(worldClockSec * 1.8 + st * 2.1);
          ctx.fillStyle = 'rgba(255, 244, 224, ' + tw.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(star[0] * viewW, star[1] * viewH, star[2], 0, Math.PI * 2);
          ctx.fill();
        }

        // Soft sunset horizon bloom
        var sunX = viewW * 0.72;
        var sunY = viewH * 0.70;
        var sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, viewW * 0.36);
        sunGlow.addColorStop(0, 'rgba(255, 214, 138, 0.36)');
        sunGlow.addColorStop(0.45, 'rgba(240, 142, 75, 0.14)');
        sunGlow.addColorStop(1, 'rgba(240, 142, 75, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, viewW, viewH);

        // 2. FAR LAYER (0.03x parallax): Caspian Sea Horizon Shimmer & Baku Bay Outline
        var seaTopY = viewH * 0.71;
        ctx.fillStyle = '#132238';
        ctx.fillRect(0, seaTopY, viewW, viewH - seaTopY);

        // Distant Absheron / Baku Bay cape silhouette
        var farSpan = Math.max(640, viewW);
        var farShift = -((camera.x * 0.03 * ppm) % farSpan);
        ctx.fillStyle = '#1b2840';
        for (var ft = -1; ft <= 2; ft++) {
          var fx = farShift + ft * farSpan;
          ctx.beginPath();
          ctx.moveTo(fx, seaTopY + 2);
          ctx.quadraticCurveTo(fx + farSpan * 0.22, seaTopY - 16, fx + farSpan * 0.46, seaTopY + 2);
          ctx.quadraticCurveTo(fx + farSpan * 0.74, seaTopY - 9, fx + farSpan, seaTopY + 2);
          ctx.closePath();
          ctx.fill();
        }

        // Sunset shimmer lines across the Caspian Sea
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

        // 3. MID LAYER (0.10x parallax): Flame Towers (Alov Qüllələri) + Baku TV Tower + Bay Ridge
        var midSpan = 760;
        var midShift = -((camera.x * 0.10 * ppm) % midSpan);
        if (midShift > 0) midShift -= midSpan;
        var ridgeBaseY = viewH * 0.76;

        for (var mt = -1; mt <= 2; mt++) {
          var mx = midShift + mt * midSpan;

          // Highland ridge silhouette connecting TV Tower & Flame Towers
          ctx.fillStyle = '#161e31';
          ctx.beginPath();
          ctx.moveTo(mx - 20, viewH);
          ctx.lineTo(mx - 20, ridgeBaseY - 18);
          ctx.quadraticCurveTo(mx + 130, ridgeBaseY - 52, mx + 290, ridgeBaseY - 26);
          ctx.quadraticCurveTo(mx + 470, ridgeBaseY - 8, mx + 610, ridgeBaseY - 34);
          ctx.lineTo(mx + midSpan + 20, ridgeBaseY - 16);
          ctx.lineTo(mx + midSpan + 20, viewH);
          ctx.closePath();
          ctx.fill();

          // Baku TV Tower on the western highland crest
          drawTvTower(mx + 135, ridgeBaseY - 38, 132, worldClockSec);

          // Iconic Trio of Flame Towers (Alov Qüllələri)
          drawFlameTower(mx + 395, ridgeBaseY - 14, 32, 126, worldClockSec);
          drawFlameTower(mx + 434, ridgeBaseY - 14, 35, 148, worldClockSec + 1.1);
          drawFlameTower(mx + 474, ridgeBaseY - 14, 30, 112, worldClockSec + 2.2);

          // Old City / Waterfront stepped silhouettes & glowing boulevard dots
          ctx.fillStyle = '#12192a';
          ctx.fillRect(mx + 250, ridgeBaseY - 40, 26, 28);
          ctx.fillRect(mx + 282, ridgeBaseY - 32, 38, 22);
          ctx.fillRect(mx + 545, ridgeBaseY - 44, 34, 30);

          ctx.fillStyle = 'rgba(255, 198, 112, 0.35)';
          for (var bl = 0; bl < 9; bl++) {
            ctx.fillRect(mx + 215 + bl * 42, ridgeBaseY - 8 + (bl % 2) * 4, 3, 2);
          }
        }
      }

      function drawDagustuParkNearProps(ppm, leftWorld, rightWorld) {
        // Stylized Dağüstü Park cypresses, Eldar pines & warm boulevard streetlights behind the road
        var treeStep = 14;
        var firstTree = Math.floor(leftWorld / treeStep) * treeStep;

        for (var tx = firstTree; tx <= rightWorld; tx += treeStep) {
          var seed = hash01(tx * 3.17);
          if (seed < 0.24) continue; // Organic gaps between trees

          var wx = tx + (seed - 0.5) * 5.5;
          var wy = terrainHeight(wx);
          var sx = worldToScreenX(wx, ppm);
          var sy = worldToScreenY(wy, ppm);

          var scaleH = (1.35 + hash01(tx * 9.7) * 0.85) * ppm;

          if (seed < 0.64) {
            // Tall tapered Dağüstü Park Mediterranean Cypress
            var cW = scaleH * 0.20;
            ctx.fillStyle = '#16232e';
            ctx.beginPath();
            ctx.moveTo(sx - cW * 0.16, sy + 6);
            ctx.lineTo(sx + cW * 0.16, sy + 6);
            ctx.lineTo(sx + cW * 0.16, sy - scaleH * 0.18);
            ctx.lineTo(sx - cW * 0.16, sy - scaleH * 0.18);
            ctx.fill();

            ctx.fillStyle = '#192a36';
            ctx.beginPath();
            ctx.moveTo(sx, sy - scaleH);
            ctx.quadraticCurveTo(sx + cW * 1.15, sy - scaleH * 0.42, sx + cW * 0.55, sy - scaleH * 0.14);
            ctx.lineTo(sx - cW * 0.55, sy - scaleH * 0.14);
            ctx.quadraticCurveTo(sx - cW * 1.15, sy - scaleH * 0.42, sx, sy - scaleH);
            ctx.fill();
          } else {
            // Classic Baku Eldar Pine (umbrella canopy silhouette)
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
            ctx.beginPath();
            ctx.ellipse(sx - scaleH * 0.10, sy - scaleH * 0.60, scaleH * 0.24, scaleH * 0.12, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Dağüstü Park wrought-iron twilight streetlights every 45m
        var lampStep = 45;
        var firstLamp = Math.max(15, Math.ceil(leftWorld / lampStep) * lampStep);
        for (var lxWorld = firstLamp; lxWorld <= rightWorld; lxWorld += lampStep) {
          if (lxWorld % 100 === 0) continue; // Keep 100m signposts uncluttered
          var lyWorld = terrainHeight(lxWorld);
          var lsx = worldToScreenX(lxWorld, ppm);
          var lsy = worldToScreenY(lyWorld, ppm);
          var poleH = ppm * 2.25;

          // Iron lamppost & curved lantern arm
          ctx.strokeStyle = '#222a35';
          ctx.lineWidth = Math.max(2, ppm * 0.055);
          ctx.beginPath();
          ctx.moveTo(lsx, lsy + 5);
          ctx.lineTo(lsx, lsy - poleH);
          ctx.quadraticCurveTo(lsx, lsy - poleH - ppm * 0.26, lsx + ppm * 0.34, lsy - poleH - ppm * 0.18);
          ctx.stroke();

          var bulbX = lsx + ppm * 0.34;
          var bulbY = lsy - poleH - ppm * 0.14;

          // Soft twilight halo
          var haloR = ppm * 0.85;
          var lampGlow = ctx.createRadialGradient(bulbX, bulbY, 1, bulbX, bulbY, haloR);
          lampGlow.addColorStop(0, 'rgba(255, 220, 140, 0.38)');
          lampGlow.addColorStop(1, 'rgba(255, 200, 110, 0)');
          ctx.fillStyle = lampGlow;
          ctx.beginPath();
          ctx.arc(bulbX, bulbY, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffe59e';
          ctx.beginPath();
          ctx.arc(bulbX, bulbY, Math.max(2.4, ppm * 0.075), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      function drawTerrainAndMarkers(ppm) {
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 2.0;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 2.0;
        var sampleDx = Math.max(0.22, 3.0 / ppm);

        // 1. Near-layer Dağüstü Park trees & streetlights behind road
        drawDagustuParkNearProps(ppm, leftWorld, rightWorld);

        // 2. Distance markers (every 100m + start 0m + 25m bollards) strictly BEHIND road & car
        var firstTick = Math.max(0, Math.ceil(leftWorld / 25) * 25);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var mx = firstTick; mx <= rightWorld; mx += 25) {
          var my = terrainHeight(mx);
          var sx = worldToScreenX(mx, ppm);
          var sy = worldToScreenY(my, ppm);

          if (mx % 100 === 0) {
            var postH = Math.max(34, ppm * 1.15);
            var signW = mx === 0 ? 60 : 56;
            var signH = 22;

            ctx.strokeStyle = '#8b949e';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 5);
            ctx.lineTo(sx, sy - postH);
            ctx.stroke();

            ctx.fillStyle = mx === 0 ? '#2b2430' : '#1e2532';
            ctx.strokeStyle = mx === 0 ? '#f0a35e' : '#8da0b8';
            ctx.lineWidth = 1.5;
            var boxX = sx - signW * 0.5;
            var boxY = sy - postH - signH;
            ctx.beginPath();
            ctx.rect(boxX, boxY, signW, signH);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = mx === 0 ? '#ffd88a' : '#e6edf3';
            ctx.font = '700 11px system-ui, -apple-system, sans-serif';
            ctx.fillText(mx + ' m', sx, boxY + signH * 0.5 + 0.5);
          } else {
            var bollardH = Math.max(8, ppm * 0.23);
            ctx.strokeStyle = 'rgba(205, 188, 170, 0.38)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 2);
            ctx.lineTo(sx, sy - bollardH);
            ctx.stroke();
          }
        }

        // 3. Warm Absheron limestone/earth subsoil polygon fill
        ctx.beginPath();
        var started = false;
        for (var wx = leftWorld; wx <= rightWorld + sampleDx; wx += sampleDx) {
          var px = worldToScreenX(wx, ppm);
          var py = worldToScreenY(terrainHeight(wx), ppm);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.lineTo(worldToScreenX(rightWorld + sampleDx, ppm), viewH + 20);
        ctx.lineTo(worldToScreenX(leftWorld, ppm), viewH + 20);
        ctx.closePath();

        var earthGrad = ctx.createLinearGradient(0, viewH * 0.35, 0, viewH);
        earthGrad.addColorStop(0, '#594538');
        earthGrad.addColorStop(0.45, '#3e2f26');
        earthGrad.addColorStop(1, '#231a16');
        ctx.fillStyle = earthGrad;
        ctx.fill();

        ctx.save();
        ctx.clip();
        var strataStep = 4;
        var firstStrata = Math.floor(leftWorld / strataStep) * strataStep;
        ctx.strokeStyle = 'rgba(18, 13, 11, 0.26)';
        ctx.lineWidth = 1.5;
        for (var stx = firstStrata; stx <= rightWorld; stx += strataStep) {
          var stScreenX = worldToScreenX(stx, ppm);
          var stTopY = worldToScreenY(terrainHeight(stx), ppm);
          ctx.beginPath();
          ctx.moveTo(stScreenX, stTopY + 10);
          ctx.lineTo(stScreenX - 18, viewH + 10);
          ctx.stroke();
        }

        // Sub-asphalt park stone curb band
        var subStripPx = Math.max(7, ppm * 0.26);
        ctx.strokeStyle = '#38302d';
        ctx.lineWidth = subStripPx * 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        var firstSub = true;
        for (var wx2 = leftWorld; wx2 <= rightWorld + sampleDx; wx2 += sampleDx) {
          var px2 = worldToScreenX(wx2, ppm);
          var py2 = worldToScreenY(terrainHeight(wx2), ppm) + subStripPx * 0.55;
          if (firstSub) {
            ctx.moveTo(px2, py2);
            firstSub = false;
          } else {
            ctx.lineTo(px2, py2);
          }
        }
        ctx.stroke();
        ctx.restore();

        // 4. Foreground dark asphalt strip + sunset rim highlight
        var asphaltThick = Math.max(6, ppm * 0.21);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.strokeStyle = '#1f232b';
        ctx.lineWidth = asphaltThick;
        ctx.beginPath();
        var firstTop = true;
        for (var wx3 = leftWorld; wx3 <= rightWorld + sampleDx; wx3 += sampleDx) {
          var px3 = worldToScreenX(wx3, ppm);
          var py3 = worldToScreenY(terrainHeight(wx3), ppm) + asphaltThick * 0.38;
          if (firstTop) {
            ctx.moveTo(px3, py3);
            firstTop = false;
          } else {
            ctx.lineTo(px3, py3);
          }
        }
        ctx.stroke();

        ctx.strokeStyle = '#a6968e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        var firstEdge = true;
        for (var wx4 = leftWorld; wx4 <= rightWorld + sampleDx; wx4 += sampleDx) {
          var px4 = worldToScreenX(wx4, ppm);
          var py4 = worldToScreenY(terrainHeight(wx4), ppm);
          if (firstEdge) {
            ctx.moveTo(px4, py4);
            firstEdge = false;
          } else {
            ctx.lineTo(px4, py4);
          }
        }
        ctx.stroke();
      }

      function drawPickups(ppm) {
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 2.0;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 2.0;

        // 1. Golden Coins (5, 25, 100 tiers)
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var c = 0; c < coins.length; c++) {
          var coin = coins[c];
          if (coin.collected || coin.x < leftWorld || coin.x > rightWorld) continue;

          var bob = Math.sin(worldClockSec * 3.8 + coin.phase) * 0.05;
          var sx = worldToScreenX(coin.x, ppm);
          var sy = worldToScreenY(coin.y + bob, ppm);

          var baseR = coin.value === 100 ? 0.33 : (coin.value === 25 ? 0.29 : 0.25);
          var rPx = Math.max(9, baseR * ppm);

          // Outer metallic gold disc
          ctx.fillStyle = coin.value === 100 ? '#ffbe2e' : (coin.value === 25 ? '#f7b731' : '#e6a825');
          ctx.strokeStyle = '#fff0b3';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Inner ring
          ctx.strokeStyle = 'rgba(138, 83, 0, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(sx, sy, rPx * 0.74, 0, Math.PI * 2);
          ctx.stroke();

          // Value stamp
          ctx.fillStyle = '#4a2c00';
          var fontPx = Math.max(8, Math.round(rPx * (coin.value === 100 ? 0.72 : 0.85)));
          ctx.font = '800 ' + fontPx + 'px system-ui, -apple-system, sans-serif';
          ctx.fillText(String(coin.value), sx, sy + 0.5);
        }

        // 2. Red Fuel Canisters
        for (var f = 0; f < fuelCanisters.length; f++) {
          var can = fuelCanisters[f];
          if (can.collected || can.x < leftWorld || can.x > rightWorld) continue;

          var fBob = Math.sin(worldClockSec * 3.2 + can.phase) * 0.06;
          var fsx = worldToScreenX(can.x, ppm);
          var fsy = worldToScreenY(can.y + fBob, ppm);
          var cw = Math.max(16, 0.54 * ppm);
          var ch = Math.max(20, 0.66 * ppm);

          // Soft red beacon glow so player spots canisters early
          var canGlow = ctx.createRadialGradient(fsx, fsy, 2, fsx, fsy, ch * 1.15);
          canGlow.addColorStop(0, 'rgba(255, 82, 82, 0.34)');
          canGlow.addColorStop(1, 'rgba(255, 82, 82, 0)');
          ctx.fillStyle = canGlow;
          ctx.beginPath();
          ctx.arc(fsx, fsy, ch * 1.15, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(fsx, fsy);

          // Spout & top handle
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

          // Jerrycan body
          ctx.fillStyle = '#e53935';
          ctx.strokeStyle = '#ffcdd2';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.rect(-cw * 0.5, -ch * 0.48, cw, ch * 0.96);
          ctx.fill();
          ctx.stroke();

          // Embossed X ribs
          ctx.strokeStyle = 'rgba(115, 16, 16, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-cw * 0.32, -ch * 0.28);
          ctx.lineTo(cw * 0.32, ch * 0.28);
          ctx.moveTo(cw * 0.32, -ch * 0.28);
          ctx.lineTo(-cw * 0.32, ch * 0.28);
          ctx.stroke();

          // Center white badge
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, cw * 0.20, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }

      function drawDust(ppm) {
        for (var d = 0; d < MAX_DUST; d++) {
          var p = dustPool[d];
          if (!p.active) continue;
          var alpha = (1.0 - p.life / p.maxLife) * 0.38;
          ctx.fillStyle = 'rgba(214, 194, 176, ' + alpha.toFixed(3) + ')';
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
        ctx.lineWidth = Math.max(2.4, ppm * 0.08);
        ctx.beginPath();
        ctx.moveTo(mxScreen, myScreen);
        ctx.lineTo(wxScreen, wyScreen);
        ctx.stroke();

        ctx.strokeStyle = '#cfd6e0';
        ctx.lineWidth = Math.max(1.3, ppm * 0.04);
        ctx.beginPath();
        ctx.moveTo(mxScreen + ux * len * 0.45, myScreen + uy * len * 0.45);
        ctx.lineTo(wxScreen, wyScreen);
        ctx.stroke();

        var coils = 5;
        var coilAmp = Math.max(3.2, ppm * 0.115);
        var startT = 0.14;
        var endT = 0.84;

        ctx.strokeStyle = loadRatio > 0.85 ? '#ff7b3a' : '#e0a628';
        ctx.lineWidth = Math.max(1.7, ppm * 0.05);
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(mxScreen + ux * len * startT, myScreen + uy * len * startT);
        for (var c = 0; c < coils; c++) {
          var t = startT + ((c + 0.5) / coils) * (endT - startT);
          var side = (c % 2 === 0 ? 1 : -1) * coilAmp;
          ctx.lineTo(
            mxScreen + ux * len * t + px * side,
            myScreen + uy * len * t + py * side
          );
        }
        ctx.lineTo(mxScreen + ux * len * endT, myScreen + uy * len * endT);
        ctx.stroke();
      }

      function drawWheel(w, ppm) {
        var cx = worldToScreenX(w.wx, ppm);
        var cy = worldToScreenY(w.wy, ppm);
        var rPx = WHEEL_RADIUS * ppm;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(w.rotation);

        // Dark rubber tire
        ctx.fillStyle = '#15181d';
        ctx.strokeStyle = '#383f4a';
        ctx.lineWidth = Math.max(1.5, ppm * 0.04);
        ctx.beginPath();
        ctx.arc(0, 0, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tread lugs
        ctx.strokeStyle = '#4c5461';
        ctx.lineWidth = Math.max(1.4, ppm * 0.042);
        for (var t = 0; t < 8; t++) {
          var ang = (t * Math.PI) / 4;
          var cosT = Math.cos(ang);
          var sinT = Math.sin(ang);
          ctx.beginPath();
          ctx.moveTo(cosT * rPx * 0.84, sinT * rPx * 0.84);
          ctx.lineTo(cosT * rPx * 0.99, sinT * rPx * 0.99);
          ctx.stroke();
        }

        // Classic VAZ-2107 stamped steel silver rim
        var rimR = rPx * 0.57;
        ctx.fillStyle = '#cdd5df';
        ctx.strokeStyle = '#5d6673';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, rimR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Ventilation slots / spokes
        ctx.strokeStyle = '#313842';
        ctx.lineWidth = Math.max(1.6, ppm * 0.044);
        ctx.beginPath();
        ctx.moveTo(-rimR * 0.82, 0);
        ctx.lineTo(rimR * 0.82, 0);
        ctx.moveTo(0, -rimR * 0.82);
        ctx.lineTo(0, rimR * 0.82);
        ctx.stroke();

        // Black center hub cap
        ctx.fillStyle = '#1d222a';
        ctx.beginPath();
        ctx.arc(0, 0, rimR * 0.30, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      function drawVehicle(ppm) {
        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);

        var carSx = worldToScreenX(vehicle.x, ppm);
        var carSy = worldToScreenY(vehicle.y, ppm);

        ctx.save();
        ctx.translate(carSx, carSy);
        ctx.rotate(-vehicle.angle);

        function lx(m) { return m * ppm; }
        function ly(m) { return -m * ppm; }

        // 1. Soft Warm Headlight Beam projecting into Baku twilight
        if (!vehicle.gameOver || vehicle.gameOverReason !== 'CRASH') {
          var beamGrad = ctx.createLinearGradient(lx(1.74), ly(0.12), lx(6.3), ly(-0.25));
          beamGrad.addColorStop(0, 'rgba(255, 232, 166, 0.32)');
          beamGrad.addColorStop(0.55, 'rgba(255, 222, 140, 0.11)');
          beamGrad.addColorStop(1, 'rgba(255, 215, 125, 0)');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(lx(1.74), ly(0.20));
          ctx.lineTo(lx(6.3), ly(0.85));
          ctx.lineTo(lx(6.3), ly(-0.95));
          ctx.lineTo(lx(1.74), ly(0.04));
          ctx.closePath();
          ctx.fill();
        }

        // 2. Classic Boxy "07" (VAZ-2107) Pearl-White / Ivory Sedan Body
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
        ctx.moveTo(lx(-1.72), ly(-0.14)); // Rear lower valance
        ctx.lineTo(lx(-0.66), ly(-0.20)); // Rear sill
        ctx.lineTo(lx(0.72),  ly(-0.20)); // Center rocker panel
        ctx.lineTo(lx(1.72),  ly(-0.13)); // Front lower valance
        ctx.lineTo(lx(1.75),  ly(0.23));  // Upright iconic "07" chrome grille nose
        ctx.lineTo(lx(0.80),  ly(0.30));  // Raised classic 07 hood ridge
        ctx.lineTo(lx(0.48),  ly(0.75));  // Windshield A-pillar
        ctx.lineTo(lx(-0.78), ly(0.75));  // Flat crisp roof
        ctx.lineTo(lx(-1.08), ly(0.31));  // C-pillar
        ctx.lineTo(lx(-1.71), ly(0.29));  // Boxy trunk deck
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Classic 07 black side rub-strip & chrome upper character line
        ctx.strokeStyle = '#9aa5b4';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(lx(-1.67), ly(0.21));
        ctx.lineTo(lx(1.69), ly(0.19));
        ctx.stroke();

        ctx.strokeStyle = '#262c36';
        ctx.lineWidth = Math.max(2.2, ppm * 0.055);
        ctx.beginPath();
        ctx.moveTo(lx(-1.64), ly(0.03));
        ctx.lineTo(lx(1.64), ly(0.02));
        ctx.stroke();

        // Door handles
        ctx.fillStyle = '#313844';
        ctx.fillRect(lx(-0.56), ly(0.16), ppm * 0.14, ppm * 0.035);
        ctx.fillRect(lx(0.08), ly(0.16), ppm * 0.14, ppm * 0.035);

        // Tinted cabin windows
        ctx.fillStyle = '#1b222c';
        ctx.beginPath();
        ctx.moveTo(lx(-0.98), ly(0.33));
        ctx.lineTo(lx(0.70),  ly(0.31));
        ctx.lineTo(lx(0.44),  ly(0.69));
        ctx.lineTo(lx(-0.74), ly(0.69));
        ctx.closePath();
        ctx.fill();

        // Dynamic G-force bobbing driver silhouette inside cabin
        var headX = -0.02 + vehicle.headBobX;
        var headY = 0.53 + vehicle.headBobY;
        ctx.fillStyle = '#374151';
        ctx.fillRect(lx(-0.15 + vehicle.headBobX * 0.35), ly(0.43), ppm * 0.23, ppm * 0.12);

        // Driver head & traditional Baku cap/visor accent
        ctx.fillStyle = (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') ? '#e5534b' : '#d6b49c';
        ctx.beginPath();
        ctx.arc(lx(headX), ly(headY), ppm * 0.112, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#222730';
        ctx.beginPath();
        ctx.arc(lx(headX - 0.01), ly(headY + 0.03), ppm * 0.114, Math.PI * 1.05, -0.05 * Math.PI, false);
        ctx.fill();
        ctx.fillRect(lx(headX + 0.02), ly(headY + 0.05), ppm * 0.13, ppm * 0.03);

        // B-pillar & C-pillar vent trim
        ctx.strokeStyle = '#e8edf3';
        ctx.lineWidth = Math.max(2, ppm * 0.06);
        ctx.beginPath();
        ctx.moveTo(lx(-0.22), ly(0.31));
        ctx.lineTo(lx(-0.24), ly(0.70));
        ctx.stroke();

        // Upright 07 radiator grille edge, headlight & chrome bumpers
        ctx.fillStyle = '#1b2028';
        ctx.fillRect(lx(1.70), ly(0.06), ppm * 0.06, ppm * 0.16);
        ctx.fillStyle = '#fff0b8';
        ctx.fillRect(lx(1.67), ly(0.09), ppm * 0.08, ppm * 0.12);

        // Classic 07 rubber + chrome blade bumpers
        ctx.fillStyle = '#232830';
        ctx.fillRect(lx(1.65), ly(-0.04), ppm * 0.16, ppm * 0.10);
        ctx.fillRect(lx(-1.81), ly(-0.03), ppm * 0.16, ppm * 0.10);
        ctx.fillStyle = '#dce3ec';
        ctx.fillRect(lx(1.67), ly(-0.01), ppm * 0.14, ppm * 0.03);
        ctx.fillRect(lx(-1.80), ly(0.00), ppm * 0.14, ppm * 0.03);

        // Reactive multi-block 07 taillights
        var brakingNow = controls.brake > 0 && !vehicle.gameOver;
        ctx.fillStyle = '#e09132'; // Upper amber turn indicator
        ctx.fillRect(lx(-1.74), ly(0.22), ppm * 0.07, ppm * 0.05);
        ctx.fillStyle = brakingNow ? '#ff3326' : '#962824'; // Main brake lamp
        ctx.fillRect(lx(-1.74), ly(0.11), ppm * 0.07, ppm * 0.11);

        if (brakingNow) {
          var tailGlow = ctx.createRadialGradient(lx(-1.75), ly(0.16), 1, lx(-1.75), ly(0.16), ppm * 0.42);
          tailGlow.addColorStop(0, 'rgba(255, 56, 43, 0.52)');
          tailGlow.addColorStop(1, 'rgba(255, 56, 43, 0)');
          ctx.fillStyle = tailGlow;
          ctx.beginPath();
          ctx.arc(lx(-1.75), ly(0.16), ppm * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3. Clean Dark Recessed Wheel-Well Cutouts (tires tuck inside without ever poking hood)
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

          ctx.beginPath();
          ctx.arc(acx, acy, archR, Math.PI * 1.02, -0.02 * Math.PI, false);
          ctx.strokeStyle = '#333b47';
          ctx.lineWidth = Math.max(1.8, ppm * 0.045);
          ctx.stroke();
        }

        // Optional debug hitbox overlay (hidden by default)
        if (debugOptions.showHitboxes) {
          ctx.strokeStyle = 'rgba(242, 204, 96, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (var rs = 0; rs < ROOF_SENSORS.length; rs++) {
            var sp = ROOF_SENSORS[rs];
            if (rs === 0) ctx.moveTo(lx(sp.lx), ly(sp.ly));
            else ctx.lineTo(lx(sp.lx), ly(sp.ly));
          }
          ctx.stroke();
        }

        ctx.restore();

        // 4. Suspension coilovers tucked inside wheel wells + foreground tires
        for (var i = 0; i < 2; i++) {
          var w = vehicle.wheels[i];
          var mx = vehicle.x + w.mountX * cosA - w.mountY * sinA;
          var my = vehicle.y + w.mountX * sinA + w.mountY * cosA;
          drawSuspensionStrut(
            worldToScreenX(mx, ppm),
            worldToScreenY(my, ppm),
            worldToScreenX(w.wx, ppm),
            worldToScreenY(w.wy, ppm),
            w.loadRatio,
            ppm
          );
        }

        drawWheel(vehicle.wheels[0], ppm);
        drawWheel(vehicle.wheels[1], ppm);
      }

      function drawFloatingPopups(ppm) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var p = 0; p < MAX_POPUPS; p++) {
          var pop = popupPool[p];
          if (!pop.active) continue;

          var t = pop.life / pop.maxLife;
          var alpha = t < 0.2 ? (t / 0.2) : (1.0 - (t - 0.2) / 0.8);
          alpha = clamp(alpha, 0, 1);

          var sx = worldToScreenX(pop.x, ppm);
          var sy = worldToScreenY(pop.y, ppm);

          ctx.save();
          ctx.globalAlpha = alpha;

          if (pop.isBanner) {
            var scale = t < 0.14 ? (0.78 + (t / 0.14) * 0.28) : 1.0;
            ctx.translate(sx, sy);
            ctx.scale(scale, scale);

            ctx.font = '900 16px system-ui, -apple-system, sans-serif';
            var padX = 12;
            var textW = ctx.measureText(pop.text).width;
            var pillW = textW + padX * 2;
            var pillH = 26;

            ctx.fillStyle = 'rgba(14, 19, 28, 0.86)';
            ctx.strokeStyle = pop.color;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, 8) : ctx.rect(-pillW * 0.5, -pillH * 0.5, pillW, pillH);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, 0, 1);
          } else {
            ctx.font = '800 14px system-ui, -apple-system, sans-serif';
            ctx.strokeStyle = 'rgba(12, 16, 24, 0.85)';
            ctx.lineWidth = 3;
            ctx.strokeText(pop.text, sx, sy);
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, sx, sy);
          }

          ctx.restore();
        }
      }

      function renderScene() {
        var ppm = getPixelsPerMeter();
        drawBakuTwilightBackdrop(ppm);
        drawTerrainAndMarkers(ppm);
        drawPickups(ppm);
        drawDust(ppm);
        drawVehicle(ppm);
        drawFloatingPopups(ppm);
      }

      // =========================================================================
      // 9. 120 FPS CAPABLE FIXED-TIMESTEP LOOP & THROTTLED 10 HZ HUD DISPATCHER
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

        renderScene();

        if (nowMs - lastHudSendMs >= HUD_INTERVAL_MS) {
          lastHudSendMs = nowMs;
          sendHudSnapshot();
        }

        requestAnimationFrame(frameLoop);
      }

      function pauseLoop() {
        loopPaused = true;
      }

      function resumeLoop() {
        if (!loopPaused) return;
        loopPaused = false;
        lastFrameMs = performance.now();
        requestAnimationFrame(frameLoop);
      }

      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          pauseLoop();
        } else {
          resumeLoop();
        }
      });

      canvas.addEventListener('contentvisibilityautostatechange', function (e) {
        if (e && e.skipped) {
          pauseLoop();
        } else {
          resumeLoop();
        }
      });

      // =========================================================================
      // 10. IMMEDIATE CONTROL BRIDGE
      // =========================================================================
      window.__YOXUS_BRIDGE__ = {
        setControls: function (throttleVal, brakeVal) {
          controls.throttle = throttleVal ? 1 : 0;
          controls.brake = brakeVal ? 1 : 0;
        },
        setThrottle: function (val) {
          controls.throttle = val ? 1 : 0;
        },
        setBrake: function (val) {
          controls.brake = val ? 1 : 0;
        },
        setDebugHitboxes: function (enabled) {
          debugOptions.showHitboxes = !!enabled;
        },
        restart: function () {
          controls.throttle = 0;
          controls.brake = 0;
          resetSimulation(true);
        }
      };

      function handleIncomingMessage(event) {
        if (!event || !event.data) return;
        var msg = event.data;
        if (typeof msg === 'string') {
          try {
            msg = JSON.parse(msg);
          } catch (_err) {
            return;
          }
        }
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'CONTROLS') {
          controls.throttle = msg.throttle ? 1 : 0;
          controls.brake = msg.brake ? 1 : 0;
        } else if (msg.type === 'RESTART') {
          window.__YOXUS_BRIDGE__.restart();
        }
      }

      window.addEventListener('message', handleIncomingMessage);
      document.addEventListener('message', handleIncomingMessage);

      window.addEventListener('keydown', function (e) {
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          controls.throttle = 1;
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          controls.brake = 1;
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
