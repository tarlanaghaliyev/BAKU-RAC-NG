/**
 * Self-contained, 100% offline HTML5 Canvas + custom 2D rigid-body & dual
 * spring-damper wheel suspension engine for "Yoxuş" (Phase 1 Greybox).
 *
 * ZERO external CDN links, fonts, images, or network calls.
 * Runs at a deterministic 1/60s fixed timestep (with 4 internal substeps and
 * clamped frame delta) inside react-native-webview in Expo Go.
 */

export const GAME_HTML = `<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover"
  />
  <title>Yoxuş — Greybox Physics</title>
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
      background-color: #1b1f24;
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
      // 2. REACT NATIVE <-> WEBVIEW BRIDGE (THROTTLED 10 HZ TELEMETRY)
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
      // 3. MATH HELPERS & PROCEDURAL ENDLESS BAKU HILL TERRAIN (y = f(x))
      // =========================================================================
      function clamp(v, min, max) {
        return v < min ? min : (v > max ? max : v);
      }

      function smoothstep(edge0, edge1, x) {
        var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
      }

      /**
       * Continuous C-infinity procedural heightfield in meters (y points UP).
       * - x < -8m: smooth backstop hill so vehicle cannot reverse infinitely
       * - 0m..150m: gentle rolling hills to feel RWD squat and spring-damper travel
       * - 150m+: progressive amplitude, steepness, ridges, and macro Baku "Yoxuş" climb
       */
      function terrainHeight(x) {
        // Gentle backstop berm behind the start zone
        var backstop = 0;
        if (x < -7.0) {
          var bx = -7.0 - x;
          backstop = Math.min(22.0, 0.16 * bx * bx);
        }

        // Smooth ramp-in from flat spawn pad around x = 0..10m
        var startBlend = smoothstep(7.0, 26.0, x);
        if (startBlend <= 0.0001) {
          return backstop;
        }

        // Progressive difficulty factor increasing cleanly with distance
        var prog = Math.max(0, (x - 135.0) / 720.0);
        var diff = Math.min(1.0, prog) + Math.max(0, prog - 1.0) * 0.24;

        // Layer 1: Long macro hills & valleys (wavelength ~85m - 140m)
        var amp1 = 1.25 + diff * 5.25;
        var wave1 = Math.sin(x * 0.064 - 0.35) * 0.65 + Math.cos(x * 0.039 + 0.85) * 0.35;

        // Layer 2: Primary hill-climb rollers (wavelength ~26m) with packet modulation
        var amp2 = 0.82 + diff * 3.35;
        var packet2 = 0.62 + 0.38 * Math.sin(x * 0.027 - 0.5);
        var wave2 = Math.sin(x * 0.238 - 0.8) * packet2;

        // Layer 3: Mid-frequency steep crests (wavelength ~13.5m, kicks in gradually after 85m)
        var ridgeBlend = smoothstep(85.0, 230.0, x);
        var amp3 = ridgeBlend * (0.34 + diff * 1.55);
        var wave3 = Math.cos(x * 0.455 + 1.15) * (0.55 + 0.45 * Math.sin(x * 0.079 + 0.3));

        // Layer 4: Suspension-testing rough patches (wavelength ~6.2m)
        var roughGate = Math.max(0, Math.sin(x * 0.049 + 1.9));
        var amp4 = smoothstep(40.0, 165.0, x) * roughGate * (0.09 + diff * 0.34);
        var wave4 = Math.sin(x * 1.01 + 0.4);

        // Overall Baku "Yoxuş" gradual ascent
        var macroClimb = smoothstep(25.0, 130.0, x) * Math.max(0, x - 25.0) * (0.016 + 0.014 * Math.min(1.2, diff));

        var rawY = amp1 * wave1 + amp2 * wave2 + amp3 * wave3 + amp4 * wave4 + macroClimb;
        // Shift baseline slightly so x = 7m blends seamlessly from y = 0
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

      // Reusable normal/contact scratch objects to keep GC at 0 bytes/frame
      var scratchNormal = { nx: 0, ny: 1, tx: 1, ty: 0, slope: 0 };
      var WHEEL_SAMPLE_FRACS = [-0.84, -0.58, -0.32, 0.0, 0.32, 0.58, 0.84];

      /**
       * Exact Minkowski circle-vs-heightfield contact solver:
       * Computes minimum valid center Y for a wheel of radius R at horizontal x
       * so the circular tire never clips into steep slopes, sharp crests, or ditches.
       */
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

        // Local 2-point refinement around bestOffset for sub-centimeter accuracy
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
      // 4. VEHICLE PARAMETERS (GREYBOX "07" RWD CHASSIS + DUAL SUSPENSION)
      // =========================================================================
      var FIXED_DT = 1 / 60;
      var SUBSTEPS = 4;
      var GRAVITY = 15.5; // Grounded, weighty Hill Climb Racing gravity (m/s^2)

      var CHASSIS_MASS = 1280;       // kg — planted sedan feel
      var CHASSIS_INERTIA = 1850;    // kg * m^2 — calm, predictable pitch response
      var WHEEL_RADIUS = 0.38;       // m

      // Tight "07" suspension strut travel limits (meters from upper mount inside wheel well)
      // mountY = +0.14 => rest wheel center at ly = -0.14 (tire tucks cleanly inside fender arch)
      //                 => max droop wheel center at ly = -0.22 (no detached "spider leg" look)
      var STRUT_MIN = 0.12;          // Full bump-stop compression (tire tucks deep into arch)
      var STRUT_REST = 0.25;         // Nominal static ride length (classic 07 stance)
      var STRUT_MAX = 0.36;          // Tight airborne droop limit

      // Tuned spring-damper constants (near-critical rebound kills pogo-bouncing)
      var SPRING_K = 90000;          // N/m per strut
      var DAMPER_BUMP = 8200;        // N*s/m (plush landing compression absorption)
      var DAMPER_REBOUND = 13800;    // N*s/m (strong rebound control — no pogo bounce)

      // Drivetrain & air control tuning (Stock Level-1 "07": punchy low-end, ~60 km/h top speed)
      var MAX_FORWARD_SPEED = 16.8;  // m/s (~60.5 km/h stock cap, headroom for future upgrades)
      var MAX_REVERSE_SPEED = 8.5;   // m/s (~31 km/h)
      var ENGINE_PEAK_FORCE = 21000; // N punchy low-end torque for climbing steep Baku hills
      var BRAKE_PEAK_FORCE = 17500;  // N firm braking force
      var REVERSE_PEAK_FORCE = 11200;// N reverse drive force
      var DRIVE_PITCH_ARM = 0.22;    // m subtle anti-squat lever arm for fun controllable squat
      var BRAKE_PITCH_ARM = 0.20;    // m subtle nose-dive lever arm on braking
      var AIR_PITCH_TORQUE = 3200;   // N*m smooth, controllable mid-air leveling torque
      var MAX_OMEGA = 2.9;           // rad/s clamped angular velocity (prevents wild flips)

      // Optional debug hitbox overlay toggle (hidden by default)
      var debugOptions = {
        showHitboxes: false
      };

      // Chassis undercarriage / bumper perimeter points (local coords relative to low CoM)
      var BODY_COLLIDERS = [
        { lx: -1.72, ly: -0.10 }, // Rear bumper lower
        { lx: -1.70, ly: 0.28 },  // Rear trunk corner
        { lx: 0.0,   ly: -0.21 }, // Center belly sill
        { lx: 1.72,  ly: -0.10 }, // Front bumper lower
        { lx: 1.70,  ly: 0.22 }   // Front hood nose
      ];

      // Cabin roof / driver head zone crash sensors (local coords)
      var ROOF_SENSORS = [
        { lx: -0.78, ly: 0.74 },  // Rear C-pillar roof corner
        { lx: -0.16, ly: 0.79 },  // Driver head roof apex
        { lx: 0.48,  ly: 0.74 }   // Front A-pillar windshield header
      ];

      // Pooled greybox dust particles (zero dynamic allocations)
      var MAX_DUST = 28;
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

      // =========================================================================
      // 5. SIMULATION STATE & INSTANT 0-LATENCY RESET
      // =========================================================================
      var vehicle = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        omega: 0,
        crashed: false,
        maxDistance: 0,
        frozenDistance: 0,
        frozenMaxDistance: 0,
        airborneFrames: 0,
        wheels: [
          {
            // Rear wheel (dominant drive axle) — mounted high inside wheel arch
            mountX: -1.16,
            mountY: 0.14,
            driveShare: 0.82,
            brakeShare: 0.42,
            strutLen: STRUT_REST,
            grounded: false,
            wx: -1.16,
            wy: 0.38,
            contactX: -1.16,
            contactY: 0,
            nx: 0,
            ny: 1,
            rotation: 0,
            spin: 0,
            loadRatio: 0
          },
          {
            // Front wheel (steering/stabilizing axle) — mounted high inside wheel arch
            mountX: 1.18,
            mountY: 0.14,
            driveShare: 0.18,
            brakeShare: 0.58,
            strutLen: STRUT_REST,
            grounded: false,
            wx: 1.18,
            wy: 0.38,
            contactX: 1.18,
            contactY: 0,
            nx: 0,
            ny: 1,
            rotation: 0,
            spin: 0,
            loadRatio: 0
          }
        ]
      };

      var camera = {
        x: 2.5,
        y: 1.2,
        lookX: 2.0,
        lookY: 0.85,
        zoom: 1.0
      };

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
        // mountY = +0.14, strutLen = STRUT_REST (0.25) => wheel center is 0.11m below CoM
        vehicle.y = ground0 + WHEEL_RADIUS + STRUT_REST - 0.14;
        vehicle.vx = 0;
        vehicle.vy = 0;
        vehicle.angle = 0;
        vehicle.omega = 0;
        vehicle.crashed = false;
        vehicle.maxDistance = 0;
        vehicle.frozenDistance = 0;
        vehicle.frozenMaxDistance = 0;
        vehicle.airborneFrames = 0;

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

        for (var d = 0; d < MAX_DUST; d++) {
          dustPool[d].active = false;
        }

        camera.lookX = 2.0;
        camera.lookY = 0.72;
        camera.x = vehicle.x + camera.lookX;
        camera.y = vehicle.y + camera.lookY;
        camera.zoom = 1.0;

        if (emitImmediateHud) {
          sendHudSnapshot();
        }
      }

      // =========================================================================
      // 6. DETERMINISTIC RIGID-BODY + SPRING-DAMPER PHYSICS STEP
      // =========================================================================
      function triggerCrash() {
        if (vehicle.crashed) return;
        vehicle.crashed = true;
        var dist = Math.max(0, Math.round(vehicle.x));
        var best = Math.max(dist, Math.round(vehicle.maxDistance));
        vehicle.maxDistance = Math.max(vehicle.maxDistance, vehicle.x);
        // Freeze reported distance immediately at the exact moment of crash
        vehicle.frozenDistance = dist;
        vehicle.frozenMaxDistance = best;
        sendToRN({
          type: 'CRASH',
          payload: {
            distance: dist,
            maxDistance: best
          }
        });
      }

      function stepSubPhysics(h) {
        var activeThrottle = vehicle.crashed ? 0 : controls.throttle;
        var activeBrake = vehicle.crashed ? 0 : controls.brake;

        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);

        // Strut axis in world space (points DOWN from chassis toward tires)
        var strutX = sinA;
        var strutY = -cosA;

        var totalFx = 0;
        var totalFy = -CHASSIS_MASS * GRAVITY;
        var totalTorque = 0;

        // Quadratic aerodynamic drag
        var speedSq = vehicle.vx * vehicle.vx + vehicle.vy * vehicle.vy;
        if (speedSq > 0.001) {
          var speedMag = Math.sqrt(speedSq);
          var dragCoef = 0.44;
          totalFx -= dragCoef * speedMag * vehicle.vx;
          totalFy -= dragCoef * speedMag * vehicle.vy;
        }

        var groundedCount = 0;

        // Process both suspension struts & tire contact patches
        for (var i = 0; i < 2; i++) {
          var w = vehicle.wheels[i];

          // Upper strut mount world coordinates & velocity
          var mountRelX = w.mountX * cosA - w.mountY * sinA;
          var mountRelY = w.mountX * sinA + w.mountY * cosA;
          var mx = vehicle.x + mountRelX;
          var my = vehicle.y + mountRelY;

          var vMountX = vehicle.vx - vehicle.omega * mountRelY;
          var vMountY = vehicle.vy + vehicle.omega * mountRelX;

          // Candidate relaxed wheel length (controlled rebound droop at ~1.8 m/s)
          var freeLen = Math.min(STRUT_MAX, w.strutLen + 1.8 * h);
          var candWx = mx + strutX * freeLen;
          var candWy = my + strutY * freeLen;

          solveWheelFloor(candWx, WHEEL_RADIUS, wheelFloorScratch);

          if (candWy > wheelFloorScratch.floorY) {
            // Wheel is airborne
            w.grounded = false;
            w.strutLen = freeLen;
            w.wx = candWx;
            w.wy = candWy;
            w.loadRatio = 0;

            // Mid-air visual wheel spin response to pedals
            if (activeThrottle > 0 && w.driveShare > 0.5) {
              w.spin = clamp(w.spin + 55.0 * h, -30, 82);
            } else if (activeBrake > 0) {
              w.spin *= Math.exp(-10.0 * h);
              if (Math.abs(w.spin) < 3.0) {
                w.spin = clamp(w.spin - 24.0 * h, -28, 82);
              }
            } else {
              w.spin *= Math.exp(-1.4 * h);
            }
            w.rotation += w.spin * h;
          } else {
            // Wheel is in contact with terrain
            w.grounded = true;
            groundedCount++;

            var nx = wheelFloorScratch.nx;
            var ny = wheelFloorScratch.ny;
            var tx = wheelFloorScratch.tx;
            var ty = wheelFloorScratch.ty;

            // Alignment between chassis UP (-strutX, -strutY) and terrain normal (nx, ny)
            var align = -(strutX * nx + strutY * ny);
            var penY = wheelFloorScratch.floorY - candWy;
            var newLen = freeLen;

            if (align > 0.24) {
              var shorten = (penY * ny) / align;
              newLen = clamp(freeLen - shorten, STRUT_MIN, STRUT_MAX);
              w.wx = mx + strutX * newLen;
              w.wy = my + strutY * newLen;

              // Second pass refinement at updated horizontal wheel X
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
              newLen = w.strutLen;
              w.wx = mx + strutX * newLen;
              w.wy = my + strutY * newLen;
              solveWheelFloor(w.wx, WHEEL_RADIUS, wheelFloorScratch);
            }

            // Hard bump-stop projection if suspension completely bottoms out at STRUT_MIN
            var residualPen = wheelFloorScratch.floorY - w.wy;
            if (residualPen > 0) {
              vehicle.y += residualPen;
              my += residualPen;
              w.wy += residualPen;

              cosA = Math.cos(vehicle.angle);
              sinA = Math.sin(vehicle.angle);
              var vInward = vMountX * nx + vMountY * ny;
              if (vInward < 0) {
                // Impulse at mount point so bottom-out absorbs cleanly without clipping
                var rCrossN = mountRelX * ny - mountRelY * nx;
                var effInvMass = (1 / CHASSIS_MASS) + (rCrossN * rCrossN) / CHASSIS_INERTIA;
                var jBump = -(1.05 * vInward) / effInvMass;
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

            // Spring-damper normal force computation
            var compression = STRUT_MAX - newLen;
            var bumpStopBoost = 0;
            if (newLen < STRUT_MIN + 0.05) {
              var deep = (STRUT_MIN + 0.05 - newLen) / 0.05;
              bumpStopBoost = 38000 * deep * deep;
            }

            var vNormal = vMountX * nx + vMountY * ny;
            var damperC = vNormal < 0 ? DAMPER_BUMP : DAMPER_REBOUND;
            var fNormal = Math.max(0, SPRING_K * compression + bumpStopBoost - damperC * vNormal);

            // Cap extreme single-substep spike for guaranteed numerical stability
            fNormal = Math.min(fNormal, 85000);
            w.loadRatio = clamp(fNormal / 22000, 0, 1.5);

            // Apply suspension normal reaction at the strut mount lever arm
            var fnX = fNormal * nx;
            var fnY = fNormal * ny;
            totalFx += fnX;
            totalFy += fnY;
            totalTorque += mountRelX * fnY - mountRelY * fnX;

            // Tangential velocity along the hill surface at contact patch
            var wheelRelX = w.wx - vehicle.x;
            var wheelRelY = w.wy - vehicle.y;
            var vWheelX = vehicle.vx - vehicle.omega * wheelRelY;
            var vWheelY = vehicle.vy + vehicle.omega * wheelRelX;
            var vTangent = vWheelX * tx + vWheelY * ty;

            // Drivetrain / braking traction force along terrain tangent (tx, ty)
            var fTangent = 0;
            var gripLimit = 1900 + fNormal * 1.48;

            if (vehicle.crashed) {
              // Wrecked rolling drag
              fTangent = -clamp(vTangent * 1800, -gripLimit, gripLimit);
            } else if (activeThrottle > 0 && activeBrake === 0) {
              // Punchy low-end torque tapering cleanly near MAX_FORWARD_SPEED (~60 km/h)
              var normSpd = vTangent / MAX_FORWARD_SPEED;
              var speedHeadroom = normSpd < 0.55
                ? 1.0
                : clamp((1.0 - normSpd) / 0.45, -0.22, 1.0);
              var rawDrive = ENGINE_PEAK_FORCE * w.driveShare * activeThrottle * speedHeadroom;
              fTangent = clamp(rawDrive, -gripLimit, gripLimit);
            } else if (activeBrake > 0 && activeThrottle === 0) {
              if (vTangent > 0.55) {
                // Strong forward braking
                var brakeScale = clamp(vTangent / 2.2, 0.28, 1.0);
                var rawBrake = -BRAKE_PEAK_FORCE * w.brakeShare * activeBrake * brakeScale;
                fTangent = clamp(rawBrake, -gripLimit, gripLimit);
              } else {
                // Smooth reverse torque when stopped or backing up
                var revHeadroom = clamp(1.0 + vTangent / MAX_REVERSE_SPEED, -0.15, 1.0);
                var rawRev = -REVERSE_PEAK_FORCE * w.driveShare * activeBrake * revHeadroom;
                fTangent = clamp(rawRev, -gripLimit * 0.85, gripLimit * 0.85);
              }
            } else if (activeThrottle > 0 && activeBrake > 0) {
              // Both pedals held: firm brake hold on slopes
              fTangent = clamp(-vTangent * 3200 * w.brakeShare, -gripLimit, gripLimit);
            } else {
              // Coasting rolling resistance
              fTangent = -clamp(vTangent * 46, -480, 480);
            }

            totalFx += fTangent * tx;
            totalFy += fTangent * ty;

            // Tuned anti-squat pitch torque for fun, controllable RWD squat & brake dive
            var pitchArm = fTangent >= 0 ? DRIVE_PITCH_ARM : BRAKE_PITCH_ARM;
            totalTorque += fTangent * pitchArm;

            // Update visual wheel rotation (clockwise on screen for +vTangent)
            var slipBonus = (activeThrottle > 0 && w.driveShare > 0.5 && vTangent < 5.0) ? 6.5 : 0;
            w.spin = (vTangent / WHEEL_RADIUS) + slipBonus;
            w.rotation += w.spin * h;

            // Spawn subtle rear-tire dust puffs on hard launches or heavy landings
            if (
              !vehicle.crashed &&
              ((w.driveShare > 0.5 && activeThrottle > 0 && vTangent < 8.0 && Math.random() < 0.35) ||
                (fNormal > 32000 && Math.random() < 0.45))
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

        // Smooth air control & gentle angular damping
        if (!vehicle.crashed) {
          var airInput = activeThrottle - activeBrake;
          if (airInput !== 0) {
            var airAuthority = groundedCount === 0 ? 1.0 : (groundedCount === 1 ? 0.36 : 0.08);
            totalTorque += airInput * AIR_PITCH_TORQUE * airAuthority;
          }
        }

        // Semi-implicit Euler integration
        vehicle.vx += (totalFx / CHASSIS_MASS) * h;
        vehicle.vy += (totalFy / CHASSIS_MASS) * h;
        vehicle.omega += (totalTorque / CHASSIS_INERTIA) * h;

        // Higher angular damping prevents sudden flips & pogo pitch oscillation
        var angDamp = groundedCount > 0 ? 2.25 : 1.25;
        vehicle.omega *= Math.exp(-angDamp * h);
        vehicle.omega = clamp(vehicle.omega, -MAX_OMEGA, MAX_OMEGA);

        vehicle.x += vehicle.vx * h;
        vehicle.y += vehicle.vy * h;
        vehicle.angle += vehicle.omega * h;

        // Keep angle normalized cleanly in (-PI, PI]
        if (vehicle.angle > Math.PI) vehicle.angle -= Math.PI * 2;
        if (vehicle.angle <= -Math.PI) vehicle.angle += Math.PI * 2;

        // Resolve chassis bumper / belly scrape contacts against sharp hill crests
        cosA = Math.cos(vehicle.angle);
        sinA = Math.sin(vehicle.angle);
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

              // Scrape friction
              var vt = vPtX * scratchNormal.tx + vPtY * scratchNormal.ty;
              var jT = clamp(-vt * CHASSIS_MASS * 0.25, -jN * 0.55, jN * 0.55);
              vehicle.vx += (jT * scratchNormal.tx) / CHASSIS_MASS;
              vehicle.vy += (jT * scratchNormal.ty) / CHASSIS_MASS;
            }
            cosA = Math.cos(vehicle.angle);
            sinA = Math.sin(vehicle.angle);
          }
        }

        // Check cabin roof / driver head zone terrain impact -> CRASH
        for (var s = 0; s < ROOF_SENSORS.length; s++) {
          var rs = ROOF_SENSORS[s];
          var rRelX = rs.lx * cosA - rs.ly * sinA;
          var rRelY = rs.lx * sinA + rs.ly * cosA;
          var sxWorld = vehicle.x + rRelX;
          var syWorld = vehicle.y + rRelY;
          var roofGround = terrainHeight(sxWorld);

          if (syWorld <= roofGround + 0.025) {
            triggerCrash();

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
              // Heavy roof slide friction so crashed chassis settles quickly
              vehicle.vx *= 0.88;
              vehicle.omega *= 0.82;
              cosA = Math.cos(vehicle.angle);
              sinA = Math.sin(vehicle.angle);
            }
          }
        }

        if (!vehicle.crashed && vehicle.x > vehicle.maxDistance) {
          vehicle.maxDistance = vehicle.x;
        }
      }

      function stepFixedPhysics(dt) {
        var subDt = dt / SUBSTEPS;
        for (var k = 0; k < SUBSTEPS; k++) {
          stepSubPhysics(subDt);
        }

        var bothAir = !vehicle.wheels[0].grounded && !vehicle.wheels[1].grounded;
        vehicle.airborneFrames = bothAir ? vehicle.airborneFrames + 1 : 0;

        // Update pooled dust particles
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

        // Smooth camera follow with velocity look-ahead & dynamic high-speed zoom-out
        var speedMag = Math.hypot(vehicle.vx, vehicle.vy);
        var targetLookX = clamp(1.8 + vehicle.vx * 0.25, -1.2, 8.2);
        var targetLookY = clamp(0.85 + vehicle.vy * 0.13, -1.1, 3.4);

        var lookLerp = 1.0 - Math.exp(-4.5 * dt);
        camera.lookX += (targetLookX - camera.lookX) * lookLerp;
        camera.lookY += (targetLookY - camera.lookY) * lookLerp;

        var camLerpX = 1.0 - Math.exp(-8.5 * dt);
        var camLerpY = 1.0 - Math.exp(-6.0 * dt);
        camera.x += (vehicle.x + camera.lookX - camera.x) * camLerpX;
        camera.y += (vehicle.y + camera.lookY - camera.y) * camLerpY;

        var speedRatio = clamp(speedMag / 28.0, 0, 1);
        var airZoom = vehicle.airborneFrames > 8 ? 0.06 : 0;
        var targetZoom = 1.0 / (1.0 + 0.27 * speedRatio + airZoom);
        camera.zoom += (targetZoom - camera.zoom) * (1.0 - Math.exp(-3.0 * dt));
      }

      // =========================================================================
      // 7. CLEAN GREYBOX CANVAS 2D RENDERER
      // =========================================================================
      var ANCHOR_X = 0.33;
      var ANCHOR_Y = 0.57;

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

      function drawBackgroundAndGrid(ppm) {
        // Technical slate sky gradient
        var skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
        skyGrad.addColorStop(0, '#181c22');
        skyGrad.addColorStop(0.65, '#232932');
        skyGrad.addColorStop(1, '#2c333e');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        // Minimalist geometric greybox Baku skyline parallax silhouettes
        var parallaxX = -(camera.x * 0.12 * ppm) % (viewW * 1.4);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
        for (var tile = -1; tile <= 2; tile++) {
          var ox = parallaxX + tile * viewW * 0.7;
          var baseH = viewH * 0.78;
          // Three geometric greybox Flame-Tower-inspired spires
          ctx.beginPath();
          ctx.moveTo(ox + 120, baseH);
          ctx.lineTo(ox + 142, baseH - 118);
          ctx.lineTo(ox + 162, baseH);
          ctx.moveTo(ox + 168, baseH);
          ctx.lineTo(ox + 186, baseH - 138);
          ctx.lineTo(ox + 208, baseH);
          ctx.moveTo(ox + 214, baseH);
          ctx.lineTo(ox + 230, baseH - 102);
          ctx.lineTo(ox + 248, baseH);
          // Geometric greybox ridge blocks
          ctx.rect(ox + 310, baseH - 54, 48, 54);
          ctx.rect(ox + 366, baseH - 72, 38, 72);
          ctx.fill();
        }

        // World-space engineering metric grid (10m minor, 50m major)
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 2;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 2;
        var bottomWorld = camera.y - (viewH * (1 - ANCHOR_Y)) / ppm - 2;
        var topWorld = camera.y + (viewH * ANCHOR_Y) / ppm + 2;

        var gridStep = 10;
        var startGX = Math.floor(leftWorld / gridStep) * gridStep;
        var startGY = Math.floor(bottomWorld / gridStep) * gridStep;

        ctx.lineWidth = 1;
        for (var gx = startGX; gx <= rightWorld; gx += gridStep) {
          var sx = Math.round(worldToScreenX(gx, ppm)) + 0.5;
          var isMajorX = (Math.round(gx) % 50) === 0;
          ctx.strokeStyle = isMajorX ? 'rgba(255, 255, 255, 0.075)' : 'rgba(255, 255, 255, 0.028)';
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, viewH);
          ctx.stroke();
        }

        for (var gy = startGY; gy <= topWorld; gy += gridStep) {
          var sy = Math.round(worldToScreenY(gy, ppm)) + 0.5;
          var isMajorY = (Math.round(gy) % 50) === 0;
          ctx.strokeStyle = isMajorY ? 'rgba(255, 255, 255, 0.075)' : 'rgba(255, 255, 255, 0.028)';
          ctx.beginPath();
          ctx.moveTo(0, sy);
          ctx.lineTo(viewW, sy);
          ctx.stroke();
        }
      }

      function drawTerrainAndMarkers(ppm) {
        var leftWorld = camera.x - (viewW * ANCHOR_X) / ppm - 1.5;
        var rightWorld = camera.x + (viewW * (1 - ANCHOR_X)) / ppm + 1.5;
        var sampleDx = Math.max(0.22, 3.0 / ppm);

        // 1. Distance markers (every 100m + start 0m + small 25m bollards) drawn behind road top strip
        var firstTick = Math.max(0, Math.ceil(leftWorld / 25) * 25);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (var mx = firstTick; mx <= rightWorld; mx += 25) {
          var my = terrainHeight(mx);
          var sx = worldToScreenX(mx, ppm);
          var sy = worldToScreenY(my, ppm);

          if (mx % 100 === 0) {
            var postH = Math.max(34, ppm * 1.15);
            var signW = mx === 0 ? 58 : 54;
            var signH = 22;

            // Greybox steel post
            ctx.strokeStyle = '#8b949e';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 4);
            ctx.lineTo(sx, sy - postH);
            ctx.stroke();

            // Sign plate
            ctx.fillStyle = mx === 0 ? '#2f3742' : '#252b34';
            ctx.strokeStyle = mx === 0 ? '#d29922' : '#9aa4b2';
            ctx.lineWidth = 1.5;
            var boxX = sx - signW * 0.5;
            var boxY = sy - postH - signH;
            ctx.beginPath();
            ctx.rect(boxX, boxY, signW, signH);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = mx === 0 ? '#f2cc60' : '#e6edf3';
            ctx.font = '700 11px system-ui, -apple-system, sans-serif';
            ctx.fillText(mx + ' m', sx, boxY + signH * 0.5 + 0.5);
          } else {
            // Subtle 25m greybox shoulder bollard
            var bollardH = Math.max(8, ppm * 0.24);
            ctx.strokeStyle = 'rgba(173, 181, 189, 0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 2);
            ctx.lineTo(sx, sy - bollardH);
            ctx.stroke();
          }
        }

        // 2. Muted brown Absheron subsoil polygon fill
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
        earthGrad.addColorStop(0, '#544438');
        earthGrad.addColorStop(0.45, '#42352b');
        earthGrad.addColorStop(1, '#2d231c');
        ctx.fillStyle = earthGrad;
        ctx.fill();

        // Subtle subsoil vertical strata ticks inside clipped earth polygon for speed perception
        ctx.save();
        ctx.clip();
        var strataStep = 4;
        var firstStrata = Math.floor(leftWorld / strataStep) * strataStep;
        ctx.strokeStyle = 'rgba(20, 15, 12, 0.24)';
        ctx.lineWidth = 1.5;
        for (var stx = firstStrata; stx <= rightWorld; stx += strataStep) {
          var stScreenX = worldToScreenX(stx, ppm);
          var stTopY = worldToScreenY(terrainHeight(stx), ppm);
          ctx.beginPath();
          ctx.moveTo(stScreenX, stTopY + 10);
          ctx.lineTo(stScreenX - 18, viewH + 10);
          ctx.stroke();
        }

        // Sub-asphalt compacted gravel band
        var subStripPx = Math.max(7, ppm * 0.26);
        ctx.strokeStyle = '#36302c';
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

        // 3. Dark asphalt / earth top strip + crisp greybox surface highlight
        var asphaltThick = Math.max(6, ppm * 0.20);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.strokeStyle = '#20242a';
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

        // Crisp top surface edge line so wheel-ground contact is razor sharp
        ctx.strokeStyle = '#8b95a2';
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

      function drawDust(ppm) {
        for (var d = 0; d < MAX_DUST; d++) {
          var p = dustPool[d];
          if (!p.active) continue;
          var alpha = (1.0 - p.life / p.maxLife) * 0.36;
          ctx.fillStyle = 'rgba(196, 185, 172, ' + alpha.toFixed(3) + ')';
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

        // Inner hydraulic damper piston & cylinder
        ctx.strokeStyle = '#6e7785';
        ctx.lineWidth = Math.max(2.5, ppm * 0.085);
        ctx.beginPath();
        ctx.moveTo(mxScreen, myScreen);
        ctx.lineTo(wxScreen, wyScreen);
        ctx.stroke();

        ctx.strokeStyle = '#cfd6e0';
        ctx.lineWidth = Math.max(1.4, ppm * 0.042);
        ctx.beginPath();
        ctx.moveTo(mxScreen + ux * len * 0.45, myScreen + uy * len * 0.45);
        ctx.lineTo(wxScreen, wyScreen);
        ctx.stroke();

        // Animated coil spring zig-zag (visibly compresses & shifts warm tint under load)
        var coils = 6;
        var coilAmp = Math.max(3.5, ppm * 0.13);
        var startT = 0.14;
        var endT = 0.84;

        ctx.strokeStyle = loadRatio > 0.85 ? '#f0883e' : '#d29922';
        ctx.lineWidth = Math.max(1.8, ppm * 0.052);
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

        // Outer rubber tire
        ctx.fillStyle = '#171a1f';
        ctx.strokeStyle = '#3b424d';
        ctx.lineWidth = Math.max(1.5, ppm * 0.04);
        ctx.beginPath();
        ctx.arc(0, 0, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Greybox tread blocks around circumference
        ctx.strokeStyle = '#4e5663';
        ctx.lineWidth = Math.max(1.5, ppm * 0.045);
        for (var t = 0; t < 8; t++) {
          var ang = (t * Math.PI) / 4;
          var cosT = Math.cos(ang);
          var sinT = Math.sin(ang);
          ctx.beginPath();
          ctx.moveTo(cosT * rPx * 0.84, sinT * rPx * 0.84);
          ctx.lineTo(cosT * rPx * 0.99, sinT * rPx * 0.99);
          ctx.stroke();
        }

        // Classic steel "07" stamped greybox wheel rim
        var rimR = rPx * 0.56;
        ctx.fillStyle = '#b9c2ce';
        ctx.strokeStyle = '#58616e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, rimR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crosshair spokes so rotation speed & direction are unmistakable
        ctx.strokeStyle = '#343b45';
        ctx.lineWidth = Math.max(1.6, ppm * 0.045);
        ctx.beginPath();
        ctx.moveTo(-rimR * 0.82, 0);
        ctx.lineTo(rimR * 0.82, 0);
        ctx.moveTo(0, -rimR * 0.82);
        ctx.lineTo(0, rimR * 0.82);
        ctx.stroke();

        // Center hub cap
        ctx.fillStyle = '#262c35';
        ctx.beginPath();
        ctx.arc(0, 0, rimR * 0.28, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      function drawVehicle(ppm) {
        var cosA = Math.cos(vehicle.angle);
        var sinA = Math.sin(vehicle.angle);

        // 1. Draw Greybox "07" (classic boxy VAZ-2107 sedan silhouette)
        var carSx = worldToScreenX(vehicle.x, ppm);
        var carSy = worldToScreenY(vehicle.y, ppm);

        ctx.save();
        ctx.translate(carSx, carSy);
        ctx.rotate(-vehicle.angle);

        // Helper mapping local meters (lx right, ly up) -> Canvas px (x right, y down)
        function lx(m) { return m * ppm; }
        function ly(m) { return -m * ppm; }

        // Main angular "07" sedan chassis polygon
        ctx.fillStyle = vehicle.crashed ? '#8e96a0' : '#d5dce6';
        ctx.strokeStyle = '#3b434f';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(lx(-1.72), ly(-0.14)); // Rear lower valance
        ctx.lineTo(lx(-0.68), ly(-0.20)); // Rear wheel arch edge
        ctx.lineTo(lx(0.70),  ly(-0.20)); // Center rocker sill
        ctx.lineTo(lx(1.72),  ly(-0.13)); // Front lower chin
        ctx.lineTo(lx(1.74),  ly(0.22));  // Iconic upright flat "07" front grille
        ctx.lineTo(lx(0.78),  ly(0.29));  // Long flat hood
        ctx.lineTo(lx(0.48),  ly(0.75));  // Steep windshield A-pillar
        ctx.lineTo(lx(-0.78), ly(0.75));  // Flat boxy cabin roof
        ctx.lineTo(lx(-1.08), ly(0.31));  // Angled C-pillar
        ctx.lineTo(lx(-1.70), ly(0.29));  // Flat boxy trunk deck
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Lower body crease / greybox trim stripe
        ctx.strokeStyle = '#8b95a3';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx(-1.66), ly(0.08));
        ctx.lineTo(lx(1.68), ly(0.06));
        ctx.stroke();

        // Cabin side windows + driver silhouette
        ctx.fillStyle = '#202630';
        ctx.beginPath();
        ctx.moveTo(lx(-0.98), ly(0.33));
        ctx.lineTo(lx(0.70),  ly(0.31));
        ctx.lineTo(lx(0.44),  ly(0.69));
        ctx.lineTo(lx(-0.74), ly(0.69));
        ctx.closePath();
        ctx.fill();

        // B-pillar divider
        ctx.strokeStyle = '#d5dce6';
        ctx.lineWidth = Math.max(2, ppm * 0.06);
        ctx.beginPath();
        ctx.moveTo(lx(-0.22), ly(0.31));
        ctx.lineTo(lx(-0.24), ly(0.70));
        ctx.stroke();

        // Greybox driver head / shoulders silhouette inside front cabin
        ctx.fillStyle = vehicle.crashed ? '#e5534b' : '#9aa4b2';
        ctx.beginPath();
        ctx.arc(lx(-0.02), ly(0.53), ppm * 0.115, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(lx(-0.14), ly(0.42), ppm * 0.22, ppm * 0.11);

        // Front & rear classic chrome-grey bumpers
        ctx.fillStyle = '#2a3038';
        ctx.fillRect(lx(1.66), ly(-0.03), ppm * 0.14, ppm * 0.11);
        ctx.fillRect(lx(-1.80), ly(-0.02), ppm * 0.14, ppm * 0.11);

        // Rectangular headlight & reactive brake taillight
        ctx.fillStyle = '#f2d388';
        ctx.fillRect(lx(1.68), ly(0.08), ppm * 0.07, ppm * 0.11);

        var brakingNow = controls.brake > 0 && !vehicle.crashed;
        ctx.fillStyle = brakingNow ? '#ff4d3d' : '#8c2f2b';
        ctx.fillRect(lx(-1.74), ly(0.10), ppm * 0.07, ppm * 0.14);
        if (brakingNow) {
          ctx.fillStyle = 'rgba(255, 77, 61, 0.32)';
          ctx.beginPath();
          ctx.arc(lx(-1.75), ly(0.17), ppm * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }

        // Clean dark recessed wheel-well cutouts drawn ON the fenders so tires tuck neatly inside
        var archR = ppm * 0.445;
        var archCenters = [-1.16, 1.18];
        for (var a = 0; a < 2; a++) {
          var acx = lx(archCenters[a]);
          var acy = ly(-0.16);
          ctx.beginPath();
          ctx.moveTo(acx - archR, ly(-0.22));
          ctx.arc(acx, acy, archR, Math.PI, 0, false);
          ctx.lineTo(acx + archR, ly(-0.22));
          ctx.closePath();
          ctx.fillStyle = '#12151a';
          ctx.fill();

          // Subtle dark fender lip arc
          ctx.beginPath();
          ctx.arc(acx, acy, archR, Math.PI * 1.02, -0.02 * Math.PI, false);
          ctx.strokeStyle = '#303742';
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

          ctx.fillStyle = '#f2cc60';
          for (var rs2 = 0; rs2 < ROOF_SENSORS.length; rs2++) {
            var sp2 = ROOF_SENSORS[rs2];
            ctx.beginPath();
            ctx.arc(lx(sp2.lx), ly(sp2.ly), 3, 0, Math.PI * 2);
            ctx.fill();
          }

          // Center-of-Mass crosshair marker (debug only)
          ctx.strokeStyle = 'rgba(45, 52, 64, 0.65)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, ppm * 0.08, 0, Math.PI * 2);
          ctx.moveTo(-ppm * 0.12, 0);
          ctx.lineTo(ppm * 0.12, 0);
          ctx.moveTo(0, -ppm * 0.12);
          ctx.lineTo(0, ppm * 0.12);
          ctx.stroke();
        }

        ctx.restore();

        // 2. Draw compact coilover suspension struts tucked inside the dark wheel wells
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

        // 3. Draw foreground tires tucked naturally in the wheel arches
        drawWheel(vehicle.wheels[0], ppm);
        drawWheel(vehicle.wheels[1], ppm);
      }

      function renderScene() {
        var ppm = getPixelsPerMeter();
        drawBackgroundAndGrid(ppm);
        // Distance markers sit strictly BEHIND road foreground strip & car
        drawTerrainAndMarkers(ppm);
        drawDust(ppm);
        drawVehicle(ppm);
      }

      // =========================================================================
      // 8. MAIN 60 FPS FIXED-TIMESTEP LOOP & THROTTLED HUD DISPATCHER
      // =========================================================================
      var accumulator = 0;
      var lastFrameMs = performance.now();
      var lastHudSendMs = 0;
      var HUD_INTERVAL_MS = 100; // ~10 Hz throttle per performance protocol

      var smoothedFps = 60;
      var loopPaused = false;

      function sendHudSnapshot() {
        var distMeters = vehicle.crashed
          ? vehicle.frozenDistance
          : Math.max(0, Math.round(vehicle.x));
        var bestMeters = vehicle.crashed
          ? vehicle.frozenMaxDistance
          : Math.max(distMeters, Math.round(vehicle.maxDistance));
        var speedKmh = vehicle.crashed
          ? 0
          : Math.round(Math.hypot(vehicle.vx, vehicle.vy) * 3.6);
        var isAirborne = !vehicle.wheels[0].grounded && !vehicle.wheels[1].grounded;

        sendToRN({
          type: 'HUD_UPDATE',
          payload: {
            distance: distMeters,
            maxDistance: bestMeters,
            speed: speedKmh,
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

        // Clamp delta time to 50ms max so lag spikes never explode physics
        var clampedDt = Math.min(Math.max(rawDt, 0), 0.05);
        accumulator += clampedDt;

        var safetySteps = 0;
        while (accumulator >= FIXED_DT && safetySteps < 5) {
          stepFixedPhysics(FIXED_DT);
          accumulator -= FIXED_DT;
          safetySteps++;
        }
        if (safetySteps >= 5) {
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
      // 9. IMMEDIATE CONTROL HANDLERS (INJECTED JS + POSTMESSAGE + KEYBOARD)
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

      // Keyboard fallback for desktop / Expo web testing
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

      // Boot simulation
      resetSimulation(false);
      renderScene();
      sendToRN({ type: 'READY' });
      sendHudSnapshot();
      requestAnimationFrame(frameLoop);
    })();
  </script>
</body>
</html>`;
