/**
 * Self-contained, 100% offline HTML5 Canvas + custom 120 Hz 2D rigid-body & dual
 * spring-damper wheel suspension engine for "Yoxuş" (Phase 3A).
 *
 * ZERO external CDN links, fonts, images, or network calls.
 * Features:
 * - Phase 2 audit fixes: 2.5x fuel tension (135-165m canisters), guaranteed above-ground
 *   coin placement, 2.8x wide parallax with Qız Qalası, no 0m sign, faster stunt thresholds
 * - Signature "Armudu Stəkan" ÇAY TURBO! 3s pickup (+35% power, golden exhaust, camera shake)
 * - Dynamic vehicle & upgrade physics stats (Klassik 07 RWD & Dağ Nivası 4x4 AWD)
 * - 2 Baku maps: Dağüstü Park (twilight) & Bakı Bulvarı (daytime Caspian + Xəzri wind gusts)
 */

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
      // 3. ACTIVE RUN CONFIGURATION (VEHICLE + UPGRADES + MAP)
      // =========================================================================
      var activeConfig = {
        vehicleId: 'vaz07',
        mapId: 'dagustu_park',
        hasXezriWind: false,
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
      // 4. MATH HELPERS & MULTI-MAP PROCEDURAL TERRAIN (y = f(x))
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

      function terrainHeightDagustu(x) {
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

        var rawY = amp1 * wave1 + amp2 * wave2 + amp3 * wave3 + amp4 * wave4 + macroClimb;
        return backstop + startBlend * rawY;
      }

      /**
       * Bakı Bulvarı (Xəzri): smoother flowing seafront promenade rollers & sweeping boardwalk jumps.
       */
      function terrainHeightBulvar(x) {
        var backstop = 0;
        if (x < -7.0) {
          var bx = -7.0 - x;
          backstop = Math.min(22.0, 0.16 * bx * bx);
        }

        var startBlend = smoothstep(7.0, 26.0, x);
        if (startBlend <= 0.0001) {
          return backstop;
        }

        var prog = Math.max(0, (x - 140.0) / 860.0);
        var diff = Math.min(1.0, prog) + Math.max(0, prog - 1.0) * 0.22;

        // Broad coastal promenade swells
        var amp1 = 1.05 + diff * 3.45;
        var wave1 = Math.sin(x * 0.052 + 0.25) * 0.62 + Math.cos(x * 0.031 - 0.65) * 0.38;

        // Smooth rolling seaside bridges & launch humps
        var amp2 = 0.85 + diff * 2.35;
        var packet2 = 0.60 + 0.40 * Math.sin(x * 0.024 + 0.6);
        var wave2 = Math.sin(x * 0.196 - 0.5) * packet2;

        // Gentle mid-frequency waves (less jagged than Dağüstü Park)
        var ridgeBlend = smoothstep(100.0, 280.0, x);
        var amp3 = ridgeBlend * (0.16 + diff * 0.62);
        var wave3 = Math.cos(x * 0.375 + 0.7) * (0.55 + 0.45 * Math.sin(x * 0.068));

        // Mild coastal elevation undulation (stays closer to sea level)
        var coastalRise = smoothstep(30.0, 140.0, x) * Math.max(0, x - 30.0) * 0.006;

        return backstop + startBlend * (amp1 * wave1 + amp2 * wave2 + amp3 * wave3 + coastalRise);
      }

      function terrainHeight(x) {
        return activeConfig.mapId === 'baku_bulvar'
          ? terrainHeightBulvar(x)
          : terrainHeightDagustu(x);
      }

      /**
       * Safe max ground height across [x - halfSpan, x + halfSpan] so pickups/coins
       * are guaranteed to NEVER spawn underground inside steep hill slopes.
       */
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
      // 5. PHYSICS CONSTANTS & VEHICLE COLLIDERS
      // =========================================================================
      var FIXED_DT = 1 / 120;
      var SUBSTEPS = 2;
      var GRAVITY = 13.4;

      var TURBO_DURATION = 3.0;       // 3 seconds of Armudu ÇAY TURBO!
      var TURBO_POWER_MULT = 1.35;    // +35% engine power
      var TURBO_SPEED_MULT = 1.18;    // +18% temporary top speed surge

      var debugOptions = {
        showHitboxes: false
      };

      var COLLIDERS_VAZ07 = {
        body: [
          { lx: -1.72, ly: -0.10 },
          { lx: -1.70, ly: 0.28 },
          { lx: 0.0,   ly: -0.21 },
          { lx: 1.72,  ly: -0.10 },
          { lx: 1.70,  ly: 0.22 }
        ],
        roof: [
          { lx: -0.78, ly: 0.74 },
          { lx: -0.16, ly: 0.79 },
          { lx: 0.48,  ly: 0.74 }
        ]
      };

      var COLLIDERS_NIVA4X4 = {
        body: [
          { lx: -1.52, ly: -0.08 },
          { lx: -1.48, ly: 0.34 },
          { lx: 0.0,   ly: -0.20 },
          { lx: 1.54,  ly: -0.08 },
          { lx: 1.52,  ly: 0.28 }
        ],
        roof: [
          { lx: -1.16, ly: 0.84 },
          { lx: -0.22, ly: 0.87 },
          { lx: 0.48,  ly: 0.83 }
        ]
      };

      function getActiveColliders() {
        return activeConfig.vehicleId === 'niva4x4' ? COLLIDERS_NIVA4X4 : COLLIDERS_VAZ07;
      }

      // =========================================================================
      // 6. POOLED PARTICLES (DUST + GOLDEN TURBO EXHAUST), POPUPS & PICKUPS
      // =========================================================================
      var MAX_DUST = 48;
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
          isGold: false
        });
      }
      var dustCursor = 0;

      function spawnParticle(x, y, vx, vy, radius, isGold) {
        var p = dustPool[dustCursor];
        dustCursor = (dustCursor + 1) % MAX_DUST;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = 0;
        p.maxLife = isGold ? (0.20 + Math.random() * 0.18) : (0.28 + Math.random() * 0.24);
        p.r = radius;
        p.isGold = !!isGold;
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

      // Wind streak pool for Bakı Bulvarı (Xəzri)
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
        phase: 'CALM', // 'CALM' | 'WARNING' | 'GUST'
        timer: 6.5,
        strength: 0    // smoothly interpolated 0..-1 (headwind right-to-left)
      };

      // Procedural pickups: Fuel Canisters (135-165m), Armudu Tea Turbo (220-280m), Coins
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
        // 1. Red Fuel Canisters spaced every ~135 - 165m (Phase 3A tension tuning)
        while (nextFuelX <= aheadX) {
          var fx = nextFuelX;
          var fy = terrainSafePeak(fx, 0.36) + 0.48;
          fuelCanisters.push({
            x: fx,
            y: fy,
            collected: false,
            phase: fuelSpawnIndex * 1.3
          });
          fuelSpawnIndex++;
          nextFuelX += 135 + hash01(fuelSpawnIndex * 19.7) * 30;
        }

        // 2. Signature "Armudu Stəkan" Çay Turbo pickups every ~220 - 280m
        while (nextArmuduX <= aheadX) {
          var ax = nextArmuduX;
          // Avoid overlapping directly with any fuel canister
          for (var fCheck = 0; fCheck < fuelCanisters.length; fCheck++) {
            if (Math.abs(fuelCanisters[fCheck].x - ax) < 10.0) {
              ax += 12.0;
            }
          }
          var ay = terrainSafePeak(ax, 0.35) + 0.62;
          armuduPickups.push({
            x: ax,
            y: ay,
            collected: false,
            phase: armuduSpawnIndex * 1.7
          });
          armuduSpawnIndex++;
          nextArmuduX += 220 + hash01(armuduSpawnIndex * 29.3) * 60;
        }

        // 3. Golden Coin Arcs (STRICTLY above terrainHeight(cx) + clearance, NEVER underground!)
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
                ? Math.sin(normT * Math.PI) * clamp(crestLift * 1.9, 0.45, 1.75)
                : 0.10 * Math.sin(normT * Math.PI);

              // Guaranteed safe clearance strictly ABOVE terrainHeight(cx) & local slope neighbors
              var minClearance = 0.64;
              var safeGroundY = terrainSafePeak(cx, 0.36);
              var cy = Math.max(terrainHeight(cx) + minClearance, safeGroundY + minClearance) + arcLift;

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
        while (armuduPickups.length > 0 && armuduPickups[0].x < minKeepX) {
          armuduPickups.shift();
        }
        while (coins.length > 0 && coins[0].x < minKeepX) {
          coins.shift();
        }
      }

      // =========================================================================
      // 7. VEHICLE SIMULATION STATE & RESET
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
            brakeShare: 0.42,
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
            brakeShare: 0.58,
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
      // 8. DETERMINISTIC PHYSICS, TURBO, XƏZRİ WIND & GAMEPLAY LOOP
      // =========================================================================
      function triggerGameOver(reason) {
        if (vehicle.gameOver) return;
        vehicle.gameOver = true;
        vehicle.gameOverReason = reason;
        vehicle.turboTimer = 0;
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

            // Hard suspension compression stop (prevents fender clipping on heavy valley hits)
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

            var compression = strutMax - newLen;
            var bumpStopBoost = 0;
            if (newLen < strutMin + 0.045) {
              var deep = (strutMin + 0.045 - newLen) / 0.045;
              bumpStopBoost = 44000 * deep * deep;
            }

            var vNormal = vMountX * nx + vMountY * ny;
            var damperC = vNormal < 0 ? st.damperBump : st.damperRebound;
            var fNormal = Math.max(0, st.springK * compression + bumpStopBoost - damperC * vNormal);
            fNormal = Math.min(fNormal, 95000);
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

            var fTangent = 0;
            var gripLimit = st.gripBase + fNormal * st.gripNormalFactor;

            if (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') {
              fTangent = -clamp(vTangent * 1800, -gripLimit, gripLimit);
            } else if ((activeThrottle > 0 || turboActive) && activeBrake === 0) {
              var effThrottle = Math.max(activeThrottle, turboActive ? 0.85 : 0);
              var maxSpd = st.maxForwardSpeed * speedMul;
              var normSpd = vTangent / maxSpd;
              var speedHeadroom = normSpd < 0.58
                ? 1.0
                : clamp((1.0 - normSpd) / 0.42, -0.22, 1.0);
              var rawDrive = st.enginePeakForce * powerMul * w.driveShare * effThrottle * speedHeadroom;
              fTangent = clamp(rawDrive, -gripLimit, gripLimit);

              // Rear-axle drivetrain reaction torque (strong on RWD 07, planted on AWD Niva)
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

            totalFx += fTangent * tx;
            totalFy += fTangent * ty;

            var pitchArm = fTangent >= 0 ? st.drivePitchArm : st.brakePitchArm;
            totalTorque += fTangent * pitchArm;

            var slipBonus = (activeThrottle > 0 && w.driveShare >= 0.45 && vTangent < 5.5) ? 6.2 : 0;
            w.spin = (vTangent / wheelR) + slipBonus;
            w.rotation += w.spin * h;

            if (
              !vehicle.gameOver &&
              ((w.driveShare >= 0.45 && activeThrottle > 0 && vTangent < 8.5 && Math.random() < 0.32) ||
                (fNormal > 32000 && Math.random() < 0.42))
            ) {
              spawnParticle(
                w.contactX - tx * 0.15,
                w.contactY + ny * 0.08,
                -tx * (1.5 + Math.random() * 2.4) + (Math.random() - 0.5) * 0.8,
                ny * (0.7 + Math.random() * 1.4),
                0.11 + Math.random() * 0.13,
                false
              );
            }
          }
        }

        // Xəzri Caspian Headwind Gust Physics (Bakı Bulvarı map)
        if (activeConfig.hasXezriWind && windState.strength < -0.02) {
          var airWindMul = groundedCount === 0 ? 1.65 : (groundedCount === 1 ? 1.25 : 1.0);
          var windForceX = windState.strength * 3400 * airWindMul;
          totalFx += windForceX;
          // Subtle aerodynamic nose-up moment when fighting headwind mid-air
          if (groundedCount === 0) {
            totalTorque += (-windState.strength) * 980;
          }
        }

        // Mid-Air Pitch Control (QAZ = backflip, ƏYLƏC = frontflip)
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

        // Semi-implicit Euler integration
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

        // Chassis perimeter scrape contacts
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

        // Roof / driver head crash sensors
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

        // Advance visual wind streaks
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

        // Update floating text popups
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

        // 2. Armudu Çay Turbo countdown + warm golden exhaust trail
        if (vehicle.turboTimer > 0) {
          vehicle.turboTimer = Math.max(0, vehicle.turboTimer - dt);
          if (Math.random() < 0.72) {
            var pipeLx = activeConfig.vehicleId === 'niva4x4' ? -1.56 : -1.78;
            var pipeLy = -0.10;
            var exX = vehicle.x + pipeLx * cosA - pipeLy * sinA;
            var exY = vehicle.y + pipeLx * sinA + pipeLy * cosA;
            spawnParticle(
              exX,
              exY,
              vehicle.vx * 0.25 - cosA * (5.2 + Math.random() * 2.5),
              vehicle.vy * 0.25 - sinA * (5.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 0.9,
              0.12 + Math.random() * 0.12,
              true
            );
          }
        }

        // 3. Procedural pickup generation & pruning
        ensureWorldPickups(camera.x + 85);
        pruneBehindCamera(camera.x - 45);

        var w0 = vehicle.wheels[0];
        var w1 = vehicle.wheels[1];

        // Collect Fuel Canisters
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

        // Collect Armudu Çay Turbo Pickups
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

        // Collect Coins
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

        // 4. Fuel Drain (scaled by Çən upgrade in activeConfig.stats)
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

        // 5. Stunt Detection (Phase 3A tuned thresholds: HAVA! 0.85s, TƏKƏR! 1.0s, SALTO! 360°)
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

        // Sustained Wheelie: TƏKƏR! +250 at 1.0s+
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
            if (!p.isGold) {
              p.vy -= 2.2 * dt;
            }
            p.r += (p.isGold ? 0.55 : 0.35) * dt;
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

        // Subtle camera shake during Armudu Çay Turbo boost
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
      // 9. BAKU MAPS PARALLAX & LANDMARK RENDERERS (WIDE ~2.8x SCREEN PERIOD)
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

      /**
       * Iconic Baku Maiden Tower (Qız Qalası): cylindrical stone drum + lateral buttress.
       */
      function drawMaidenTower(ox, baseY, isDaytime) {
        var towerW = 34;
        var towerH = 62;
        ctx.fillStyle = isDaytime ? '#988875' : '#1b2032';
        // Main cylindrical shaft
        ctx.fillRect(ox - towerW * 0.5, baseY - towerH, towerW, towerH);
        // Characteristic projecting east buttress
        ctx.beginPath();
        ctx.moveTo(ox + towerW * 0.5 - 2, baseY - towerH + 3);
        ctx.lineTo(ox + towerW * 0.5 + 14, baseY - towerH + 7);
        ctx.lineTo(ox + towerW * 0.5 + 12, baseY);
        ctx.lineTo(ox + towerW * 0.5 - 2, baseY);
        ctx.closePath();
        ctx.fill();

        // Subtle horizontal masonry ribs (Qız Qalası signature bands)
        ctx.strokeStyle = isDaytime ? 'rgba(242, 232, 214, 0.35)' : 'rgba(255, 200, 138, 0.16)';
        ctx.lineWidth = 1.4;
        for (var r = 1; r <= 5; r++) {
          var ry = baseY - r * 10;
          ctx.beginPath();
          ctx.moveTo(ox - towerW * 0.5, ry);
          ctx.lineTo(ox + towerW * 0.5 + 11, ry);
          ctx.stroke();
        }

        // Top crenellated parapet
        ctx.fillStyle = isDaytime ? '#827362' : '#141928';
        ctx.fillRect(ox - towerW * 0.5 - 2, baseY - towerH - 4, towerW + 4, 4);
      }

      /**
       * Baku Eye Ferris Wheel (Dənizkənarı Milli Park) for daytime Bakı Bulvarı map.
       */
      function drawBakuEyeWheel(cx, baseY, radius) {
        var hubY = baseY - radius - 14;
        // A-frame legs
        ctx.strokeStyle = '#5f7d9e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.45, baseY);
        ctx.lineTo(cx, hubY);
        ctx.lineTo(cx + radius * 0.45, baseY);
        ctx.stroke();

        // Outer rim
        ctx.strokeStyle = '#7ea3c7';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, hubY, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Slowly rotating spokes + cabins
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
        // 1. Rich Baku Twilight / Sunset Sky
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

        // 2. Far Caspian Sea Horizon & Open Water Shimmer
        var seaTopY = viewH * 0.71;
        ctx.fillStyle = '#132238';
        ctx.fillRect(0, seaTopY, viewW, viewH - seaTopY);

        var farSpan = Math.max(1800, viewW * 2.4);
        var farShift = -((camera.x * 0.025 * ppm) % farSpan);
        if (farShift > 0) farShift -= farSpan;
        ctx.fillStyle = '#1b2840';
        for (var ft = -1; ft <= 1; ft++) {
          var fx = farShift + ft * farSpan;
          ctx.beginPath();
          ctx.moveTo(fx, seaTopY + 2);
          ctx.quadraticCurveTo(fx + farSpan * 0.18, seaTopY - 15, fx + farSpan * 0.36, seaTopY + 2);
          ctx.lineTo(fx + farSpan * 0.68, seaTopY + 2);
          ctx.quadraticCurveTo(fx + farSpan * 0.84, seaTopY - 10, fx + farSpan, seaTopY + 2);
          ctx.closePath();
          ctx.fill();
        }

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

        // 3. WIDE MID LAYER (~2.8x screen width): TV Tower -> open bay -> Flame Towers -> open sea -> Maiden Tower (Qız Qalası)
        var midSpan = Math.max(2250, Math.round(viewW * 2.85));
        var midShift = -((camera.x * 0.09 * ppm) % midSpan);
        if (midShift > 0) midShift -= midSpan;
        var ridgeBaseY = viewH * 0.76;

        for (var mt = -1; mt <= 1; mt++) {
          var mx = midShift + mt * midSpan;

          // Long Baku Bay ridge with open Caspian horizon breaks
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

          // Landmark 1 (~11%): Baku TV Tower on highland ridge
          drawTvTower(mx + midSpan * 0.11, ridgeBaseY - 34, 134, worldClockSec, false);

          // Landmark 2 (~46%): Trio of Flame Towers (Alov Qüllələri) — never duplicated side-by-side!
          var flameX = mx + midSpan * 0.46;
          drawFlameTower(flameX - 42, ridgeBaseY - 16, 32, 126, worldClockSec, false);
          drawFlameTower(flameX - 2,  ridgeBaseY - 16, 36, 150, worldClockSec + 1.1, false);
          drawFlameTower(flameX + 38, ridgeBaseY - 16, 30, 112, worldClockSec + 2.2, false);

          // Landmark 3 (~80%): Maiden Tower (Qız Qalası) + Old City ramparts
          var maidenX = mx + midSpan * 0.80;
          drawMaidenTower(maidenX, ridgeBaseY - 12, false);
          ctx.fillStyle = '#141a2b';
          ctx.fillRect(maidenX - 78, ridgeBaseY - 36, 34, 24);
          ctx.fillRect(maidenX + 42, ridgeBaseY - 32, 42, 22);

          // Subtle boulevard lights along bayfront
          ctx.fillStyle = 'rgba(255, 198, 112, 0.34)';
          for (var bl = 0; bl < 14; bl++) {
            ctx.fillRect(mx + midSpan * (0.05 + bl * 0.068), ridgeBaseY - 6 + (bl % 2) * 3, 3, 2);
          }
        }
      }

      function drawBulvarBackdrop(ppm) {
        // 1. Crisp Daytime Caspian Seafront Sky
        var skyGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.82);
        skyGrad.addColorStop(0.0,  '#2474cc'); // Clear Baku azure
        skyGrad.addColorStop(0.48, '#5eaee8'); // Bright sea breeze blue
        skyGrad.addColorStop(0.84, '#b8e2fa'); // Horizon mist
        skyGrad.addColorStop(1.0,  '#dff3ff');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        // Warm Caspian Sun + soft cloud puffs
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

        // Soft drifting daytime clouds (accelerated slightly by Xəzri gusts!)
        var cloudSpan = Math.max(1200, viewW * 1.6);
        var cloudShift = -((camera.x * 0.04 * ppm + worldClockSec * (windState.phase === 'GUST' ? 42 : 10)) % cloudSpan);
        if (cloudShift > 0) cloudShift -= cloudSpan;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        for (var ct = -1; ct <= 1; ct++) {
          var cx = cloudShift + ct * cloudSpan;
          ctx.beginPath();
          ctx.ellipse(cx + 180, viewH * 0.18, 56, 15, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 215, viewH * 0.16, 40, 14, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 640, viewH * 0.25, 68, 16, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 980, viewH * 0.15, 52, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Sparkling Daytime Caspian Sea
        var seaTopY = viewH * 0.67;
        var seaGrad = ctx.createLinearGradient(0, seaTopY, 0, viewH);
        seaGrad.addColorStop(0, '#1e7fb8');
        seaGrad.addColorStop(0.5, '#156294');
        seaGrad.addColorStop(1, '#0e456b');
        ctx.fillStyle = seaGrad;
        ctx.fillRect(0, seaTopY, viewW, viewH - seaTopY);

        // Sparkling sea wave glints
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

        // 3. WIDE MID LAYER (~2.85x screen width): Baku Eye -> Open Caspian -> Flame Towers -> Open Sea -> Maiden Tower
        var midSpan = Math.max(2250, Math.round(viewW * 2.85));
        var midShift = -((camera.x * 0.085 * ppm) % midSpan);
        if (midShift > 0) midShift -= midSpan;
        var shoreY = seaTopY + 6;

        for (var mt = -1; mt <= 1; mt++) {
          var mx = midShift + mt * midSpan;

          // Subtle coastal promenade embankment strip
          ctx.fillStyle = '#97a7ba';
          ctx.fillRect(mx - 20, shoreY - 4, midSpan + 40, 12);

          // Landmark 1 (~14%): Baku Eye Ferris Wheel
          drawBakuEyeWheel(mx + midSpan * 0.14, shoreY, 54);

          // Landmark 2 (~47%): Daytime Silver-Blue Flame Towers on distant hill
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

          // Landmark 3 (~80%): Maiden Tower (Qız Qalası) + Baku TV Tower far behind
          var qzX = mx + midSpan * 0.80;
          drawTvTower(qzX - 90, shoreY - 6, 110, worldClockSec, true);
          drawMaidenTower(qzX, shoreY, true);
        }
      }

      function drawNearMapProps(ppm, leftWorld, rightWorld) {
        var isBulvar = activeConfig.mapId === 'baku_bulvar';

        if (!isBulvar) {
          // Dağüstü Park: Cypresses, Eldar Pines & twilight wrought-iron streetlights
          var treeStep = 14;
          var firstTree = Math.floor(leftWorld / treeStep) * treeStep;

          for (var tx = firstTree; tx <= rightWorld; tx += treeStep) {
            var seed = hash01(tx * 3.17);
            if (seed < 0.24) continue;
            var wx = tx + (seed - 0.5) * 5.5;
            var wy = terrainHeight(wx);
            var sx = worldToScreenX(wx, ppm);
            var sy = worldToScreenY(wy, ppm);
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
              ctx.beginPath();
              ctx.ellipse(sx - scaleH * 0.10, sy - scaleH * 0.60, scaleH * 0.24, scaleH * 0.12, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          var lampStep = 45;
          var firstLamp = Math.max(15, Math.ceil(leftWorld / lampStep) * lampStep);
          for (var lxWorld = firstLamp; lxWorld <= rightWorld; lxWorld += lampStep) {
            if (lxWorld % 100 === 0) continue;
            var lyWorld = terrainHeight(lxWorld);
            var lsx = worldToScreenX(lxWorld, ppm);
            var lsy = worldToScreenY(lyWorld, ppm);
            var poleH = ppm * 2.25;

            ctx.strokeStyle = '#222a35';
            ctx.lineWidth = Math.max(2, ppm * 0.055);
            ctx.beginPath();
            ctx.moveTo(lsx, lsy + 5);
            ctx.lineTo(lsx, lsy - poleH);
            ctx.quadraticCurveTo(lsx, lsy - poleH - ppm * 0.26, lsx + ppm * 0.34, lsy - poleH - ppm * 0.18);
            ctx.stroke();

            var bulbX = lsx + ppm * 0.34;
            var bulbY = lsy - poleH - ppm * 0.14;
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
        } else {
          // Bakı Bulvarı (Xəzri): Swaying Caspian Boulevard palms & white stone seafront railing
          var windLean = windState.strength * 0.34; // Palms bend dynamically in Xəzri gusts!
          var palmStep = 18;
          var firstPalm = Math.floor(leftWorld / palmStep) * palmStep;

          for (var px = firstPalm; px <= rightWorld; px += palmStep) {
            var pSeed = hash01(px * 4.31);
            if (pSeed < 0.25) continue;
            var pwx = px + (pSeed - 0.5) * 6.0;
            var pwy = terrainHeight(pwx);
            var psx = worldToScreenX(pwx, ppm);
            var psy = worldToScreenY(pwy, ppm);
            var pH = (1.65 + hash01(px * 8.1) * 0.65) * ppm;
            var sway = (windLean + Math.sin(worldClockSec * 4.2 + px) * (0.04 + Math.abs(windLean) * 0.16)) * pH;
            var topX = psx + sway;
            var topY = psy - pH;

            // Curved palm trunk
            ctx.strokeStyle = '#6f5a46';
            ctx.lineWidth = Math.max(3, ppm * 0.10);
            ctx.beginPath();
            ctx.moveTo(psx, psy + 6);
            ctx.quadraticCurveTo(psx + sway * 0.35, psy - pH * 0.55, topX, topY);
            ctx.stroke();

            // Palm fronds bending with Xəzri wind
            ctx.strokeStyle = '#2d6a4f';
            ctx.lineWidth = Math.max(2.2, ppm * 0.075);
            for (var fr = -2; fr <= 2; fr++) {
              var angle = -Math.PI * 0.5 + fr * 0.52 + windLean * 0.7;
              var fLen = pH * 0.42;
              var endX = topX + Math.cos(angle) * fLen;
              var endY = topY + Math.sin(angle) * fLen * 0.65 + fLen * 0.25;
              ctx.beginPath();
              ctx.moveTo(topX, topY);
              ctx.quadraticCurveTo((topX + endX) * 0.5, topY - fLen * 0.22, endX, endY);
              ctx.stroke();
            }
          }

          // White seaside stone boulevard railing posts every 12m
          var railStep = 12;
          var firstRail = Math.floor(leftWorld / railStep) * railStep;
          ctx.strokeStyle = 'rgba(236, 243, 248, 0.75)';
          ctx.lineWidth = 2;
          for (var rx = firstRail; rx <= rightWorld; rx += railStep) {
            var rSx = worldToScreenX(rx, ppm);
            var rSy = worldToScreenY(terrainHeight(rx), ppm);
            ctx.beginPath();
            ctx.moveTo(rSx, rSy + 2);
            ctx.lineTo(rSx, rSy - ppm * 0.48);
            ctx.stroke();
          }
        }
      }

      function drawTerrainAndMarkers(ppm) {
        var isBulvar = activeConfig.mapId === 'baku_bulvar';
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 2.0;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 2.0;
        var sampleDx = Math.max(0.22, 3.0 / ppm);

        // 1. Near-layer trees & props behind road
        drawNearMapProps(ppm, leftWorld, rightWorld);

        // 2. Distance markers strictly BEHIND road & car — HIDING 0 m (starts at 100 m!)
        var firstTick = Math.max(25, Math.ceil(leftWorld / 25) * 25);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var mx = firstTick; mx <= rightWorld; mx += 25) {
          var my = terrainHeight(mx);
          var sx = worldToScreenX(mx, ppm);
          var sy = worldToScreenY(my, ppm);

          if (mx >= 100 && mx % 100 === 0) {
            var postH = Math.max(34, ppm * 1.15);
            var signW = 56;
            var signH = 22;

            ctx.strokeStyle = isBulvar ? '#607387' : '#8b949e';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 5);
            ctx.lineTo(sx, sy - postH);
            ctx.stroke();

            ctx.fillStyle = isBulvar ? '#18344f' : '#1e2532';
            ctx.strokeStyle = isBulvar ? '#79c0ff' : '#8da0b8';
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
            ctx.strokeStyle = isBulvar ? 'rgba(235, 245, 255, 0.55)' : 'rgba(205, 188, 170, 0.38)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 2);
            ctx.lineTo(sx, sy - bollardH);
            ctx.stroke();
          }
        }

        // 3. Subsoil polygon fill (Absheron limestone/earth vs Bulvar sandy coastal stone)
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
        if (isBulvar) {
          earthGrad.addColorStop(0, '#c2ad8d');
          earthGrad.addColorStop(0.45, '#9d8768');
          earthGrad.addColorStop(1, '#6b5b44');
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
        ctx.strokeStyle = isBulvar ? 'rgba(84, 68, 46, 0.22)' : 'rgba(18, 13, 11, 0.26)';
        ctx.lineWidth = 1.5;
        for (var stx = firstStrata; stx <= rightWorld; stx += strataStep) {
          var stScreenX = worldToScreenX(stx, ppm);
          var stTopY = worldToScreenY(terrainHeight(stx), ppm);
          ctx.beginPath();
          ctx.moveTo(stScreenX, stTopY + 10);
          ctx.lineTo(stScreenX - 18, viewH + 10);
          ctx.stroke();
        }

        var subStripPx = Math.max(7, ppm * 0.26);
        ctx.strokeStyle = isBulvar ? '#857c70' : '#38302d';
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

        // 4. Foreground road asphalt top strip
        var asphaltThick = Math.max(6, ppm * 0.21);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.strokeStyle = isBulvar ? '#363d47' : '#1f232b';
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

        ctx.strokeStyle = isBulvar ? '#d9e3ed' : '#a6968e';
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

      function drawArmuduGlass(sx, sy, ppm, phase) {
        var h = Math.max(22, 0.72 * ppm);
        var w = h * 0.62;

        // Warm glowing amber aura
        var glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, h * 1.15);
        glow.addColorStop(0, 'rgba(255, 200, 72, 0.52)');
        glow.addColorStop(0.6, 'rgba(255, 145, 38, 0.16)');
        glow.addColorStop(1, 'rgba(255, 145, 38, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sx, sy, h * 1.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(sx, sy);

        // Animated rising tea steam wisps
        ctx.strokeStyle = 'rgba(255, 248, 225, 0.72)';
        ctx.lineWidth = 1.5;
        for (var st = -1; st <= 1; st += 2) {
          var sway = Math.sin(worldClockSec * 5 + phase + st) * 3;
          ctx.beginPath();
          ctx.moveTo(st * w * 0.16, -h * 0.54);
          ctx.quadraticCurveTo(st * w * 0.16 + sway, -h * 0.74, st * w * 0.12 - sway * 0.5, -h * 0.94);
          ctx.stroke();
        }

        // White porcelain saucer
        ctx.fillStyle = '#edf2f7';
        ctx.strokeStyle = '#9aa5b4';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, h * 0.44, w * 0.68, h * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Iconic pear-shaped Armudu silhouette (pinched waist, flared lip)
        ctx.beginPath();
        ctx.moveTo(-w * 0.30, h * 0.40);
        ctx.bezierCurveTo(-w * 0.56, h * 0.18, -w * 0.22, -h * 0.08, -w * 0.40, -h * 0.44);
        ctx.lineTo(w * 0.40, -h * 0.44);
        ctx.bezierCurveTo(w * 0.22, -h * 0.08, w * 0.56, h * 0.18, w * 0.30, h * 0.40);
        ctx.closePath();

        // Rich Baku crimson-amber tea gradient fill
        var teaGrad = ctx.createLinearGradient(0, -h * 0.44, 0, h * 0.40);
        teaGrad.addColorStop(0.0, 'rgba(255, 245, 224, 0.55)');
        teaGrad.addColorStop(0.24, '#e67e22');
        teaGrad.addColorStop(0.65, '#b83214');
        teaGrad.addColorStop(1.0, '#6e1608');
        ctx.fillStyle = teaGrad;
        ctx.fill();

        // Crisp crystal glass highlight & rim
        ctx.strokeStyle = '#fff3d1';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-w * 0.18, -h * 0.30);
        ctx.quadraticCurveTo(-w * 0.10, 0, -w * 0.22, h * 0.26);
        ctx.stroke();

        ctx.restore();
      }

      function drawPickups(ppm) {
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 2.0;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 2.0;

        // 1. Golden Coins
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

        // 2. Red Fuel Canisters
        for (var f = 0; f < fuelCanisters.length; f++) {
          var can = fuelCanisters[f];
          if (can.collected || can.x < leftWorld || can.x > rightWorld) continue;

          var fBob = Math.sin(worldClockSec * 3.2 + can.phase) * 0.06;
          var fsx = worldToScreenX(can.x, ppm);
          var fsy = worldToScreenY(can.y + fBob, ppm);
          var cw = Math.max(16, 0.54 * ppm);
          var ch = Math.max(20, 0.66 * ppm);

          var canGlow = ctx.createRadialGradient(fsx, fsy, 2, fsx, fsy, ch * 1.15);
          canGlow.addColorStop(0, 'rgba(255, 82, 82, 0.34)');
          canGlow.addColorStop(1, 'rgba(255, 82, 82, 0)');
          ctx.fillStyle = canGlow;
          ctx.beginPath();
          ctx.arc(fsx, fsy, ch * 1.15, 0, Math.PI * 2);
          ctx.fill();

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

        // 3. Signature "Armudu Stəkan" Çay Turbo Pickups
        for (var a = 0; a < armuduPickups.length; a++) {
          var tea = armuduPickups[a];
          if (tea.collected || tea.x < leftWorld || tea.x > rightWorld) continue;
          var tBob = Math.sin(worldClockSec * 3.6 + tea.phase) * 0.07;
          drawArmuduGlass(
            worldToScreenX(tea.x, ppm),
            worldToScreenY(tea.y + tBob, ppm),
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
          if (p.isGold) {
            ctx.fillStyle = 'rgba(255, 200, 68, ' + (lifeFrac * 0.72).toFixed(3) + ')';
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
        var wheelR = activeConfig.stats.wheelRadius;
        var isNiva = activeConfig.vehicleId === 'niva4x4';
        var cx = worldToScreenX(w.wx, ppm);
        var cy = worldToScreenY(w.wy, ppm);
        var rPx = wheelR * ppm;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(w.rotation);

        ctx.fillStyle = '#15181d';
        ctx.strokeStyle = isNiva ? '#464e5a' : '#383f4a';
        ctx.lineWidth = Math.max(1.5, ppm * 0.045);
        ctx.beginPath();
        ctx.arc(0, 0, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Deep-lug mud treads on Niva 4x4 vs classic street treads on 07
        var lugCount = isNiva ? 10 : 8;
        ctx.strokeStyle = isNiva ? '#5c6675' : '#4c5461';
        ctx.lineWidth = Math.max(1.5, ppm * (isNiva ? 0.058 : 0.042));
        for (var t = 0; t < lugCount; t++) {
          var ang = (t * Math.PI * 2) / lugCount;
          var cosT = Math.cos(ang);
          var sinT = Math.sin(ang);
          ctx.beginPath();
          ctx.moveTo(cosT * rPx * 0.80, sinT * rPx * 0.80);
          ctx.lineTo(cosT * rPx * 1.01, sinT * rPx * 1.01);
          ctx.stroke();
        }

        var rimR = rPx * (isNiva ? 0.50 : 0.57);
        ctx.fillStyle = isNiva ? '#b8c3cf' : '#cdd5df';
        ctx.strokeStyle = '#5d6673';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, rimR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#313842';
        ctx.lineWidth = Math.max(1.6, ppm * 0.044);
        ctx.beginPath();
        ctx.moveTo(-rimR * 0.82, 0);
        ctx.lineTo(rimR * 0.82, 0);
        ctx.moveTo(0, -rimR * 0.82);
        ctx.lineTo(0, rimR * 0.82);
        ctx.stroke();

        ctx.fillStyle = '#1d222a';
        ctx.beginPath();
        ctx.arc(0, 0, rimR * 0.30, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      function drawVaz07Body(ppm, lx, ly) {
        var isDaytime = activeConfig.mapId === 'baku_bulvar';

        // Soft headlight beam (stronger in twilight Dağüstü Park)
        if (!vehicle.gameOver || vehicle.gameOverReason !== 'CRASH') {
          var beamAlpha = isDaytime ? 0.11 : 0.32;
          var beamGrad = ctx.createLinearGradient(lx(1.74), ly(0.12), lx(6.3), ly(-0.25));
          beamGrad.addColorStop(0, 'rgba(255, 232, 166, ' + beamAlpha + ')');
          beamGrad.addColorStop(0.55, 'rgba(255, 222, 140, ' + (beamAlpha * 0.35).toFixed(3) + ')');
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

        // Classic Boxy "07" Ivory/White Sedan Body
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

        // Trim lines & handles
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

        ctx.fillStyle = '#313844';
        ctx.fillRect(lx(-0.56), ly(0.16), ppm * 0.14, ppm * 0.035);
        ctx.fillRect(lx(0.08), ly(0.16), ppm * 0.14, ppm * 0.035);

        // Cabin windows + G-force bobbing driver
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
        ctx.fillRect(lx(headX + 0.02), ly(headY + 0.05), ppm * 0.13, ppm * 0.03);

        ctx.strokeStyle = '#e8edf3';
        ctx.lineWidth = Math.max(2, ppm * 0.06);
        ctx.beginPath();
        ctx.moveTo(lx(-0.22), ly(0.31));
        ctx.lineTo(lx(-0.24), ly(0.70));
        ctx.stroke();

        // Grille, headlight, bumpers & reactive brake lamps
        ctx.fillStyle = '#1b2028';
        ctx.fillRect(lx(1.70), ly(0.06), ppm * 0.06, ppm * 0.16);
        ctx.fillStyle = '#fff0b8';
        ctx.fillRect(lx(1.67), ly(0.09), ppm * 0.08, ppm * 0.12);

        ctx.fillStyle = '#232830';
        ctx.fillRect(lx(1.65), ly(-0.04), ppm * 0.16, ppm * 0.10);
        ctx.fillRect(lx(-1.81), ly(-0.03), ppm * 0.16, ppm * 0.10);
        ctx.fillStyle = '#dce3ec';
        ctx.fillRect(lx(1.67), ly(-0.01), ppm * 0.14, ppm * 0.03);
        ctx.fillRect(lx(-1.80), ly(0.00), ppm * 0.14, ppm * 0.03);

        var brakingNow = controls.brake > 0 && !vehicle.gameOver;
        ctx.fillStyle = '#e09132';
        ctx.fillRect(lx(-1.74), ly(0.22), ppm * 0.07, ppm * 0.05);
        ctx.fillStyle = brakingNow ? '#ff3326' : '#962824';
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

        // Clean dark wheel-well cutouts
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
      }

      /**
       * Distinct boxy Lada Niva 4x4 SUV silhouette (Dağ Nivası 4x4).
       */
      function drawNiva4x4Body(ppm, lx, ly) {
        var isDaytime = activeConfig.mapId === 'baku_bulvar';

        if (!vehicle.gameOver || vehicle.gameOverReason !== 'CRASH') {
          var beamAlpha = isDaytime ? 0.11 : 0.34;
          var beamGrad = ctx.createLinearGradient(lx(1.56), ly(0.16), lx(6.1), ly(-0.20));
          beamGrad.addColorStop(0, 'rgba(255, 232, 166, ' + beamAlpha + ')');
          beamGrad.addColorStop(0.55, 'rgba(255, 222, 140, ' + (beamAlpha * 0.35).toFixed(3) + ')');
          beamGrad.addColorStop(1, 'rgba(255, 215, 125, 0)');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(lx(1.56), ly(0.24));
          ctx.lineTo(lx(6.1), ly(0.88));
          ctx.lineTo(lx(6.1), ly(-0.90));
          ctx.lineTo(lx(1.56), ly(0.06));
          ctx.closePath();
          ctx.fill();
        }

        // Expedition Roof Rack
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

        // Boxy 3-door Highland Olive-Green Niva 4x4 Body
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
        ctx.moveTo(lx(-1.52), ly(-0.12)); // Rear lower corner
        ctx.lineTo(lx(-0.52), ly(-0.20)); // Rear sill
        ctx.lineTo(lx(0.54),  ly(-0.20)); // Short SUV rocker sill
        ctx.lineTo(lx(1.54),  ly(-0.12)); // Front skid chin
        ctx.lineTo(lx(1.56),  ly(0.30));  // Steep Niva front nose
        ctx.lineTo(lx(0.76),  ly(0.37));  // Flat chunky hood
        ctx.lineTo(lx(0.46),  ly(0.84));  // Steep A-pillar
        ctx.lineTo(lx(-1.18), ly(0.84));  // Long boxy SUV roof
        ctx.lineTo(lx(-1.50), ly(0.34));  // Slanted classic Niva hatchback rear
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Classic Niva rear air-vent grille on C-pillar + black door trim
        ctx.strokeStyle = '#20262a';
        ctx.lineWidth = Math.max(2.4, ppm * 0.06);
        ctx.beginPath();
        ctx.moveTo(lx(-1.44), ly(0.06));
        ctx.lineTo(lx(1.48), ly(0.06));
        ctx.stroke();

        // Tinted SUV cabin windows (front + long rear quarter glass)
        ctx.fillStyle = '#182028';
        ctx.beginPath();
        ctx.moveTo(lx(-1.32), ly(0.40));
        ctx.lineTo(lx(0.66),  ly(0.39));
        ctx.lineTo(lx(0.42),  ly(0.78));
        ctx.lineTo(lx(-1.12), ly(0.78));
        ctx.closePath();
        ctx.fill();

        // G-force bobbing driver inside Niva cabin
        var headX = -0.02 + vehicle.headBobX;
        var headY = 0.61 + vehicle.headBobY;
        ctx.fillStyle = '#2f3947';
        ctx.fillRect(lx(-0.15 + vehicle.headBobX * 0.35), ly(0.51), ppm * 0.23, ppm * 0.12);

        ctx.fillStyle = (vehicle.gameOver && vehicle.gameOverReason === 'CRASH') ? '#e5534b' : '#d6b49c';
        ctx.beginPath();
        ctx.arc(lx(headX), ly(headY), ppm * 0.112, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e242c';
        ctx.beginPath();
        ctx.arc(lx(headX - 0.01), ly(headY + 0.03), ppm * 0.114, Math.PI * 1.05, -0.05 * Math.PI, false);
        ctx.fill();

        // Sturdy SUV B-pillar and C-pillar
        ctx.strokeStyle = '#486b50';
        ctx.lineWidth = Math.max(2.4, ppm * 0.075);
        ctx.beginPath();
        ctx.moveTo(lx(-0.34), ly(0.38));
        ctx.lineTo(lx(-0.36), ly(0.79));
        ctx.moveTo(lx(-1.02), ly(0.39));
        ctx.lineTo(lx(-1.08), ly(0.79));
        ctx.stroke();

        // Iconic Niva round headlight + upper eyebrow amber turn signal
        ctx.fillStyle = '#f5a623';
        ctx.fillRect(lx(1.42), ly(0.28), ppm * 0.14, ppm * 0.05);
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.arc(lx(1.54), ly(0.17), ppm * 0.08, 0, Math.PI * 2);
        ctx.fill();

        // Heavy-duty black off-road bumpers
        ctx.fillStyle = '#1c2026';
        ctx.fillRect(lx(1.48), ly(-0.04), ppm * 0.18, ppm * 0.11);
        ctx.fillRect(lx(-1.64), ly(-0.03), ppm * 0.18, ppm * 0.11);

        // Reactive Niva brake taillight
        var brakingNow = controls.brake > 0 && !vehicle.gameOver;
        ctx.fillStyle = brakingNow ? '#ff3326' : '#962824';
        ctx.fillRect(lx(-1.54), ly(0.14), ppm * 0.08, ppm * 0.14);
        if (brakingNow) {
          var tailGlow = ctx.createRadialGradient(lx(-1.55), ly(0.20), 1, lx(-1.55), ly(0.20), ppm * 0.42);
          tailGlow.addColorStop(0, 'rgba(255, 56, 43, 0.52)');
          tailGlow.addColorStop(1, 'rgba(255, 56, 43, 0)');
          ctx.fillStyle = tailGlow;
          ctx.beginPath();
          ctx.arc(lx(-1.55), ly(0.20), ppm * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }

        // Flared off-road dark wheel-well cutouts (taller arch for 0.42m tires)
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

          ctx.beginPath();
          ctx.arc(acx, acy, archR, Math.PI * 1.03, -0.03 * Math.PI, false);
          ctx.strokeStyle = '#1c2026';
          ctx.lineWidth = Math.max(3.2, ppm * 0.09);
          ctx.stroke();
        }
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

        if (activeConfig.vehicleId === 'niva4x4') {
          drawNiva4x4Body(ppm, lx, ly);
        } else {
          drawVaz07Body(ppm, lx, ly);
        }

        // Subtle golden turbo aura around vehicle body when ÇAY TURBO! is active
        if (vehicle.turboTimer > 0 && !vehicle.gameOver) {
          ctx.strokeStyle = 'rgba(255, 206, 74, 0.55)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(0, ly(0.24), ppm * 1.82, ppm * 0.68, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Optional debug hitbox overlay (hidden by default)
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

        // Suspension coilovers tucked inside dark wheel wells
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
        if (activeConfig.mapId === 'baku_bulvar') {
          drawBulvarBackdrop(ppm);
        } else {
          drawDagustuBackdrop(ppm);
        }
        drawTerrainAndMarkers(ppm);
        drawPickups(ppm);
        drawParticles(ppm);
        drawVehicle(ppm);
        drawXezriWindStreaks();
        drawFloatingPopups(ppm);
      }

      // =========================================================================
      // 10. 120 FPS FIXED-TIMESTEP LOOP & 10 HZ HUD TELEMETRY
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

        renderScene();

        if (!externalPaused && nowMs - lastHudSendMs >= HUD_INTERVAL_MS) {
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
        if (document.hidden) pauseLoop();
        else resumeLoop();
      });

      canvas.addEventListener('contentvisibilityautostatechange', function (e) {
        if (e && e.skipped) pauseLoop();
        else resumeLoop();
      });

      // =========================================================================
      // 11. IMMEDIATE CONTROL & CONFIG BRIDGE
      // =========================================================================
      function applyConfigPayload(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        if (cfg.vehicleId === 'vaz07' || cfg.vehicleId === 'niva4x4') {
          activeConfig.vehicleId = cfg.vehicleId;
        }
        if (cfg.mapId === 'dagustu_park' || cfg.mapId === 'baku_bulvar') {
          activeConfig.mapId = cfg.mapId;
        }
        activeConfig.hasXezriWind = !!cfg.hasXezriWind;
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
          controls.throttle = throttleVal ? 1 : 0;
          controls.brake = brakeVal ? 1 : 0;
        },
        setThrottle: function (val) {
          controls.throttle = val ? 1 : 0;
        },
        setBrake: function (val) {
          controls.brake = val ? 1 : 0;
        },
        setPaused: function (paused) {
          externalPaused = !!paused;
          if (externalPaused) {
            controls.throttle = 0;
            controls.brake = 0;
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
        } else if (msg.type === 'CONFIGURE') {
          window.__YOXUS_BRIDGE__.configureAndRestart(msg.payload);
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
