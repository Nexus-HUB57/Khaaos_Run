// Khaaos Run — CIGKV vivo + HUD Packbag (veredito G100 2026-12-18 noite).
// Lucas aprovou montanha/HUD clean/postura/FPS no BUILD 530bc31 e apontou:
// textura do terreno com marcas/grade no solo, fauna ausente e flora só em
// algumas partes, painel ainda com botões demais. Desenho dele: essenciais
// tiro/mira/postura/pular-escalar/recolher + Packbag pop-up lateral que só
// aparece quando acionado, por Armorypack/Safepack/Lifepack.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout, KhaaosSim3D, helmetReductionFor, applyGearProtection } from '../src/game3d/sim3d.js';
import { faunaPlacements } from '../src/game3d/fauna3d.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {},
  scale() {}, fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('solo CIGKV: canvas tileável sem emenda e tint do patch suave', () => {
  const tex = read('../src/game3d/textures3d.js');
  const ground = tex.slice(tex.indexOf('function groundCanvas()'), tex.indexOf('export function groundTexture'));
  assert.match(ground, /wrapDraw|réplica.*bordas|tileável/i,
    'primitivas do solo replicadas nas bordas (tile sem emenda)');
  const terrain = read('../src/game3d/terrain3d.js');
  assert.match(terrain, /CIGKV[^\n]*jitter|jitter[^\n]*CIGKV/,
    'jitter de tint do CIGKV reduzido (sem banda da triangulação)');
});

test('flora CIGKV: capim presente no vale/montanha e nos quatro setores', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  const spots = scene.userData.grassSpots ?? [];
  const near = (x, z, r) => spots.filter((s) => Math.hypot(s.x - x, s.z - z) <= r).length;
  assert.ok(near(0, -88, 70) >= 40, `flora no vale/mirante (${near(0, -88, 70)} tufos)`);
  for (const [name, x, z] of [['NE', 220, -220], ['NW', -220, -220], ['SE', 220, 220], ['SW', -220, 220]]) {
    assert.ok(near(x, z, 150) >= 25, `flora no setor ${name} (${near(x, z, 150)} tufos)`);
  }
  // ancoragem no relevo do vale: tufo na encosta acompanha a altura
  const slope = spots.filter((s) => Math.abs(s.x) < 45 && s.z > -125 && s.z < -45);
  assert.ok(slope.some((s) => s.y > 1), 'flora ancorada na encosta do vale (y do relevo)');
});

test('fauna CIGKV: vida também no vale e nos setores, sem inventar espécie', () => {
  const layout = getWorldLayout(555, 'CIGKV');
  const fauna = faunaPlacements(layout, 'CIGKV', { density: .7 });
  assert.deepEqual(Object.keys(fauna.counts).sort(), ['locust', 'rat'],
    'só rato + gafanhoto canônicos');
  const nearVale = fauna.items.filter((i) => Math.hypot(i.x, i.z + 88) <= 120);
  assert.ok(nearVale.length >= 2, `fauna no vale/montanha (${nearVale.length})`);
  const far = fauna.items.filter((i) => Math.hypot(i.x, i.z) > 180);
  assert.ok(far.length >= 3, `fauna além do corredor inicial (${far.length})`);
  // bind caça↔visual intacto
  const bindable = fauna.items.filter((i) => !i.showcase && !i.band);
  assert.equal(bindable.filter((i) => i.kind === 'rat').length, 6);
  assert.equal(bindable.filter((i) => i.kind === 'locust').length, 3);
});

test('HUD Packbag: essenciais na tela, resto no pop-up por categoria', () => {
  const html = read('../index.html');
  const actions = html.slice(html.indexOf('class="touch-actions"'), html.indexOf('</div>', html.indexOf('class="touch-actions"')));
  for (const key of ['ads', 'jump', 'fire', 'sprint']) { // sem Recolher (Lucas 2026-12-21)
    assert.match(actions, new RegExp(`data-key="${key}"`), `essencial ${key} sempre visível`);
  }
  assert.doesNotMatch(actions, /data-key="interact"/, 'Recolher fora do cluster (Lucas 2026-12-21)');
  assert.match(html, /id="interactPrompt"/, 'aviso contextual de tocar na tela é o pegar');
  assert.match(actions, /id="postureBtn"/, 'postura sempre visível');
  assert.match(actions, /id="packbagBtn"/, 'botão Packbag sempre visível');
  for (const key of ['eat', 'drink', 'reload', 'ability', 'medkit', 'throw', 'gloo']) {
    assert.doesNotMatch(actions, new RegExp(`data-key="${key}"`),
      `${key} fora da tela de combate (vive na Packbag)`);
  }
  const pack = html.slice(html.indexOf('id="packbagPanel"'), html.indexOf('classic-link'));
  // Lucas 2026-12-27: parte de baixo também tudo em figuras, sem
  // escrita e sem ícones — nome só no aria-label.
  assert.doesNotMatch(pack, /packbag-cat|Armorypack|Safepack|Lifepack|RECAR\.|GRANADA|GLOO|HABIL\.|>KIT<|COMER|BEBER|kr-icon|<small/, 'sem escrita nem ícone na Packbag');
  assert.match(pack, /id="packbagQgItems"[^>]*packbag-segment-top/, 'segmento de cima: ocupam espaço');
  assert.match(pack, /id="packbagColdreItems"[^>]*packbag-segment-coldre/, 'segmento de baixo: coldre');
  assert.match(pack, /packbag-segment-divider/, 'divisor entre segmentos');
  assert.match(html, /id="packbagPanel"[^>]*hidden|class="packbag-panel hidden"/,
    'Packbag nasce fechada (pop-up só quando acionado)');
  const hud = read('../src/game3d/hud3d.js');
  assert.match(hud, /packbagBtn/, 'hud liga o botão Packbag');
  assert.match(hud, /togglePackbag|packbagOpen/, 'hud abre/fecha a Packbag');
  const css = read('../src/game3d/styles3d.css');
  assert.match(css, /\.packbag-panel/, 'estilo do pop-up lateral');
  assert.match(css, /\.packbag-panel\.hidden|\.packbag-panel\[hidden\]/,
    'pop-up escondido quando fechado');
});

test('Packbag local do QG relida pelo HUD da partida (Lucas 2026-12-24): seleção aparece no ring', async () => {
  const hud = await import('../src/game3d/hud3d.js');
  const view = hud.packbagQgLines({ items: [
    { id: 'escopeta', qty: 1 }, { id: 'rifle', qty: 1 }, { id: 'pistola', qty: 1 },
    { id: 'bandagem', qty: 20 }, { id: 'racao', qty: 2 }, { id: 'kit', qty: 1 },
  ] });
  assert.equal(view.used, 3, 'só armamentos ocupam; medicamentos/ração constantes');
  assert.deepEqual(view.lines.slice(0, 3), [
    'Escopeta de Trincheira', 'Rifle de Assalto', 'Pistola 9MM',
  ], 'armamento do QG aparece no ring');
  assert.deepEqual(view.holster, ['agua','racao','faca','kravmaga','lanterna','mascara-gas','muro','kit','bandagem','adrenalina','energetico','municoes','colete','capacete','luva','joelheira','coturno'],
    'coldre completo sem ocupar espaço');
  const legacy = hud.packbagQgLines({ armory: 'rifle', safe: 'bandagem', life: 'racao' });
  assert.equal(legacy.used, 1, 'formato antigo migra; bandagem/ração constantes');
  assert.equal(hud.packbagQgLines(null).used, 0, 'sem seleção: espaços livres, nada inventado');
  assert.equal(hud.packbagQgLines({ items: [{ id: 'pilhagem', qty: 1 }] }).used, 0,
    'slot travado/desconhecido não entra');
  // anti-deriva: ids/nomes do HUD = WARI_ARSENAL do QG
  const qg = read('../src/game3d/platformEntry3d.js');
  assert.equal(hud.PACKBAG_QG_KEY, 'KR_WARBAG_V1', 'HUD lê a chave local gravada pelo QG');
  assert.match(qg, /const WARBAG_KEY = 'KR_WARBAG_V1'/, 'QG grava na mesma chave local');
  for (const [id, name] of Object.entries(hud.PACKBAG_QG_ITEMS)) {
    assert.match(qg, new RegExp(`id: '${id}'[^}]*name: '${name}'`), `${id} confere com o Arsenal do QG`);
  }
  const html = read('../index.html');
  assert.match(html, /id="packbagQgItems"/, 'seção Do QG no pop-up');
  const hudSrc = read('../src/game3d/hud3d.js');
  assert.match(hudSrc, /renderPackbagQg\(\)[^\n]*sincroniza|if \(this\.packbagOpen\) this\.renderPackbagQg\(\)/,
    'relê a seleção a cada abertura');
});

test('Packbag equipa arma e faca do coldre por toque (Lucas 2026-12-25)', async () => {
  const hud = await import('../src/game3d/hud3d.js');
  assert.deepEqual({ ...hud.PACKBAG_QG_WEAPONS },
    { pistola: 'g19', rifle: 'm4', escopeta: 'shotgun', faca: 'faca', kravmaga: 'kravmaga' });
  const hudSrc = read('../src/game3d/hud3d.js');
  assert.match(hudSrc, /data-packbag-weapon/, 'arma da Packbag é botão tocável, não div morta');
  assert.match(hudSrc, /onPackbagWeaponTap/, 'toque chama equipar');
  const { KhaaosSim3D, WEAPONS3D } = await import('../src/game3d/sim3d.js');
  assert.equal(WEAPONS3D.faca.name, 'Faca Nível 1');
  assert.equal(WEAPONS3D.faca.category, 'melee');
  const sim = new KhaaosSim3D({ seed: 'packbag-arma', botCount: 1 });
  assert.equal(sim.player.weapon, 'g19');
  assert.equal(sim.equipWeapon('m4'), true, 'rifle da Packbag equipa');
  assert.equal(sim.player.weapon, 'm4');
  assert.equal(sim.player.ammoMag, WEAPONS3D.m4.magazine, 'pente cheio sincroniza');
  assert.ok(sim.player.inventory.ammo['5.56'] > 0, 'reserva do QG acompanha');
  assert.equal(sim.equipWeapon('faca'), true, 'faca do coldre equipa');
  assert.equal(sim.player.weapon, 'faca');
  assert.equal(sim.equipWeapon('kravmaga'), true, 'Kravmaga nata equipa');
  assert.equal(sim.player.weapon, 'kravmaga');
  assert.equal(sim.equipWeapon('g19'), true, 'volta para a pistola');
  assert.equal(sim.player.weapon, 'g19');
  assert.equal(sim.equipWeapon('inexistente'), false, 'arma desconhecida não equipa');
  const { createWeaponModel } = await import('../src/game3d/entities3d.js');
  const knife = createWeaponModel('faca');
  let meshes = 0; knife.group.traverse((o) => { if (o.isMesh) meshes += 1; });
  assert.ok(meshes >= 4, 'faca tem modelo visível na mão');
  const krav = createWeaponModel('kravmaga');
  let kravMeshes = 0; krav.group.traverse((o) => { if (o.isMesh) kravMeshes += 1; });
  assert.ok(kravMeshes >= 6, 'Kravmaga tem punhos/bandagens visíveis na mão');
  // Figura da War'I na Packbag + consumível tocável de verdade.
  for (const [id, img] of Object.entries(hud.PACKBAG_QG_IMAGES)) {
    assert.match(img, /assets\/qg-wari\/item-[a-z-]+\.webp$/, `${id} usa figura oficial`);
  }
  for (const item of hud.PACKBAG_HOLSTER) assert.ok(hud.PACKBAG_QG_IMAGES[item.id], `${item.id} tem figura no coldre`);
  assert.equal(hud.PACKBAG_QG_IMAGES.gloo, hud.PACKBAG_QG_IMAGES.muro, 'muro de sacos de areia usa a figura do muro');
  const hudFigureSrc = read('../src/game3d/hud3d.js');
  assert.match(hudFigureSrc, /packbag-qg-img/, 'produto é figura, não só nome escrito');
  assert.match(hudFigureSrc, /data-packbag-use/, 'consumível é botão de uso');
  sim.player.life = 70; sim.player.inventory.bandage = 2;
  assert.equal(sim.usePackbagItem('bandagem'), true, 'bandagem usa por toque');
  assert.equal(sim.player.life, 100); assert.equal(sim.player.inventory.bandage, 1); // bandagem +50%
  sim.player.life = 40; sim.player.inventory.adrenaline = 1;
  assert.equal(sim.usePackbagItem('adrenalina'), true);
  assert.equal(sim.player.life, 65); // adrenalina kit medicamento +25%
  assert.equal(sim.usePackbagItem('adrenalina'), false, 'sem estoque não finge uso');
  // Granada/mina ocupam espaço; muro/água/ração são coldre.
  assert.equal(hud.packbagQgSelection({ items: [{ id: 'granada', qty: 3 }, { id: 'mina', qty: 2 }, { id: 'gloo', qty: 2 }, { id: 'agua', qty: 9 }] }).length, 2);
  sim.player.inventory.frag = 1;
  assert.equal(sim.usePackbagItem('granada'), true, 'granada arremessa por toque');
  assert.equal(sim.player.inventory.frag, 0);
  sim.player.inventory.gloo = 1;
  assert.equal(sim.usePackbagItem('gloo'), true, 'muro de sacos levanta por toque, 1 por Ring');
  assert.equal(sim.player.inventory.gloo, 0);
  sim.player.inventory.food = 0; sim.player.inventory.water = 0;
  sim.player.hunger = 40; sim.player.thirst = 40; sim.player.eatCd = 0; sim.player.drinkCd = 0;
  assert.equal(sim.usePackbagItem('racao'), true); assert.ok(sim.player.hunger > 40);
  assert.equal(sim.usePackbagItem('agua'), true); assert.ok(sim.player.thirst > 40);
  assert.equal(sim.player.inventory.food, 0); assert.equal(sim.player.inventory.water, 0);
});

test('Loadout QG consumido ao nascer: rifle slot2 faca slot3 pistola slot1', async () => {
  const { KhaaosSim3D } = await import('../src/game3d/sim3d.js');
  const sim = new KhaaosSim3D({ seed: 'loadout-qg', botCount: 1 });
  sim.applyPackbagLoadout([{id:'rifle',qty:1},{id:'pistola',qty:1},{id:'bandagem',qty:20},{id:'kit',qty:1},{id:'adrenalina',qty:1}]);
  assert.deepEqual(sim.player.slots, {1:'g19',2:'m4',3:'faca',5:'kravmaga'});
  assert.equal(sim.player.inventory.bandage, 1); // constante: 1 dos 3 kits iniciais
  assert.ok(sim.player.inventory.ammo['5.56'] >= 100);
  assert.equal(sim.switchSlot(2), true); assert.equal(sim.player.weapon,'m4'); assert.equal(sim.player.ammoMag,30);
  assert.equal(sim.switchSlot(3), true); assert.equal(sim.player.weapon,'faca');
  assert.equal(sim.switchSlot(1), true); assert.equal(sim.player.weapon,'g19');
  const main = read('../src/game3d/main3d.js');
  assert.match(main, /localStorage\.getItem\(PACKBAG_QG_KEY\)/, 'runtime relê a chave local compartilhada');
  assert.match(main, /startMatch\(entry\) \{[\s\S]{0,300}applyPackbagLoadoutFromStorage\(true\)/,
    'entrada na partida reaplica o loadout local selecionado no QG');
  assert.match(main, /applyPackbagLoadout\(\s*packbagQgLoadout/);
  // PackBack montada no QG depois do boot: startMatch relê a seleção
  // salva (causa do war-i-ui-e2e vermelho na #673) e reaplicar o mesmo
  // loadout não duplica consumíveis.
  assert.match(main, /startMatch\(entry\) \{[\s\S]{0,300}applyPackbagLoadoutFromStorage\(true\)/);
  sim.applyPackbagLoadout([{id:'rifle',qty:1},{id:'pistola',qty:1},{id:'bandagem',qty:20},{id:'kit',qty:1},{id:'adrenalina',qty:1}]);
  assert.deepEqual(sim.player.slots, {1:'g19',2:'m4',3:'faca',5:'kravmaga'});
  assert.equal(sim.player.inventory.bandage, 1, 'reaplicar não duplica bandagem');
});

test('Lucas resumo: constantes, 3 kits, 100 munições, gear 25% atualiza por Ring', () => {
  const sim = new KhaaosSim3D({ seed: 57, botCount: 0, scenarioId: 'CIGKV' });
  sim.applyPackbagLoadout([
    { id: 'pistola', qty: 1 }, { id: 'granada', qty: 2 },
    { id: 'kit', qty: 9 }, { id: 'bandagem', qty: 40 }, // legado: não duplica nem ocupa
  ], { ringNumber: 1 });
  const p = sim.player;
  assert.equal(p.inventory.medkit, 1);
  assert.equal(p.inventory.bandage, 1);
  assert.equal(p.inventory.adrenaline, 1);
  assert.equal(p.inventory.ammo['9MM'], 100);
  assert.equal(p.inventory.ammo['5.56'], 100);
  assert.equal(p.inventory.ammo.SHELL, 100);
  assert.equal(p.gear.vest, 1);
  assert.equal(p.gear.helmet, 1);
  assert.equal(sim.usePackbagItem('mascara-gas'), true);
  assert.equal(p.gasMaskEquipped, true);
  p.life = 10; assert.equal(sim.usePackbagItem('adrenalina'), true);
  assert.equal(p.life, 35); // adrenalina kit medicamento: +25%
  p.life = 10; assert.equal(sim.usePackbagItem('bandagem'), true);
  assert.equal(p.life, 60); // +50%
  p.life = 10; p.inventory.medkit = 1;
  // Kit de Primeiros Socorros cura 100% (via useItem do kit).
  assert.equal(sim.usePackbagItem('kit'), true);
  assert.equal(p.life, 100);
  p.stamina = 0; assert.equal(sim.usePackbagItem('energetico'), true);
  assert.equal(p.stamina, 100); // recupera 200 até o teto, como água/infinito
  p.stamina = 0; assert.equal(sim.usePackbagItem('energetico'), true);
  sim.applyPackbagLoadout([], { ringNumber: 2 });
  assert.equal(p.gear.vest, 2); // atualiza a cada Ring, não se perde
  assert.equal(p.gear.helmet, 2);
  assert.equal(p.gasMaskEquipped, true);
});

test('capacete e colete nível 1 protegem 25% cada um na sua zona', () => {
  assert.equal(helmetReductionFor(1), 0.25);
  assert.equal(applyGearProtection(100, { vest: 1, helmet: 1 }, 'body').dmg, 75);
  assert.equal(applyGearProtection(100, { vest: 1, helmet: 1 }, 'head').dmg, 75);
  assert.equal(applyGearProtection(100, { vest: 1, helmet: 1 }, 'limb').dmg, 100);
});
