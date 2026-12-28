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
import { getWorldLayout } from '../src/game3d/sim3d.js';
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
  const pack = html.slice(html.indexOf('id="packbagPanel"'));
  for (const cat of ['Armorypack', 'Safepack', 'Lifepack']) {
    assert.match(pack, new RegExp(cat), `categoria ${cat} na Packbag`);
  }
  for (const key of ['reload', 'throw', 'gloo', 'ability', 'medkit', 'eat', 'drink']) {
    assert.match(pack, new RegExp(`data-key="${key}"`), `${key} acessível na Packbag`);
  }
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
  assert.equal(view.used, 5, 'grade cheia corta em 5 espaços');
  assert.deepEqual(view.lines.slice(0, 5), [
    'Escopeta de Trincheira', 'Rifle de Assalto', 'Pistola 9MM',
    'Bandagem de Campo ×20', 'Ração de Campanha ×2',
  ], 'item do QG aparece no ring, stack num espaço só');
  assert.match(view.lines[5], /Faca Nível 1.*coldre/, 'faca no coldre, sem espaço');
  assert.match(view.lines[6], /Kravmaga.*habilidade nata/, 'Kravmaga sempre presente');
  const legacy = hud.packbagQgLines({ armory: 'rifle', safe: 'bandagem', life: 'racao' });
  assert.equal(legacy.used, 3, 'formato antigo migra sem perder a seleção');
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
    assert.match(img, new RegExp(`item-${id === 'faca' ? 'faca' : id}\\.webp$`), `${id} usa a figura oficial`);
  }
  const hudFigureSrc = read('../src/game3d/hud3d.js');
  assert.match(hudFigureSrc, /packbag-qg-img/, 'produto é figura, não só nome escrito');
  assert.match(hudFigureSrc, /data-packbag-use/, 'consumível é botão de uso');
  sim.player.life = 70; sim.player.inventory.bandage = 2;
  assert.equal(sim.usePackbagItem('bandagem'), true, 'bandagem usa por toque');
  assert.equal(sim.player.life, 85); assert.equal(sim.player.inventory.bandage, 1);
  sim.player.stamina = 20; sim.player.inventory.adrenaline = 1;
  assert.equal(sim.usePackbagItem('adrenalina'), true);
  assert.equal(sim.player.stamina, 75);
  assert.equal(sim.usePackbagItem('adrenalina'), false, 'sem estoque não finge uso');
});

test('Loadout QG consumido ao nascer: rifle slot2 faca slot3 pistola slot1', async () => {
  const { KhaaosSim3D } = await import('../src/game3d/sim3d.js');
  const sim = new KhaaosSim3D({ seed: 'loadout-qg', botCount: 1 });
  sim.applyPackbagLoadout([{id:'rifle',qty:1},{id:'pistola',qty:1},{id:'bandagem',qty:20},{id:'kit',qty:1},{id:'adrenalina',qty:1}]);
  assert.deepEqual(sim.player.slots, {1:'g19',2:'m4',3:'faca',5:'kravmaga'});
  assert.equal(sim.player.inventory.bandage, 20);
  assert.ok(sim.player.inventory.ammo['5.56'] >= 60);
  assert.equal(sim.switchSlot(2), true); assert.equal(sim.player.weapon,'m4'); assert.equal(sim.player.ammoMag,30);
  assert.equal(sim.switchSlot(3), true); assert.equal(sim.player.weapon,'faca');
  assert.equal(sim.switchSlot(1), true); assert.equal(sim.player.weapon,'g19');
  const main = read('../src/game3d/main3d.js');
  assert.match(main, /localStorage\.getItem\(PACKBAG_QG_KEY\)/, 'runtime relê a chave local compartilhada');
  assert.match(main, /startMatch\(entry\) \{[\s\S]{0,300}applyPackbagLoadoutFromStorage\(\)/,
    'entrada na partida reaplica o loadout local selecionado no QG');
  assert.match(main, /applyPackbagLoadout\(packbagQgLoadout/);
  // PackBack montada no QG depois do boot: startMatch relê a seleção
  // salva (causa do war-i-ui-e2e vermelho na #673) e reaplicar o mesmo
  // loadout não duplica consumíveis.
  assert.match(main, /startMatch\(entry\) \{[\s\S]{0,300}applyPackbagLoadoutFromStorage\(\)/);
  sim.applyPackbagLoadout([{id:'rifle',qty:1},{id:'pistola',qty:1},{id:'bandagem',qty:20},{id:'kit',qty:1},{id:'adrenalina',qty:1}]);
  assert.deepEqual(sim.player.slots, {1:'g19',2:'m4',3:'faca',5:'kravmaga'});
  assert.equal(sim.player.inventory.bandage, 20, 'reaplicar não duplica bandagem');
});
