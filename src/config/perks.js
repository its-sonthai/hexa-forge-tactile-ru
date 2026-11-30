export const PERK_POOL = [
  {
    id: 'fire_splash',
    name: 'Đạn Lửa Nổ Lan',
    icon: '🔥',
    rarity: 'PHỔ BIẾN',
    accent: '#FF4D2D',
    desc: '+30% Sát thương Lửa & tăng mạnh vùng nổ lan xung quanh khối trúng đạn.',
    apply: (g) => { g.mods.fireMult += 0.30; g.mods.fireSplashRadius += 24; }
  },
  {
    id: 'ice_brittle',
    name: 'Băng Giá Giòn Tan',
    icon: '❄️',
    rarity: 'PHỔ BIẾN',
    accent: '#00E5FF',
    desc: '+30% Sát thương Băng & khối dính Băng chịu thêm +25% sát thương.',
    apply: (g) => { g.mods.iceMult += 0.30; g.mods.brittleBonus += 0.25; }
  },
  {
    id: 'lightning_bounce',
    name: 'Lôi Điện Nhảy Bậc',
    icon: '⚡',
    rarity: 'HIẾM',
    accent: '#FFD600',
    desc: '+25% Sát thương Sét & mỗi phát đạn Sét nhảy lan thêm +1 khối lân cận.',
    apply: (g) => { g.mods.lightningMult += 0.25; g.mods.lightningJumps += 1; }
  },
  {
    id: 'metal_pierce',
    name: 'Đạn Xuyên Phá',
    icon: '⚒️',
    rarity: 'HIẾM',
    accent: '#C0C8D8',
    desc: '+30% Sát thương Kim Loại & đạn Kim Loại xuyên thủng thêm +1 khối trong cột.',
    apply: (g) => { g.mods.metalMult += 0.30; g.mods.metalPierce += 1; }
  },
  {
    id: 'double_volley',
    name: 'Hỏa Lực Kép',
    icon: '🎯',
    rarity: 'SỬ THI',
    accent: '#F472B6',
    desc: 'Mỗi khi đặt mảnh, bắn thêm 1 tia phụ tập trung vào khối cao nhất!',
    apply: (g) => { g.mods.bonusTopShots += 1; }
  },
  {
    id: 'more_singles',
    name: 'Mảnh Đơn Tỉa Chính Xác',
    icon: '⬡',
    rarity: 'PHỔ BIẾN',
    accent: '#94A3B8',
    desc: 'Mảnh ghép 1 ô xuất hiện nhiều hơn hẳn để dễ ngắm bắn và vá hàng.',
    apply: (g) => { g.mods.singleWeightBonus += 2.8; }
  },
  {
    id: 'cryo_pause',
    name: 'Đóng Băng Miệng Hố',
    icon: '🧊',
    rarity: 'HIẾM',
    accent: '#38BDF8',
    desc: 'Mỗi lần xóa hàng sẽ đóng băng ngừng thả khối mới trong 3.2 giây.',
    apply: (g) => { g.mods.clearFreezeDrop += 3.2; }
  },
  {
    id: 'overheat_boost',
    name: 'Lò Rèn Siêu Nhiệt',
    icon: '🌋',
    rarity: 'HIẾM',
    accent: '#FB923C',
    desc: '+35% tốc độ tích Thanh Nhiệt & +2 giây thời gian OVERHEAT.',
    apply: (g) => { g.mods.heatGainMult += 0.35; g.mods.overheatDuration += 2.0; }
  },
  {
    id: 'reaction_amp',
    name: 'Phản Ứng Dây Chuyền',
    icon: '✨',
    rarity: 'SỬ THI',
    accent: '#C084FC',
    desc: '+40% sát thương mọi Phản Ứng Nguyên Tố & +1 mục tiêu Siêu Dẫn.',
    apply: (g) => { g.mods.reactionMult += 0.40; g.mods.chainBonus += 1; }
  },
  {
    id: 'top_sweeper',
    name: 'Laser Cắt Đỉnh',
    icon: '🔴',
    rarity: 'SỬ THI',
    accent: '#FF3B5C',
    desc: 'Mỗi hàng xóa bắn thêm tia Laser ngang cắt mạnh vào lớp khối cao nhất!',
    apply: (g) => { g.mods.topLaserDmg += 45; }
  }
];
