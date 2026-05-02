const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, '../client')));

// ============================================================
// GAME STATE (Server-Authoritative)
// ============================================================
const ZONES = {
  forest:  { name: 'ป่าเริ่มต้น',   nodes: ['wood','herb','stone','berry','hide','mushroom'] },
  mine:    { name: 'เหมืองแร่',     nodes: ['iron','coal','copper','crystal','gem','gold_ore'] },
  coast:   { name: 'ชายฝั่ง',      nodes: ['fish','coral','shell','seaweed','pearl','salt'] },
  dragon:  { name: 'ถ้ำมังกร',     nodes: ['dragonscale','sulfur','obsidian','magicore','bonefrag','ashstone'] },
};

const RESOURCES = {
  wood:        { icon:'🪵', name:'ไม้',            min:2, max:5, cd:4000,  xp:3,  zone:'forest' },
  herb:        { icon:'🌿', name:'สมุนไพร',        min:1, max:3, cd:5000,  xp:4,  zone:'forest' },
  stone:       { icon:'🪨', name:'หิน',            min:1, max:4, cd:4500,  xp:3,  zone:'forest' },
  berry:       { icon:'🍓', name:'ผลไม้ป่า',       min:2, max:6, cd:3000,  xp:2,  zone:'forest' },
  hide:        { icon:'🦊', name:'หนังสัตว์',      min:1, max:2, cd:6000,  xp:6,  zone:'forest' },
  mushroom:    { icon:'🍄', name:'เห็ด',           min:1, max:3, cd:5500,  xp:4,  zone:'forest' },
  iron:        { icon:'⚙️', name:'แร่เหล็ก',       min:1, max:3, cd:6000,  xp:8,  zone:'mine'   },
  coal:        { icon:'🫙', name:'ถ่านหิน',        min:2, max:5, cd:4000,  xp:4,  zone:'mine'   },
  copper:      { icon:'🟤', name:'ทองแดง',         min:1, max:4, cd:5000,  xp:6,  zone:'mine'   },
  crystal:     { icon:'💎', name:'คริสตัล',        min:1, max:2, cd:9000,  xp:15, zone:'mine'   },
  gem:         { icon:'💠', name:'อัญมณี',         min:0, max:1, cd:12000, xp:25, zone:'mine'   },
  gold_ore:    { icon:'✨', name:'แร่ทอง',         min:0, max:2, cd:10000, xp:20, zone:'mine'   },
  fish:        { icon:'🐟', name:'ปลา',            min:2, max:5, cd:3000,  xp:3,  zone:'coast'  },
  coral:       { icon:'🪸', name:'ปะการัง',        min:1, max:2, cd:7000,  xp:12, zone:'coast'  },
  shell:       { icon:'🐚', name:'เปลือกหอย',      min:2, max:4, cd:4000,  xp:4,  zone:'coast'  },
  seaweed:     { icon:'🌾', name:'สาหร่าย',        min:2, max:5, cd:2500,  xp:2,  zone:'coast'  },
  pearl:       { icon:'⚪', name:'ไข่มุก',         min:0, max:1, cd:13000, xp:30, zone:'coast'  },
  salt:        { icon:'🧂', name:'เกลือทะเล',      min:3, max:7, cd:2500,  xp:2,  zone:'coast'  },
  dragonscale: { icon:'🐉', name:'เกล็ดมังกร',     min:0, max:1, cd:15000, xp:50, zone:'dragon' },
  sulfur:      { icon:'🔥', name:'กำมะถัน',        min:1, max:3, cd:7000,  xp:10, zone:'dragon' },
  obsidian:    { icon:'⬛', name:'ออบซิเดียน',      min:1, max:2, cd:8000,  xp:12, zone:'dragon' },
  magicore:    { icon:'🔮', name:'แร่เวทมนตร์',    min:1, max:2, cd:10000, xp:18, zone:'dragon' },
  bonefrag:    { icon:'🦴', name:'กระดูกโบราณ',    min:1, max:3, cd:6000,  xp:8,  zone:'dragon' },
  ashstone:    { icon:'💨', name:'เถ้าถ่าน',        min:2, max:5, cd:5000,  xp:6,  zone:'dragon' },
};

const RECIPES = [
  { id:'potion',        name:'ยาฟื้นพลัง',      icon:'🧪', rarity:'c', req:{herb:2,mushroom:1},          sell:10,  xp:15, effect:{hp:30} },
  { id:'sword',         name:'ดาบเหล็ก',         icon:'⚔️', rarity:'c', req:{iron:3,wood:2},              sell:40,  xp:30 },
  { id:'armor',         name:'เกราะหนัง',        icon:'🛡️', rarity:'c', req:{hide:3,iron:1},              sell:35,  xp:25 },
  { id:'bow',           name:'ธนูป่า',           icon:'🏹', rarity:'r', req:{wood:4,hide:2,herb:1},        sell:60,  xp:40 },
  { id:'mring',         name:'แหวนเวทย์',         icon:'💍', rarity:'r', req:{crystal:2,gold_ore:1,gem:1}, sell:120, xp:60 },
  { id:'fishstew',      name:'สตูปลาเวทย์',      icon:'🍲', rarity:'c', req:{fish:3,seaweed:2,salt:1},    sell:20,  xp:20, effect:{hp:20,mp:10} },
  { id:'dragonpotion',  name:'ยามังกร',           icon:'🔥', rarity:'e', req:{dragonscale:1,magicore:2,herb:3}, sell:350, xp:120, effect:{hp:100,mp:50} },
  { id:'obsidianstaff', name:'คทาออบซิเดียน',    icon:'🪄', rarity:'r', req:{obsidian:3,crystal:2,magicore:1}, sell:250, xp:100 },
];

const BOSSES = {
  forest: { name:'ป่ากองพัน Grimwood', maxHp:300,  icon:'🐺', drop:{item:'hide',     qty:3}, xp:80,  gold:100 },
  mine:   { name:'ยักษ์หินโบราณ',      maxHp:600,  icon:'🗿', drop:{item:'crystal',  qty:2}, xp:150, gold:200 },
  coast:  { name:'ราชาปลาหมึกยักษ์',   maxHp:500,  icon:'🦑', drop:{item:'pearl',    qty:2}, xp:120, gold:180 },
  dragon: { name:'มังกรเพลิง Ignarath', maxHp:1500, icon:'🐲', drop:{item:'dragonscale',qty:3}, xp:400, gold:500 },
};

// Shared world state
const worldBosses = {};
Object.keys(BOSSES).forEach(z => {
  worldBosses[z] = { ...BOSSES[z], hp: BOSSES[z].maxHp, alive: true, lastSpawn: Date.now() };
});

// Market listings: { id, sellerId, itemId, qty, price, sellerName }
const market = [];
let marketNextId = 1;

// Players
const players = {}; // socket.id -> playerState

function createPlayer(name) {
  return {
    name,
    lv: 1, xp: 0, xpNext: 100,
    hp: 100, maxHp: 100,
    mp: 80,  maxMp: 80,
    atk: 8,  def: 3,
    gold: 50,
    zone: 'forest',
    inv: {},
    cooldowns: {},
  };
}

function xpToLevel(xp, xpNext, lv) {
  let leveled = false;
  while (xp >= xpNext) {
    xp -= xpNext;
    lv++;
    xpNext = Math.floor(xpNext * 1.6);
    leveled = true;
  }
  return { xp, xpNext, lv, leveled };
}

function rnd(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }

// ============================================================
// SOCKET EVENTS
// ============================================================
io.on('connection', (socket) => {
  console.log('connect:', socket.id);

  // ---------- JOIN ----------
  socket.on('join', ({ name }) => {
    const cleanName = (name || 'นักผจญภัย').slice(0, 16).replace(/[<>]/g, '');
    players[socket.id] = createPlayer(cleanName);
    socket.emit('init', {
      player: players[socket.id],
      resources: RESOURCES,
      recipes: RECIPES,
      zones: ZONES,
      bosses: worldBosses,
      market,
      online: Object.values(players).map(p => ({ name: p.name, lv: p.lv, zone: p.zone })),
    });
    io.emit('chat', { system: true, msg: `⚔️ ${cleanName} เข้าร่วมโลก!` });
    io.emit('online', Object.values(players).map(p => ({ name: p.name, lv: p.lv, zone: p.zone })));
  });

  // ---------- CHANGE ZONE ----------
  socket.on('setZone', ({ zone }) => {
    const p = players[socket.id];
    if (!p || !ZONES[zone]) return;
    p.zone = zone;
    io.emit('online', Object.values(players).map(p => ({ name: p.name, lv: p.lv, zone: p.zone })));
    socket.emit('zoneChanged', { zone });
  });

  // ---------- HARVEST ----------
  socket.on('harvest', ({ resId }) => {
    const p = players[socket.id];
    if (!p) return;
    const res = RESOURCES[resId];
    if (!res) return;
    if (res.zone !== p.zone) return socket.emit('err', 'ต้องอยู่ในโซนนั้น');
    if (p.cooldowns[resId] && Date.now() < p.cooldowns[resId]) {
      return socket.emit('err', 'รอ cooldown ก่อน');
    }
    const amt = rnd(res.min, res.max);
    if (amt > 0) {
      p.inv[resId] = (p.inv[resId] || 0) + amt;
      p.cooldowns[resId] = Date.now() + res.cd;
      // XP
      const gain = res.xp * amt;
      const r = xpToLevel(p.xp + gain, p.xpNext, p.lv);
      p.xp = r.xp; p.xpNext = r.xpNext; p.lv = r.lv;
      if (r.leveled) {
        p.maxHp += 20; p.hp = p.maxHp;
        p.maxMp += 10; p.mp = p.maxMp;
        p.atk += 2; p.def += 1;
        socket.emit('chat', { system: true, msg: `🎉 เลเวลอัพ! ตอนนี้ Lv.${p.lv}` });
      }
      socket.emit('harvested', { resId, amt, player: p, cdUntil: p.cooldowns[resId] });
      io.to(socket.id).emit('player', p);
    } else {
      socket.emit('chat', { system: true, msg: `🔍 ค้นหาแต่ไม่พบ ${res.name}` });
    }
  });

  // ---------- CRAFT ----------
  socket.on('craft', ({ recipeId }) => {
    const p = players[socket.id];
    if (!p) return;
    const recipe = RECIPES.find(r => r.id === recipeId);
    if (!recipe) return;
    // check materials
    for (const [k, v] of Object.entries(recipe.req)) {
      if ((p.inv[k] || 0) < v) return socket.emit('err', `วัสดุไม่พอ: ${RESOURCES[k]?.name || k}`);
    }
    // deduct
    for (const [k, v] of Object.entries(recipe.req)) p.inv[k] -= v;
    // give item
    p.inv[recipeId] = (p.inv[recipeId] || 0) + 1;
    p.gold += recipe.sell; // earn gold from crafting
    // apply effect
    if (recipe.effect) {
      if (recipe.effect.hp) p.hp = Math.min(p.maxHp, p.hp + recipe.effect.hp);
      if (recipe.effect.mp) p.mp = Math.min(p.maxMp, p.mp + recipe.effect.mp);
    }
    // xp
    const r = xpToLevel(p.xp + recipe.xp, p.xpNext, p.lv);
    p.xp = r.xp; p.xpNext = r.xpNext; p.lv = r.lv;
    if (r.leveled) { p.maxHp += 20; p.hp = p.maxHp; p.atk += 2; p.def += 1; }
    socket.emit('crafted', { recipeId, recipe, player: p });
    socket.emit('player', p);
  });

  // ---------- FIGHT BOSS ----------
  socket.on('fightBoss', () => {
    const p = players[socket.id];
    if (!p) return;
    const boss = worldBosses[p.zone];
    if (!boss || !boss.alive) return socket.emit('err', 'ไม่มีบอสในโซนนี้');
    const dmg = p.atk + rnd(0, 15);
    const bossAtk = 10 + Object.keys(ZONES).indexOf(p.zone) * 8 + rnd(0, 10);
    const playerDmg = Math.max(1, bossAtk - p.def);
    boss.hp = Math.max(0, boss.hp - dmg);
    p.hp = Math.max(1, p.hp - playerDmg);

    io.emit('bossUpdate', { zone: p.zone, boss });
    socket.emit('player', p);
    io.emit('chat', { system: true, msg: `⚔️ ${p.name} โจมตีบอส ${dmg} dmg!` });

    if (boss.hp <= 0) {
      boss.alive = false;
      // reward all players in zone
      Object.entries(players).forEach(([sid, pl]) => {
        if (pl.zone === p.zone) {
          pl.gold += boss.gold;
          pl.inv[boss.drop.item] = (pl.inv[boss.drop.item] || 0) + boss.drop.qty;
          const r = xpToLevel(pl.xp + boss.xp, pl.xpNext, pl.lv);
          pl.xp = r.xp; pl.xpNext = r.xpNext; pl.lv = r.lv;
          if (r.leveled) { pl.maxHp += 20; pl.hp = pl.maxHp; pl.atk += 2; pl.def += 1; }
          io.to(sid).emit('player', pl);
          io.to(sid).emit('chat', { system: true, msg: `🏆 กำจัดบอส! รับ ${boss.gold}🪙 + ${boss.drop.item} x${boss.drop.qty}` });
        }
      });
      io.emit('bossUpdate', { zone: p.zone, boss });
      io.emit('chat', { system: true, msg: `💀 ${boss.name} ถูกกำจัดแล้ว! จะฟื้นใน 60 วินาที` });
      // respawn after 60s
      setTimeout(() => {
        boss.hp = boss.maxHp;
        boss.alive = true;
        io.emit('bossUpdate', { zone: p.zone, boss });
        io.emit('chat', { system: true, msg: `😈 ${boss.name} ฟื้นคืนชีพแล้ว!` });
      }, 60000);
    }
  });

  // ---------- REST ----------
  socket.on('rest', () => {
    const p = players[socket.id];
    if (!p) return;
    if (p.gold < 5) return socket.emit('err', 'ต้องการ 5🪙 เพื่อพัก');
    p.gold -= 5;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    socket.emit('player', p);
    socket.emit('chat', { system: true, msg: '🏕️ พักผ่อนแล้ว HP/MP เต็ม!' });
  });

  // ---------- MARKET: LIST ----------
  socket.on('marketList', ({ itemId, qty, price }) => {
    const p = players[socket.id];
    if (!p) return;
    if (!itemId || qty < 1 || price < 1) return socket.emit('err', 'ข้อมูลไม่ถูกต้อง');
    if ((p.inv[itemId] || 0) < qty) return socket.emit('err', 'ไอเทมไม่พอ');
    p.inv[itemId] -= qty;
    const listing = { id: marketNextId++, sellerId: socket.id, sellerName: p.name, itemId, qty, price };
    market.push(listing);
    socket.emit('player', p);
    io.emit('marketUpdate', market);
    socket.emit('chat', { system: true, msg: `🏪 วางขาย ${itemId} x${qty} ราคา ${price}🪙` });
  });

  // ---------- MARKET: BUY ----------
  socket.on('marketBuy', ({ listingId }) => {
    const p = players[socket.id];
    if (!p) return;
    const idx = market.findIndex(m => m.id === listingId);
    if (idx === -1) return socket.emit('err', 'ไม่พบรายการนี้แล้ว');
    const listing = market[idx];
    if (listing.sellerId === socket.id) return socket.emit('err', 'ซื้อของตัวเองไม่ได้');
    if (p.gold < listing.price) return socket.emit('err', 'ทองไม่พอ');
    p.gold -= listing.price;
    p.inv[listing.itemId] = (p.inv[listing.itemId] || 0) + listing.qty;
    // pay seller
    const seller = players[listing.sellerId];
    if (seller) { seller.gold += listing.price; io.to(listing.sellerId).emit('player', seller); io.to(listing.sellerId).emit('chat', { system: true, msg: `💰 ${p.name} ซื้อ ${listing.itemId} x${listing.qty} ราคา ${listing.price}🪙` }); }
    market.splice(idx, 1);
    socket.emit('player', p);
    io.emit('marketUpdate', market);
    socket.emit('chat', { system: true, msg: `✅ ซื้อ ${listing.itemId} x${listing.qty} สำเร็จ!` });
  });

  // ---------- CHAT ----------
  socket.on('chat', ({ msg }) => {
    const p = players[socket.id];
    if (!p || !msg) return;
    io.emit('chat', { name: p.name, lv: p.lv, msg: msg.slice(0, 100) });
  });

  // ---------- DISCONNECT ----------
  socket.on('disconnect', () => {
    const p = players[socket.id];
    if (p) {
      io.emit('chat', { system: true, msg: `👋 ${p.name} ออกจากโลก` });
      delete players[socket.id];
      io.emit('online', Object.values(players).map(p => ({ name: p.name, lv: p.lv, zone: p.zone })));
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`🗡️  MMO Server running on http://localhost:${PORT}`));
