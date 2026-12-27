// Khaaos Run — boot vivo do modal de inserção ("botões estáticos", 2026-12-15).
//
// Incidente (G100 do Lucas, BUILD ff756a3): modal visível, teatro só com
// CIGKV/Barburhen (HTML estático), operativo em "CARREGANDO…" e botões
// sem resposta. Causa: seletores e handlers só eram ligados no fim do
// construtor do Game3D, depois da construção síncrona do mundo 5×, e o
// bootstrap não tinha captura de erro — qualquer exceção/travamento/
// demora no aparelho deixava o modal morto em silêncio.
//
// Contrato deste módulo (guardado por test/boot-morto.test.js):
//  1. Seletores e botões do modal nascem vivos ANTES da construção
//     pesada — o jogador sempre vê os 5 mundos e os operativos.
//  2. Clique de entrada durante o carregamento é enfileirado 1× e
//     aplicado quando o jogo fica pronto; depois disso quem responde
//     é o HUD (sem duplicar startMatch).
//  3. Falha de boot aparece na tela com ação de recarregar.
// Sem imports: mora no chunk leve game-bootstrap (vite.game-chunks.json)
// p/ o bootstrap.js ligar o modal antes de baixar o runtime pesado;
// main3d (pack-00) importa daí sem ciclo.

// Os 5 mundos canônicos p/ o shell leve — espelho guardado em teste
// contra scenarios.js (rótulos nunca dessincronizam em silêncio).
export const BOOT_SCENARIOS = Object.freeze([
  { id: 'CIGKV', label: 'CIGKV — Campo de Instrução', shortLabel: 'CIGKV', mapLabel: 'Khaaos Ville' },
  { id: 'Barburhen', label: 'Barburhen — O Mundo da Destruição', shortLabel: 'BARBURHEN / W1', mapLabel: 'Ruínas Urbanas de Barburhen' },
  { id: 'Priadus', label: 'Priadus — A Floresta da Escuridão', shortLabel: 'PRIADUS / W2', mapLabel: 'Selva Hostil de Priadus' },
  { id: 'Ckesalth', label: 'Ckesalth — O Deserto das Almas Esquecidas', shortLabel: 'CKESALTH / W3', mapLabel: 'Refinaria de Ckesalth' },
  { id: 'Arukheea', label: 'Arukheea — A Ilha dos Gritos Calados', shortLabel: 'ARUKHEEA / W4', mapLabel: 'Ilha dos Gritos Calados' },
]);

export function setBootStatus({ doc = document, text }) {
  const status = doc.querySelector('#contentSelectionStatus');
  if (status) status.textContent = text;
}

export function populateBootSelectors({ doc = document, scenarios, operatives, scenarioId, selectedOperativeId, onScenarioChange = null }) {
  const scenarioSelect = doc.querySelector('#scenarioSelect');
  if (scenarioSelect) {
    scenarioSelect.replaceChildren(...Object.values(scenarios).map((scenario) => {
      const option = doc.createElement('option');
      option.value = scenario.id.toLowerCase();
      option.textContent = scenario.label;
      return option;
    }));
    scenarioSelect.value = String(scenarioId).toLowerCase();
    if (onScenarioChange && !scenarioSelect.dataset.bootBound) {
      scenarioSelect.dataset.bootBound = '1';
      scenarioSelect.addEventListener('change', () => onScenarioChange(scenarioSelect.value));
    }
  }
  const scenario = Object.values(scenarios).find((s) => s.id === scenarioId);
  const scenarioName = doc.querySelector('#scenarioName');
  if (scenarioName && scenario) scenarioName.textContent = `${scenario.shortLabel} // ${scenario.mapLabel}`;
  if (scenario) doc.title = `Khaaos Run // Battle Royale 3D — ${scenario.label}`;

  const select = doc.querySelector('#operativeSelect');
  if (select) {
    const visibleOperatives = operatives.filter((operative) => operative.selectable !== false);
    select.replaceChildren(...visibleOperatives.map((operative) => {
      const option = doc.createElement('option');
      option.value = operative.id;
      option.textContent = operative.officerWeapon
        ? `★ ${operative.codename} — ${operative.rank} · INSÍGNIA OCE`
        : `${operative.codename} — ${operative.rank}`;
      if (operative.officerWeapon) option.dataset.officer = '1';
      return option;
    }));
    if (selectedOperativeId) select.value = selectedOperativeId;
    const operativeLabel = doc.querySelector('label[for="operativeSelect"]');
    const avatarCount = visibleOperatives.filter((operative) => !operative.officerWeapon).length;
    const officerCount = visibleOperatives.filter((operative) => Boolean(operative.officerWeapon)).length;
    if (operativeLabel && (avatarCount || officerCount)) {
      const parts = [];
      if (avatarCount) parts.push(`${avatarCount} ${avatarCount === 1 ? 'AVATAR' : 'AVATARES'}`);
      if (officerCount) parts.push(`${officerCount} ${officerCount === 1 ? 'INSÍGNIA OCE' : 'INSÍGNIAS OCE'}`);
      operativeLabel.textContent = `OPERATIVO · ${parts.join(' · ')}`;
    }
  }
}

// Liga APERTAR CINTO / SALTAR NO CAOS antes do jogo existir. O primeiro
// clique enfileira a entrada; cliques seguintes durante o carregamento
// são ignorados (feedback no status). Retorna unbind p/ o bootstrap
// desligar ao ficar pronto — aí o HUD assume sem duplicar.
export function bindBootEntry({ doc = document, onQueued, isReady = () => false }) {
  let queued = false;
  const bindings = [];
  for (const [selector, entry] of [['#beltBtn', 'belt'], ['#rushBtn', 'rush']]) {
    const btn = doc.querySelector(selector);
    if (!btn) continue;
    const handler = () => {
      if (queued || isReady()) return; // pronto: quem responde é o HUD
      queued = true;
      setBootStatus({ doc, text: 'Entrada registrada — carregando o mundo…' });
      onQueued(entry);
    };
    btn.addEventListener('click', handler);
    bindings.push([btn, handler]);
  }
  return () => { for (const [btn, handler] of bindings) btn.removeEventListener('click', handler); };
}

export function showBootError({ doc = document, error }) {
  const detail = error?.message ? ` (${error.message})` : '';
  setBootStatus({ doc, text: `O carregamento falhou${detail}. Toque em RECARREGAR para tentar de novo.` });
  const reloadBtn = doc.querySelector('#bootReloadBtn');
  if (reloadBtn) {
    reloadBtn.classList.remove('hidden');
    if (!reloadBtn.dataset.bootBound) {
      reloadBtn.dataset.bootBound = '1';
      reloadBtn.addEventListener('click', () => location.reload());
    }
  }
}
