const root = document.querySelector('#world');
let engine = null;
let scene = null;
let sprites = [];
let latest = null;
let attempted = false;
const base = 'assets/';
const worldAsset = (path) => window.__CQ_ASSETS?.[path] || path;
export const engineName = () => scene ? 'Phaser 3' : 'Offline sprite renderer';
function dom(bg, items, reduced) { for (const child of Array.from(root.children))
    if (child.id !== 'phaser-layer')
        child.remove(); const b = new Image(); b.src = worldAsset(base + bg + '.webp'); b.className = 'world-bg'; root.append(b); for (const s of items) {
    const im = new Image();
    im.src = worldAsset(base + s.file + '.webp');
    im.className = 'world-sprite' + (s.idle && !reduced ? ' idle-sway' : '') + (s.arrive && !reduced ? ' fly' : '');
    Object.assign(im.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' });
    if (s.crop)
        im.style.clipPath = `inset(0 0 ${s.crop}% 0)`;
    root.append(im);
} }
export function draw(bg, items, reduced = false) { latest = { bg, items, reduced }; if (!scene) {
    dom(bg, items, reduced);
    return;
} renderPhaser(); }
function renderPhaser() { if (!scene || !latest)
    return; const { bg, items, reduced } = latest; scene.tweens.killAll(); for (const o of sprites)
    o.destroy(); sprites = []; const image = scene.add.image(0, 0, bg).setOrigin(0).setDisplaySize(1280, 720); sprites.push(image); for (const s of items) {
    if (!scene.textures.exists(s.file))
        continue;
    const texture = scene.textures.get(s.file).getSourceImage();
    const ratio = Math.min(s.w / texture.width, s.h / texture.height);
    const w = texture.width * ratio, h = texture.height * ratio;
    const o = scene.add.image(s.x + s.w / 2, s.y + (s.h - h) / 2 + h, s.file).setOrigin(.5, 1).setDisplaySize(w, h);
    if (s.crop)
        o.setCrop(0, 0, texture.width, texture.height * (1 - s.crop / 100));
    sprites.push(o);
    if (s.idle && !reduced) {
        o.setAngle(-1.1);
        scene.tweens.add({ targets: o, angle: 1.1, duration: 1850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (s.arrive && !reduced) {
        o.setAlpha(0);
        o.y -= 25;
        scene.tweens.add({ targets: o, alpha: 1, y: o.y + 25, duration: 400, ease: 'Back.easeOut' });
    }
} }
const files = ['backgrounds/main_menu_background', 'backgrounds/canteen_gameplay_background', 'backgrounds/level_map_background', 'branding/canteen_quest_logo', ...['idle', 'talking', 'happy', 'thinking', 'encouraging', 'celebrating'].map(x => 'characters/fara_' + x), 'environment/serving_tray', 'environment/display_occlusion', 'environment/cash_register', 'food/food_burger', 'food/food_nasi_lemak', 'food/food_sandwich', 'food/food_fried_noodles', 'drinks/drink_orange_juice', 'drinks/drink_mineral_water', 'drinks/drink_chocolate_milk', 'drinks/drink_iced_tea'];
export async function initPhaser() { if (attempted)
    return; attempted = true; try {
    const res = await fetch('vendor/phaser.min.js', { method: 'HEAD' });
    if (!res.ok)
        return;
    await new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = 'vendor/phaser.min.js'; s.onload = () => resolve(); s.onerror = reject; document.head.append(s); });
    const P = window.Phaser;
    if (!P)
        return;
    const holder = document.createElement('div');
    holder.id = 'phaser-layer';
    holder.style.cssText = 'position:absolute;inset:0;visibility:hidden';
    root.append(holder);
    engine = new P.Game({ type: P.AUTO, width: 1280, height: 720, parent: holder, transparent: false, backgroundColor: '#f4d29a', audio: { noAudio: true }, scene: { preload() { for (const f of files)
                this.load.image(f, base + f + '.webp'); }, create() { scene = this; for (const child of Array.from(root.children))
                if (child !== holder)
                    child.remove(); holder.style.visibility = 'visible'; renderPhaser(); } } });
}
catch (e) {
    console.warn('Phaser unavailable; using offline renderer', e);
} }
