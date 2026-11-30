# Hexa-Forge: Tactile Run (Mobile Edition)

Hybrid-Casual Mobile Game kết hợp **Hex Grid Puzzle**, **Physics Stacking Pit (Hexa-Crusher)** và **Roguelite Perks** theo phong cách *Tactile Arcane Forge*.

## Kiến trúc Mobile (Vite + Capacitor 7)

Dự án được tổ chức theo hướng **1 Codebase → Đa kênh phân phối** (xu hướng Hybrid-Casual 2025–2026):
- **Android Native (`.apk` / `.aab`)** qua `@capacitor/android` (mở trực tiếp bằng Android Studio).
- **iOS Native (`.ipa`)** sẵn sàng thêm bằng `npx cap add ios` trên macOS.
- **Native Mobile UX:** Rung phản hồi phần cứng (`@capacitor/haptics`), ẩn thanh trạng thái toàn màn hình (`@capacitor/status-bar`), khóa màn hình dọc `portrait`, xử lý nút Back Android (`@capacitor/app`), hỗ trợ notch safe-area.
- **Playable Ads / Instant Games / PWA:** Bundle sản xuất chỉ ~28 KB gzipped, tải gần như tức thì.

### Cấu trúc thư mục
```text
├── src/
│   ├── main.js                   # Entry point
│   ├── config/
│   │   ├── constants.js          # Layout 9:16, Nguyên tố, Hình mảnh lục giác
│   │   └── perks.js              # Danh sách Kỹ năng Roguelite
│   ├── services/
│   │   ├── AudioEngine.js        # Procedural Web Audio SFX
│   │   └── MobileBridge.js       # Capacitor Native Haptics, StatusBar & Lifecycle
│   ├── core/
│   │   ├── HexMath.js            # Toán học lưới lục giác trục (q, r) — 37 ô / 21 hàng
│   │   ├── HexGrid.js            # Quản lý bàn cờ, xem trước xóa hàng & cộng hưởng
│   │   ├── ForgePit.js           # Hố Lò Rèn vật lý, xếp chồng khối & Danger Line
│   │   └── EffectsManager.js     # Hệ thống hạt, laser, sét lan, số sát thương
│   ├── game/
│   │   └── HexaCrusherGame.js    # Vòng lặp game, Drag & Drop, Smart Spawner & Modals
│   └── styles/game.css           # Mobile-first CSS + Safe Area Insets
├── public/                       # PWA manifest & icon
├── android/                      # Project Android Studio Native (Capacitor)
├── capacitor.config.json         # App ID: com.sonthai.hexaforge
└── vite.config.js
```

## Chạy & Build

### 1. Chạy thử trên trình duyệt / điện thoại cùng Wi-Fi
```bash
npm install
npm run dev
```

### 2. Build & mở Android Studio để xuất `.apk` / `.aab`
```bash
npm run cap:sync
npm run android:open
```
Trong Android Studio, chọn thiết bị Android (hoặc Emulator) rồi bấm **Run ▶** hoặc vào **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Roadmap nâng cấp Gameplay tiếp theo
- [ ] Thuật toán & cơ chế xếp mảnh nguyên tố có chiều sâu chiến thuật cao hơn (pattern / combo recipes).
- [ ] Tinh chỉnh đường cong tốc độ rơi & đa dạng Boss theo Wave.
- [ ] Tích hợp AdMob Rewarded Ads cho tính năng Hồi Sinh (`@capacitor-community/admob`).
