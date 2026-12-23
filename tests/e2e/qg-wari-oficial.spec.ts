// Screenshot guard do QG-War'I oficial + mochila fantasma
// (veredito Lucas 2026-12-23: Painel genérico reprovado, corpo sumido
// deitado). Sobe o vite do game-runtime (o runtime deployado em
// gcodegames.top), semeia conta local alistada, entra no QG e prova:
// 1) Arsenal do War'I em grade + Item Description + PackBack Tática;
// 2) menu oficial sem botão morto; BanKhaaos abre o cofre KRC real;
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

async function enterQg(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("KR_PLATFORM_ACCOUNT_V1", JSON.stringify({
      v: 1, name: "Lucas Thomaz", email: "lucas@khaaos.run", salt: "00",
      passwordHash: "ff", rank: "ZHEERS", xp: 120, guild: null,
      specialization: null, enlistedAt: 1, createdAt: 1,
    }));
    localStorage.setItem("KR_PLATFORM_SESSION_V1", JSON.stringify({ email: "lucas@khaaos.run", at: 1 }));
  });
  await page.goto(`${BASE}/?scenario=CIGKV&view=tps`, { waitUntil: "domcontentloaded" });
  // A abertura avança sozinha em 7 s e o mundo 3D pesado atrás do QG
  // trava a thread principal no CI (SwiftShader): clique por ação do
  // Playwright estoura esperando estabilidade. Clique via DOM nos dois
  // passos do ritual (pular se ainda estiver na abertura, continuar).
  await page.waitForFunction(() => {
    const skip = document.querySelector<HTMLElement>("#openingSkip");
    const cont = document.querySelector<HTMLElement>("#freezeContinue");
    const vis = (el: HTMLElement | null) => !!el && !el.closest(".hidden") && el.offsetParent !== null;
    return vis(skip) || vis(cont);
  }, null, { timeout: 60_000 });
  await page.evaluate(() => {
    const skip = document.querySelector<HTMLElement>("#openingSkip");
    if (skip && !skip.closest(".hidden")) skip.click();
  });
  await page.waitForFunction(() => {
    const cont = document.querySelector<HTMLElement>("#freezeContinue");
    return !!cont && !cont.closest(".hidden") && cont.offsetParent !== null;
  }, null, { timeout: 60_000 });
  await page.evaluate(() => document.querySelector<HTMLElement>("#freezeContinue")?.click());
  await expect(page.locator(".qg-title")).toHaveText("KHAOS RUN - QG", { timeout: 30_000 });
}

test("QG-War'I oficial: Arsenal abastece PackBack, menu vivo, BanKhaaos gated", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route("**/api/bank", (route) => route.fulfill({ json: { weaponsBalance: "100.00", bonusBalance: "25.50", fbmBalance: "0.00" } }));
  await page.route("**/api/bank/transactions", (route) => route.fulfill({ json: [{ id: 1, type: "bonus", description: "Bônus de alistamento", amountKrc: "25.50" }] }));
  await enterQg(page);
  // Arsenal em grade (9 itens + 2 slots travados honestos)
  const cells = page.locator(".qg-arsenal-cell");
  await expect(cells).toHaveCount(11);
  await expect(page.locator("#wariItemName")).toHaveText("Pistola 9MM");
  // selecionar rifle e enviar para a PackBack Tática
  await page.locator('[data-item-id="rifle"]').click();
  await expect(page.locator("#wariItemName")).toHaveText("Rifle de Assalto");
  await page.getByRole("button", { name: "ENVIAR PARA A PACKBACK TÁTICA" }).click();
  await expect(page.locator("#wariStatus")).toContainText("Rifle de Assalto na PackBack Tática");
  const bag = await page.evaluate(() => JSON.parse(localStorage.getItem("KR_WARBAG_V1") || "null"));
  expect(bag.armory).toBe("rifle");
  // slot travado não entra
  await page.locator('[data-item-id="pilhagem"]').click();
  await expect(page.locator("#wariToPackBtn")).toBeDisabled();
  // menu oficial: BanKhaaos abre o cofre real (veredito 2026-12-23:
  // card caía em placeholder "Em breve" gated)
  await page.getByRole("button", { name: "BanKhaaos", exact: true }).click();
  await expect(page.locator("#bankTotal")).toContainText("125,50 KRC NO COFRE");
  await expect(page.locator('[data-qg-panel="bank"]')).toContainText("Conta Principal");
  await expect(page.locator('[data-qg-panel="bank"]')).toContainText("Conta Bônus");
  await expect(page.locator('[data-qg-panel="bank"]')).toContainText("FBM — Fundo Battle Million");
  await expect(page.locator('[data-qg-panel="bank"]')).toContainText("Bônus de alistamento");
  await expect(page.locator('[data-qg-panel="bank"]')).not.toContainText("Em breve");
  await expect(page.locator('[data-qg-panel="bank"]')).not.toContainText("gated");
  await expect(page.locator('[data-qg-panel="bank"]')).not.toContainText("US$");
  // Guilda pela barra inferior oficial
  await page.locator(".qg-guild-pos").click();
  await expect(page.locator('[data-qg-panel="guild"]')).toContainText("até 100 membros");
  // volta ao Arsenal e screenshot do arranjo oficial (paisagem)
  await page.getByRole("button", { name: "War'I — Inventário de Guerra" }).click();
  await expect(page.locator('[data-qg-panel="wari"]')).toBeVisible();
  await page.screenshot({ path: "test-results/qg-wari-oficial-paisagem.png", fullPage: true });
});

test("QG-War'I oficial retrato G100: comando completo sem estourar a tela", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 360, height: 800 });
  await enterQg(page);
  await expect(page.locator(".qg-arsenal-cell")).toHaveCount(11);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/qg-wari-oficial-retrato-g100.png", fullPage: true });
});

test("mochila fantasma: deitado sustentado o corpo GLB não afunda", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 915, height: 412 });
  await enterQg(page);
  await page.getByRole("button", { name: /ENTRAR EM PARTIDA/ }).click();
  await page.locator("#rushBtn").click({ timeout: 30_000 }).catch(() => {});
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
  }, null, { timeout: 60_000 });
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
