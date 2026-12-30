// Screenshot guard do QG-War'I oficial + mochila fantasma
// (veredito Lucas 2026-12-23: Painel genérico reprovado, corpo sumido
// deitado). Sobe o vite do game-runtime (o runtime deployado em
// gcodegames.top), semeia conta local alistada, entra no QG e prova:
// 1) Arsenal do War'I em grade + Item Description + PackBack Tática;
// 2) menu oficial sem botão morto; BanKhaaos gated sem valor;
// 3) screenshot paisagem (arranjo oficial) e retrato G100;
// 4) prone sustentado: quadril do corpo GLB não afunda com o tempo
//    (probe window.__kr + screenshot) — a guarda que faltava à #640.
import { expect, test, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { resolve } from "node:path";

const PORT = 4174;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ChildProcess | null = null;

test.beforeAll(async () => {
  const root = resolve(process.cwd(), "game-runtime");
  server = spawn("npx", ["vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
    cwd: root, stdio: "pipe", shell: process.platform === "win32",
  });
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      const res = await fetch(BASE);
      if (res.ok) break;
    } catch { /* subindo */ }
    if (Date.now() > deadline) throw new Error("vite do game-runtime não subiu");
    await new Promise((r) => setTimeout(r, 500));
  }
});

test.afterAll(async () => {
  server?.kill("SIGTERM");
  server = null;
});

async function enterQg(page: Page, light = true) {
  // Servidor de guildas simulado na borda HTTP (o backend real é provado
  // no e2e HTTP de game-runtime/test/guildas-servidor.test.js): a UI
  // sincronizada exige sessão do servidor para fundar/sair; sem mock, o
  // clique honesto só pede novo login e o fluxo não é exercitado.
  let guild: Record<string, unknown> | null = null;
  const guildView = (name: string, profile: string, banner = "estandarte-fundador") => ({
    id: "g1", name, profile, banner, memberCount: 1, capacity: 100, score: 0,
    trenches: { open: true, minXp: 0, allies: [] },
    leader: { userId: "u1", name: "Lucas Thomaz", role: "alto-lider", roleLabel: "Alto Líder", xp: 0 },
    command: { gestor: null, estrategista: null, executor: null, analista: null, "head-hunter": null },
    coordination: { espioes: [], armeiros: [], especialistas: [] },
    members: [{ userId: "u1", name: "Lucas Thomaz", role: "alto-lider", roleLabel: "Alto Líder", xp: 0 }],
    myRole: "alto-lider",
  });
  await page.route("**/guilds**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const json = (body: unknown) => route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/guilds/me" && req.method() === "GET") return json({ guild, user: { id: "u1", xp: 0 } });
    if (path === "/guilds" && req.method() === "GET") return json({ guilds: guild ? [{ ...(guild as object), leaderName: "Lucas Thomaz" }] : [] });
    if (path === "/guilds" && req.method() === "POST") {
      const body = req.postDataJSON() as { name: string; profile: string; banner?: string };
      guild = guildView(body.name, body.profile, body.banner);
      return json({ guild });
    }
    if (path === "/guilds/me/banner") {
      const body = req.postDataJSON() as { banner: string };
      if (guild) guild = { ...guild, banner: body.banner };
      return json({ guild });
    }
    if (path === "/guilds/me/leave") { guild = null; return json({ guild: null }); }
    if (path === "/guilds/me/chat") return json({ messages: [] });
    if (path === "/guilds/me/mural") return json({ posts: [] });
    return json({ guild });
  });
  await page.addInitScript(() => {
    localStorage.setItem("KR_PLATFORM_ACCOUNT_V1", JSON.stringify({
      v: 1, name: "Lucas Thomaz", email: "lucas@khaaos.run", salt: "00",
      passwordHash: "ff", rank: "ZHEERS", xp: 120, guild: null,
      specialization: null, enlistedAt: 1, createdAt: 1,
    }));
    localStorage.setItem("KR_PLATFORM_SESSION_V1", JSON.stringify({ email: "lucas@khaaos.run", at: 1 }));
    localStorage.setItem("KR_GFX_SETTINGS_V1", JSON.stringify({ tier: "low", postfx: false, drs: false, shake: 0 }));
    localStorage.setItem("KR_SERVER_SESSION_V1", JSON.stringify({ token: "e2e-token", userId: "u1", email: "lucas@khaaos.run", at: 1 }));
  });
  await page.goto(`${BASE}/?scenario=CIGKV&view=tps${light ? "&fx=0&avatar=off&liveaction=off&q=low" : ""}`, { waitUntil: "domcontentloaded" });
  // A abertura avança sozinha em 12 s e o mundo 3D pesado atrás do QG
  // trava a thread principal no CI (SwiftShader): clique por ação do
  // Playwright estoura esperando estabilidade. Clique via DOM nos dois
  // passos do ritual (pular se ainda estiver na abertura, continuar).
  await page.waitForFunction(() => {
    const skip = document.querySelector<HTMLElement>("#openingSkip");
    const cont = document.querySelector<HTMLElement>("#freezeContinue");
    const vis = (el: HTMLElement | null) => !!el && !el.closest(".hidden") && el.offsetParent !== null;
    return vis(skip) || vis(cont);
  }, null, { timeout: 60_000, polling: 500 });
  await page.evaluate(() => {
    const skip = document.querySelector<HTMLElement>("#openingSkip");
    if (skip && !skip.closest(".hidden")) skip.click();
  });
  await page.waitForFunction(() => {
    const cont = document.querySelector<HTMLElement>("#freezeContinue");
    return !!cont && !cont.closest(".hidden") && cont.offsetParent !== null;
  }, null, { timeout: 60_000, polling: 500 });
  // Gate 18+ da retomada (#735): sem confirmar, CONTINUAR não abre o QG
  // e o status nomeia o motivo; confirmando, o mesmo botão entra.
  await page.evaluate(() => document.querySelector<HTMLElement>("#freezeContinue")?.click());
  await expect(page.locator("#freezeStatus")).toContainText("18 anos ou mais");
  await expect(page.locator(".qg-title")).toBeHidden();
  await page.evaluate(() => {
    const age = document.querySelector<HTMLInputElement>("#freezeAgeConfirmed");
    if (age && !age.checked) age.click();
    document.querySelector<HTMLElement>("#freezeContinue")?.click();
  });
  await expect(page.locator(".qg-title")).toHaveText("KHAOS RUN - QG", { timeout: 30_000 });
}


async function shrinkCanvas(page: Page) {
  // SwiftShader: canvas minúsculo p/ thread principal responder (DOM em
  // tamanho real). Sem isto o QG/Packbag estoura o teto no CI.
  await page.evaluate(() => { const r = (window as any).__kr?.renderer; if (r) { r.setPixelRatio(0.2); r.setSize(72, 160, false); r.setSize = () => {}; } }).catch(() => {});
}

// Clique via DOM: o mundo 3D atrás do QG satura a thread principal no
// CI (SwiftShader) e o clique por ação do Playwright espera estabilidade
// de animação que nunca vem. O handler real do botão continua provado.
async function domClick(page: Page, selector: string) {
  await page.waitForFunction((sel) => !!document.querySelector(sel), selector, { timeout: 60_000, polling: 500 });
  await page.evaluate((sel) => document.querySelector<HTMLElement>(sel)?.click(), selector);
}

test("QG-War'I oficial: Arsenal abastece PackBack, menu vivo, BanKhaaos gated", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await enterQg(page);
  await shrinkCanvas(page);
  // Arsenal em grade (Lucas 2026-12-27): 5 armamentos/explosivos que
  // ocupam espaço + 17 constantes do coldre (14 + luva/joelheira/coturno,
  // defesa múltipla Lucas 2026-12-28) + 2 slots travados honestos
  const cells = page.locator(".qg-arsenal-cell");
  await expect(cells).toHaveCount(24);
  await expect(page.locator("#wariItemName")).toHaveText("Pistola 9MM");
  // arte oficial: 22 itens renderizados + detalhe com imagem/atributos + soldado real
  await expect(page.locator(".qg-arsenal-img")).toHaveCount(22);
  await expect(page.locator("#wariItemImg")).toBeVisible();
  await expect(page.locator("#wariItemAttrs li")).toHaveCount(4);
  const soldierOk = await page.evaluate(() => {
    const img = document.querySelector<HTMLImageElement>(".qg-soldier-img");
    return !!img && img.complete && img.naturalWidth > 100;
  });
  expect(soldierOk).toBe(true);
  // selecionar rifle e enviar para a PackBack Tática
  await domClick(page, '[data-item-id="rifle"]');
  await expect(page.locator("#wariItemName")).toHaveText("Rifle de Assalto");
  await domClick(page, "#wariToPackBtn");
  await expect(page.locator("#wariStatus")).toContainText("Rifle de Assalto na PackBack Tática");
  const bag = await page.evaluate(() => JSON.parse(localStorage.getItem("KR_WARBAG_V1") || "null"));
  expect(bag.items.map((entry: { id: string }) => entry.id)).toContain("rifle");
  // PackBack grade de 5 espaços: escopeta + pistola somam, sem trocar
  await domClick(page, '[data-item-id="escopeta"]');
  await domClick(page, "#wariToPackBtn");
  await domClick(page, '[data-item-id="pistola"]');
  await domClick(page, "#wariToPackBtn");
  await domClick(page, '[data-qg-card="warbag"]');
  await expect(page.locator("#packbackSummary")).toContainText("3/5 espaços");
  await expect(page.locator("#packbackSummary")).toContainText("coldre sem espaço:");
  await expect(page.locator("#packbackSummary")).toContainText("Faca Nível 1");
  await expect(page.locator("#packbackSummary")).toContainText("Máscara de Gás");
  await expect(page.locator(".qg-packback-slot")).toHaveCount(5);
  await expect(page.locator(".qg-packback-slot.filled")).toHaveCount(3);
  // slot travado não entra
  await domClick(page, '[data-item-id="pilhagem"]');
  await expect(page.locator("#wariToPackBtn")).toBeDisabled();
  // menu oficial: BanKhaaos estrutura gated, sem valor
  await domClick(page, '[data-qg-card="bank"]');
  await expect(page.locator('[data-qg-panel="bank"]')).toContainText("BanKhaaos");
  await expect(page.locator('[data-qg-panel="bank"]')).toContainText("KRC");
  // Página das Guildas pela barra inferior oficial: estandarte real,
  // fundar com perfil, ranking honesto sem número inventado, sair 2 toques
  await domClick(page, ".qg-guild-pos");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Comunidades de Aquartelados");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("100 membros");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Sincronizado com o servidor");
  // Hierarquia oficial + economia gated: quadro completo, nada transacionável
  await expect(page.locator(".qg-guild-rank")).toHaveCount(8);
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Alto Líder");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Cabeças de Prego — até 84");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("500 KRC");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Suborno do Armeiro");
  await expect(page.locator("#guildStore")).toBeHidden();
  await domClick(page, "#guildContributionBtn");
  await expect(page.locator("#guildStore")).toBeVisible();
  await expect(page.locator(".qg-guild-economy button[disabled]")).toHaveCount(6);
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Trincheiras Abertas");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Trincheiras Fechadas");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Critérios de Aceite");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("considerando o XP do candidato");
  // Backend sincronizado (#664): trincheiras/chat/mural vivos no servidor;
  // só a economia KRC segue gated (6 botões desabilitados acima).
  await expect(page.locator(".qg-guild-trenches [disabled]")).toHaveCount(0);
  await expect(page.locator("#guildTrenchesOpenBtn")).toBeEnabled();
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Chat da Guilda");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Mural de Guerra");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Exclusivo para Membros");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Guildas Aliadas Permitidas");
  await expect(page.locator(".qg-guild-chat [disabled]")).toHaveCount(0);
  await expect(page.locator("#guildChatSendBtn")).toBeEnabled();
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Mural de Guerra");
  await expect(page.locator(".qg-guild-mural [disabled]")).toHaveCount(0);
  await expect(page.locator("#guildMuralBtn")).toBeEnabled();
  const bannerOk = await page.evaluate(() => { const img = document.querySelector<HTMLImageElement>(".qg-guild-banner"); return !!img && img.complete && img.naturalWidth > 100; });
  expect(bannerOk).toBe(true);
  await page.fill("#guildName", "Legião KR");
  await page.selectOption("#guildProfile", "precisao");
  await expect(page.locator("#guildCreateCard")).toBeVisible();
  await expect(page.locator("#guildJoinCard")).toBeVisible();
  // Cânone (Lucas, 2026-12-26): bandeira se escolhe uma única vez, na
  // criação, junto do nome; nome e bandeira imutáveis depois. Sem
  // bandeira + confirmação, FUNDAR fica desabilitado.
  await expect(page.locator("[data-banner-id]")).toHaveCount(17);
  await expect(page.locator("#guildCreateBtn")).toBeDisabled();
  await domClick(page, '[data-banner-id="tsunami-arukheea"]');
  await expect(page.locator('[data-banner-id="tsunami-arukheea"]')).toHaveClass(/active/);
  await expect(page.locator("#guildCreateBtn")).toBeDisabled();
  await page.check("#guildImmutableConfirm");
  await expect(page.locator("#guildCreateBtn")).toBeEnabled();
  await domClick(page, "#guildCreateBtn");
  await expect(page.locator("#guildCurrent")).toContainText("Legião KR");
  // Imutável: em guilda não há opção de Estandartes nem descrição
  // textual da bandeira — só o brasão no hero.
  await expect(page.locator("#guildBannerName")).toHaveCount(0);
  await expect(page.locator("#guildBannerGrid")).toBeHidden();
  // Bandeiras fotográficas (#688): o hero é o <img> WebP real da
  // bandeira escolhida, não mais o SVG vetorial reprovado — mesmo
  // invariante (escolhida renderizada no hero), nova representação,
  // provado carregado de verdade (naturalWidth), não só presente.
  await expect(page.locator("#guildBannerHero img.qg-guild-banner")).toHaveCount(1);
  await expect(page.locator("#guildBannerHero img.qg-guild-banner")).toHaveAttribute("src", /guild-banner-tsunami-arukheea\.webp$/);
  await page.locator("#guildBannerHero").scrollIntoViewIfNeeded().catch(() => {});
  await expect.poll(async () => page.evaluate(() => { const img = document.querySelector<HTMLImageElement>("#guildBannerHero img.qg-guild-banner"); return !!img && img.complete && img.naturalWidth > 100; }), { timeout: 30_000 }).toBe(true);
  await expect(page.locator("#guildCurrent")).toContainText("precisao");
  // Lucas 2026-12-24: fundador = posto mais alto; em guilda,
  // Fundar/Entrar somem da tela (paisagem e retrato usam o mesmo render)
  await expect(page.locator("#guildCurrent")).toContainText("Alto Líder — posto mais alto (fundador)");
  await expect(page.locator("#guildTopOccupant")).toContainText("Lucas Thomaz — Alto Líder (servidor)");
  await expect(page.locator("#guildCreateCard")).toBeHidden();
  await expect(page.locator("#guildJoinCard")).toBeHidden();
  await expect(page.locator("#guildLeaveBtn")).toBeVisible();
  // espera o refresh pós-fundação fechar (ranking do servidor) antes de
  // sair: sem isso o refresh em voo ressuscita a guilda após a saída.
  await expect(page.locator("#guildRanking")).toContainText("Legião KR");
  await page.screenshot({ path: "test-results/qg-guildas-paisagem.png", fullPage: true });
  await domClick(page, "#guildLeaveBtn");
  await expect(page.locator("#guildStatus")).toContainText("confirma");
  await domClick(page, "#guildLeaveBtn");
  await expect(page.locator("#guildCurrent")).toContainText("Sem guilda");
  // saiu: Fundar/Entrar voltam
  await expect(page.locator("#guildCreateCard")).toBeVisible();
  await expect(page.locator("#guildJoinCard")).toBeVisible();
  // volta ao Arsenal e screenshot do arranjo oficial (paisagem)
  await domClick(page, '[data-qg-card="wari"]');
  await expect(page.locator('[data-qg-panel="wari"]')).toBeVisible();
  await page.screenshot({ path: "test-results/qg-wari-oficial-paisagem.png", fullPage: true });
});

test("Mapa dos Mundos G100: tocar num mundo mostra o mapa ilustrado dele", async ({ page }) => {
  // Lucas 2026-12-24 19:56 -03: painel era só lista de texto estática.
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 360, height: 800 });
  await enterQg(page);
  await domClick(page, '[data-qg-card="mapa"]');
  await expect(page.locator('[data-qg-panel="mapa"]')).toBeVisible();
  await expect(page.locator("#worldMapArt svg")).toBeVisible();
  await expect(page.locator("#worldMapTitle")).toContainText("CIGKV");
  await domClick(page, '[data-qg-world="Arukheea"]');
  await expect(page.locator("#worldMapTitle")).toContainText("Arukheea");
  await expect(page.locator("#worldMapArt")).toContainText("Cemitério de Baleias");
  await expect(page.locator(".qg-map-poi-chip")).toHaveCount(6);
  await expect(page.locator('[data-qg-world="Arukheea"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#worldMapStatus")).toContainText("Mapa de Arukheea aberto");
  const box = await page.locator("#worldMapFigure").boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeLessThanOrEqual(360);
  await page.screenshot({ path: "test-results/qg-mapa-arukheea-g100.png", fullPage: true });
  await domClick(page, '[data-qg-world="Priadus"]');
  await expect(page.locator("#worldMapTitle")).toContainText("Priadus");
  await expect(page.locator("#worldMapArt")).toContainText("Templo-Pirâmide");
});

test("QG-War'I oficial retrato G100: comando completo sem estourar a tela", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 360, height: 800 });
  await enterQg(page);
  await expect(page.locator(".qg-arsenal-cell")).toHaveCount(24); // 5 + 17 constantes + 2 travados
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/qg-wari-oficial-retrato-g100.png", fullPage: true });
  // Página das Guildas no retrato: cartões empilham desenhados, sem overflow
  await domClick(page, ".qg-guild-pos");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Fundar Guilda");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Hierarquia da Guilda");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Trincheiras da Guilda");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Chat da Guilda");
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("Mural de Guerra");
  const guildOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(guildOverflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/qg-guildas-retrato-g100.png", fullPage: true });
});

// Veredito Lucas 2026-12-23 18:35 BRT (G100, retrato): "Botões
// estáticos ... sem acesso a Guilda". O painel abria, mas acima, fora
// do campo de visão — para o dedo, nada mudava. O domClick sintético
// das provas anteriores não pegava isso. Esta guarda usa TOQUE REAL
// (touchscreen.tap com hit-test no centro do botão) na barra inferior
// em retrato 360×800 e exige o painel da Guilda DENTRO da tela.
test("QG retrato G100: toque real na barra Guilda traz o painel para a tela", async ({ browser }) => {
  test.setTimeout(300_000);
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true,
  });
  const page = await context.newPage();
  try {
    await enterQg(page);
    const btn = page.locator(".qg-guild-pos");
    await btn.scrollIntoViewIfNeeded();
    const box = await btn.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    // hit-test real: o dedo no centro do botão acerta o botão (clip-path
    // e sobreposições incluídos), não um elemento por cima dele.
    const hit = await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y);
      return el?.closest("button")?.className || el?.className || "";
    }, [cx, cy]);
    expect(hit).toContain("qg-guild-pos");
    await page.touchscreen.tap(cx, cy);
    // o painel abre E entra no campo de visão (topo dentro da tela)
    await page.waitForFunction(() => {
      const panel = document.querySelector<HTMLElement>('[data-qg-panel="guild"]');
      if (!panel || panel.classList.contains("hidden")) return false;
      const r = panel.getBoundingClientRect();
      return r.top >= -2 && r.top < window.innerHeight / 2 && r.bottom > 0;
    }, null, { timeout: 30_000, polling: 250 });
    const hero = await page.evaluate(() => {
      const h = document.querySelector<HTMLElement>(".qg-guild-hero h3");
      const r = h?.getBoundingClientRect();
      return { text: h?.textContent || "", top: r?.top ?? -9999, bottom: r?.bottom ?? -9999, vh: window.innerHeight };
    });
    expect(hero.text).toContain("Guildas");
    expect(hero.top).toBeGreaterThanOrEqual(-2);
    expect(hero.bottom).toBeLessThanOrEqual(hero.vh);
    await page.screenshot({ path: "test-results/qg-guildas-toque-real-retrato.png" });
  } finally {
    await context.close();
  }
});

test("mochila fantasma: deitado sustentado o corpo GLB não afunda", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 915, height: 412 });
  await enterQg(page, false);
  await domClick(page, "#qgIncursionBtn");
  await domClick(page, "#rushBtn").catch(() => {});
  // espera o runtime pesado e o corpo GLB real (sem ele o procedural mascara)
  await page.waitForFunction(() => {
    const kr = (window as any).__kr;
    return !!kr?.humanoidPlayer?.bones?.hips;
  }, null, { timeout: 120_000 });
  const hipY = () => page.evaluate(() => {
    const kr = (window as any).__kr;
    const hips = kr.humanoidPlayer.bones.hips;
    const v = new hips.position.constructor();
    hips.getWorldPosition(v);
    return { localY: hips.position.y, worldY: v.y, playerY: kr.sim.player.y, prone: !!kr.sim.player.prone };
  });
  // A bordo do Zu a postura é ignorada por desenho (input stand). No CI
  // (SwiftShader, poucos fps) o relógio da sim anda em câmera lenta e a
  // chegada do vagão 0 (16 s de sim) estoura qualquer espera real — o
  // probe avança o relógio do transporte até a chegada e o protocolo
  // oficial desembarca o jogador no próximo passo da sim.
  await page.evaluate(() => {
    const sim = (window as any).__kr?.sim;
    if (sim?.player?.trainOnboard && typeof sim.trainT === "number") {
      sim.trainT = Math.max(sim.trainT, 17);
    }
  });
  await page.waitForFunction(() => {
    const p = (window as any).__kr?.sim?.player;
    return !!p?.alive && !p.trainOnboard && !p.dropPhase;
  }, null, { timeout: 60_000, polling: 500 });
  await page.evaluate(() => {
    const kr = (window as any).__kr;
    const now = performance.now();
    kr.tapPosture?.(now); // agacha
    kr.tapPosture?.(now + 120); // deita (2 toques na janela de 900 ms)
  });
  await page.waitForTimeout(1500);
  const early = await hipY();
  await page.waitForTimeout(3000); // o tempo que o bug precisava p/ sumir
  const late = await hipY();
  expect(late.prone).toBe(true);
  expect(Math.abs(late.localY - early.localY)).toBeLessThan(0.05);
  expect(late.worldY).toBeGreaterThan(late.playerY - 0.35);
  await page.screenshot({ path: "test-results/mochila-fantasma-prone.png" });
});

test("Guildas legado G100: sessão nasce no cartão e fundador vira Alto Líder", async ({ page }) => {
  // Lucas 2026-12-24: conta já logada sem token + guilda criada antes
  // do cânone gravada como "membro" = Alto Líder vago. Confirmar a
  // senha uma vez cria a sessão, migra e posiciona o fundador no topo.
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 360, height: 800 });
  let guild: Record<string, unknown> | null = null;
  const view = { id: "g1", name: "Esquadrão Comandos BR", profile: null, memberCount: 1, capacity: 100, score: 0,
    trenches: { open: true, minXp: 0, allies: [] },
    leader: { userId: "u1", name: "Lucas Thomaz", role: "alto-lider", roleLabel: "Alto Líder", xp: 0 },
    command: { gestor: null, estrategista: null, executor: null, analista: null, "head-hunter": null },
    coordination: { espioes: [], armeiros: [], especialistas: [] },
    members: [{ userId: "u1", name: "Lucas Thomaz", role: "alto-lider", roleLabel: "Alto Líder", xp: 0 }],
    myRole: "alto-lider" };
  await page.route("**/auth/**", async (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ token: "e2e-token", user: { id: "u1" } }) }));
  await page.route("**/guilds**", async (route) => {
    const req = route.request(); const path = new URL(req.url()).pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/guilds/me" && req.method() === "GET") return json({ guild, user: { id: "u1", xp: 0 } });
    if (path === "/guilds/join") return json({ error: "guild_not_found" }, 404);
    if (path === "/guilds" && req.method() === "POST") { guild = view; return json({ guild }); }
    if (path === "/guilds" && req.method() === "GET") return json({ guilds: guild ? [{ ...view, leaderName: "Lucas Thomaz" }] : [] });
    if (path === "/guilds/me/chat") return json({ messages: [] });
    if (path === "/guilds/me/mural") return json({ posts: [] });
    return json({ guild });
  });
  await page.addInitScript(() => {
    localStorage.setItem("KR_PLATFORM_ACCOUNT_V1", JSON.stringify({
      v: 1, name: "Lucas Thomaz", email: "lucas@khaaos.run",
      salt: "00112233445566778899aabbccddeeff",
      passwordHash: "aa65a1a13e079396b4893dabed76ee7e627ba95ca79601e1dcaf20339d5e0263",
      rank: "ZHEERS", xp: 0, guild: "Esquadrão Comandos BR", guildProfile: null, guildRole: "membro",
      specialization: null, enlistedAt: 1, createdAt: 1,
    }));
    localStorage.setItem("KR_PLATFORM_SESSION_V1", JSON.stringify({ email: "lucas@khaaos.run", at: 1 }));
    localStorage.removeItem("KR_SERVER_SESSION_V1");
  });
  await page.goto(`${BASE}/?scenario=CIGKV&view=tps&fx=0&avatar=off&liveaction=off&q=low`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const skip = document.querySelector<HTMLElement>("#openingSkip");
    const cont = document.querySelector<HTMLElement>("#freezeContinue");
    const vis = (el: HTMLElement | null) => !!el && !el.closest(".hidden") && el.offsetParent !== null;
    return vis(skip) || vis(cont);
  }, null, { timeout: 60_000, polling: 500 });
  await page.evaluate(() => { const s = document.querySelector<HTMLElement>("#openingSkip"); if (s && !s.closest(".hidden")) s.click(); });
  await page.waitForFunction(() => { const c = document.querySelector<HTMLElement>("#freezeContinue"); return !!c && !c.closest(".hidden") && c.offsetParent !== null; }, null, { timeout: 60_000, polling: 500 });
  // Mesmo gate 18+ da retomada (#735): confirma antes de continuar.
  await page.evaluate(() => {
    const age = document.querySelector<HTMLInputElement>("#freezeAgeConfirmed");
    if (age && !age.checked) age.click();
    document.querySelector<HTMLElement>("#freezeContinue")?.click();
  });
  await expect(page.locator(".qg-title")).toHaveText("KHAOS RUN - QG", { timeout: 30_000 });
  await domClick(page, ".qg-guild-pos");
  await expect(page.locator("#guildSyncCard")).toBeVisible();
  await expect(page.locator("#guildTopOccupant")).toContainText("Sem sessão do servidor — confirme para sincronizar");
  // Lucas 2026-12-25: sem senha — botão Confirmar, já logado.
  await expect(page.locator("#guildSyncPassword")).toHaveCount(0);
  await expect(page.locator("#guildSyncBtn")).toHaveText("CONFIRMAR");
  await domClick(page, "#guildSyncBtn");
  await expect(page.locator("#guildTopOccupant")).toContainText("Lucas Thomaz — Alto Líder (servidor)", { timeout: 30_000 });
  await expect(page.locator("#guildCurrent")).toContainText("Alto Líder — posto mais alto (fundador)");
  await expect(page.locator("#guildSyncCard")).toBeHidden();
});

// Veredito Lucas 2026-12-25 (G100): "Packbag não permite mudar ou
// selecionar outra arma" + "faca não encontrada". Toque REAL no retrato:
// abrir Packbag, tocar no rifle (HUD vira M4 com pente), reabrir e tocar
// na faca do coldre (HUD vira Faca Nível 1, munição ∞).
test("Packbag G100: figuras equipam rifle, faca, Kravmaga e usam bandagem", async ({ browser }) => {
  test.setTimeout(420_000);
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true,
  });
  const page = await context.newPage();
  try {
    await enterQg(page);
    await page.evaluate(() => localStorage.setItem("KR_WARBAG_V1", JSON.stringify({
      items: [{ id: "rifle", qty: 1 }, { id: "pistola", qty: 1 }, { id: "granada", qty: 2 }, { id: "mina", qty: 1 }],
    })));
    await domClick(page, "#qgIncursionBtn");
    await domClick(page, "#rushBtn").catch(() => {});
    await page.waitForFunction(() => !!(window as any).__kr?.sim?.player, null, { timeout: 120_000, polling: 500 });
    await page.waitForFunction(() => { const sl=(window as any).__kr.sim.player.slots; return sl[1]==="g19" && sl[2]==="m4" && sl[3]==="faca"; }, null, { timeout: 30_000, polling: 250 });
    await shrinkCanvas(page);
    const tapReal = async (selector: string) => {
      console.log(`packbag tap ${selector}`);
      const el = page.locator(selector);
      // Painel rola por dentro: centralizar no contêiner antes do toque
      // real, senão figura do coldre fica fora da área tocável.
      await el.evaluate((node: any) => node.scrollIntoView({ block: "center", inline: "center" })).catch(() => {});
      await page.waitForTimeout(120);
      const box = await el.boundingBox();
      expect(box).not.toBeNull();
      const cx = box!.x + box!.width / 2, cy = box!.y + box!.height / 2;
      const hit = await page.evaluate(([x, y]) => {
        const node = document.elementFromPoint(x, y);
        return node?.closest("[data-packbag-weapon],[data-packbag-use],#packbagBtn")?.id
          || node?.closest("[data-packbag-weapon]")?.getAttribute("data-packbag-weapon")
          || node?.closest("[data-packbag-use]")?.getAttribute("data-packbag-use") || "";
      }, [cx, cy]);
      expect(hit).not.toBe("");
      console.log(`packbag hit ${selector} ${hit} ${cx},${cy}`);
      await page.touchscreen.tap(cx, cy);
      console.log(`packbag tapped ${selector}`);
    };
    await tapReal("#packbagBtn");
    await expect(page.locator(".packbag-qg-img")).toHaveCount(21); // 4 espaços + 17 constantes, só figuras
    // Defesa múltipla borda azul (Lucas 2026-12-28): 5 peças equipáveis
    // ao mesmo tempo; colete+capacete nascem equipados, luva soma sem
    // desequipar os demais (arma é uma por vez, amarela).
    await expect(page.locator(".packbag-qg-item.defense")).toHaveCount(5);
    await expect(page.locator(".packbag-qg-item.defense-on")).toHaveCount(2);
    await tapReal('[data-packbag-use="luva"]');
    await page.waitForFunction(() => { const d = (window as any).__kr.sim.player.defenseEquipped; return d?.luva === true && d?.colete === true && d?.capacete === true; }, null, { timeout: 30_000, polling: 250 });
    await expect(page.locator(".packbag-qg-item.defense-on")).toHaveCount(3);
    await page.waitForFunction(() => [...document.querySelectorAll(".packbag-qg-img")].every((img: any) => img.complete && img.naturalWidth > 0), null, { timeout: 30_000, polling: 250 });
    console.log("packbag figures loaded");
    const panelBox = await page.locator("#packbagPanel").boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox!.x).toBeGreaterThanOrEqual(0);
    expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(360);
    console.log("packbag before screenshot portrait");
    await page.screenshot({ path: "test-results/packbag-resumo-retrato-g100.png", timeout: 30_000 });
    console.log("packbag after screenshot portrait");
    await page.setViewportSize({ width: 800, height: 360 });
    await page.waitForTimeout(250);
    for (const sel of ['[data-packbag-weapon="faca"]', '[data-packbag-weapon="kravmaga"]']) {
      const box = await page.locator(sel).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(360);
    }
    console.log("packbag before screenshot landscape");
    await page.screenshot({ path: "test-results/packbag-resumo-paisagem-g100.png", timeout: 30_000 });
    console.log("packbag after screenshot landscape");
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.locator('[data-packbag-weapon="m4"]')).toHaveAttribute("aria-label", /Rifle de Assalto/);
    await expect(page.locator('[data-packbag-weapon="faca"]')).toHaveAttribute("aria-label", /Faca Nível 1/);
    await expect(page.locator('[data-packbag-use="mascara-gas"]')).toHaveCount(1);
    await tapReal('[data-packbag-weapon="m4"]');
    await page.waitForFunction(() => (window as any).__kr.sim.player.weapon === "m4", null, { timeout: 30_000, polling: 250 });
    await expect(page.locator("#weaponName")).toContainText("M4");
    await expect(page.locator("#ammoMag")).toHaveText("30");
    await tapReal("#packbagBtn");
    await expect(page.locator('[data-packbag-weapon="m4"]')).toHaveClass(/equipped/);
    await tapReal('[data-packbag-weapon="faca"]');
    await page.waitForFunction(() => (window as any).__kr.sim.player.weapon === "faca", null, { timeout: 30_000, polling: 250 });
    await expect(page.locator("#weaponName")).toContainText("Faca Nível 1");
    await expect(page.locator("#ammoMag")).toHaveText("∞");
    await tapReal("#packbagBtn");
    await tapReal('[data-packbag-weapon="kravmaga"]');
    await page.waitForFunction(() => (window as any).__kr.sim.player.weapon === "kravmaga", null, { timeout: 30_000, polling: 250 });
    await expect(page.locator("#weaponName")).toContainText("Kravmaga");
    await page.evaluate(() => { const p = (window as any).__kr.sim.player; p.life = 70; });
    await tapReal("#packbagBtn");
    await tapReal('[data-packbag-use="bandagem"]');
    await page.waitForFunction(() => (window as any).__kr.sim.player.life === 100, null, { timeout: 30_000, polling: 250 }); // bandagem +50%
    await tapReal("#packbagBtn");
    await tapReal('[data-packbag-use="mascara-gas"]');
    await page.waitForFunction(() => (window as any).__kr.sim.player.gasMaskEquipped === true, null, { timeout: 30_000, polling: 250 });
    // Toggle de defesa/máscara mantém o painel aberto (equipar várias
    // peças e ver a borda azul, Lucas 2026-12-28): g19 toca direto,
    // sem reabrir pelo #packbagBtn (que fecharia o painel).
    await expect(page.locator("#packbagPanel")).toBeVisible();
    await tapReal('[data-packbag-weapon="g19"]');
    await page.waitForFunction(() => (window as any).__kr.sim.player.weapon === "g19", null, { timeout: 30_000, polling: 250 });
    await expect(page.locator("#weaponName")).toContainText("Pistola");
    await page.screenshot({ path: "test-results/packbag-arma-faca-g100.png" });
  } finally {
    await context.close();
  }
});
