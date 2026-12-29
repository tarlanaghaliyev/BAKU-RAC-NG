# Yoxuş: Qafqaz Rallisi (`com.yoxus.rally`) — Offline 2D Physics Rally Game

Bakıda keçən 2D fizika əsaslı təpəyə dırmanma mobil oyunu (**Expo Go** ilə 100% oflayn və əlavə native modulsuz işləyir).

## Arxitektura
- **`App.tsx`** — Tam ekran `SafeAreaProvider` / `SafeAreaView` və gizlədilmiş `StatusBar`.
- **`src/types/game.ts`** — React Native ↔ WebView körpü protokolunun TypeScript interfeysləri.
- **`src/game/gameHtml.ts`** — 100% oflayn HTML5 Canvas 2D + xüsusi sabit addımlı (`1/60s`) sərt gövdə və ikili yay-amortizator asqı fizikası ("07" şassisi) + sonsuz prosedural təpə generatoru (`y = f(x)`).
- **`src/components/GameHud.tsx`** — Azərbaycan dilində minimal HUD (`Məsafə`, `Sürət`, `FPS` göstəricisi, `↻ Yenidən`) və `QƏZA — Yenidən başla` sıfır gecikməli sıfırlama pəncərəsi.
- **`src/screens/GameScreen.tsx`** — Üfüqi (landscape) ekran kilidi, ~10 Hz tezliklə məhdudlaşdırılmış telemetriya körpüsü və çoxtoxunuşlu (multi-touch) `ƏYLƏC` / `QAZ` pedalları.

## İşə salmaq

```bash
npm install
npm run typecheck
npx expo start
```

Expo Go tətbiqi ilə QR kodu oxudaraq birbaşa cihazda sınaqdan keçirin.
