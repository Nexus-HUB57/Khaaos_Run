# Olho mostrar senha + conta do aparelho sem beco

Lucas, 2026-12-22 08:38 BRT (G100): tentou cadastrar outra conta e
bateu em "Já tem conta neste aparelho" — "seria a sua conta rs" — e
pediu: "tem como deixarmos o 'Mostrar Senha' na Senha?".

## Estado real encontrado

- A conta é local-first: mora no `localStorage` do navegador
  (`KR_PLATFORM_ACCOUNT_V1`), uma por aparelho/navegador, sem servidor
  de identidade ainda. Não existe conta "do Lucas" nem "do Ben57" no
  servidor: no celular dele já existia a conta dele; no navegador de
  teste não existia nenhuma ("Conta não encontrada neste aparelho").
- O cadastro bloqueava e-mail diferente sem dizer qual conta existe e
  mandava apagar no QG — mas apagar só existia dentro do QG, depois de
  logar. Esquecer a senha = beco: não entra, não cadastra, não apaga.
- Cadastrar de novo com o **mesmo** e-mail sobrescrevia em silêncio:
  nome, XP e alistamento zerados e senha trocada, sem aviso.
- Os três campos de senha (`regPassword`, `loginPassword` e
  `loginPass` do modal de inserção) eram `type="password"` sem olho.
- A senha em si já estava bem guardada (sal + PBKDF2-SHA256 via
  WebCrypto, nunca texto puro) e isso não muda.

## Correção

1. **Olho mostrar/ocultar nos três campos**: botão com SVG de olho,
   alvo de toque mínimo 48×48 px, nasce oculto, `aria-pressed` e
   rótulos "Mostrar senha"/"Ocultar senha", re-oculta ao trocar de
   tela e ao enviar o formulário. Autocomplete e hash intactos.
2. **Conta existente visível**: nas telas de cadastro e login, caixa
   "Conta neste aparelho: Nome (e-mail)" com caminho claro — entrar
   com ela (login nasce com o e-mail preenchido) ou apagar/trocar.
3. **Apagar/trocar com confirmação explícita** fora do QG: primeiro
   toque arma ("CONFIRMAR: APAGAR CONTA DESTE APARELHO") avisando que
   nome/XP/alistamento locais somem; segundo toque apaga conta e
   sessão. O apagar do QG ganhou a mesma confirmação.
4. **Fim da sobrescrita silenciosa**: com conta existente, cadastro é
   bloqueado com qualquer e-mail, inclusive o mesmo, nomeando a conta
   e os caminhos. Nada é zerado sem confirmação.

## Prova

- Guarda em `game-runtime/test/cadastro-alistamento-plataforma.test.js`
  ("olho senha + conta do aparelho visível, sem sobrescrita
  silenciosa"): vermelha antes (sem olho no HTML), verde depois —
  três olhos nascendo ocultos, alternância + re-ocultação ao trocar
  de tela, conta visível nas duas telas, login pré-preenchido,
  cadastro com mesmo/outro e-mail sem tocar na conta (XP intacto),
  apagar em dois toques removendo conta e sessão.
- Lote afetado e build de produção rodados localmente (ver PR).

## Roteiro de reteste no G100 (após merge + deploy + BUILD novo no F3)

1. Cadastro e login: tocar no olho mostra a senha; tocar de novo,
   trocar de tela ou enviar re-oculta. Idem no modal de inserção.
2. Com conta no aparelho, cadastro e login mostram qual conta é.
3. Tentar cadastrar outra (mesmo e-mail ou outro): bloqueia nomeando
   a conta, sem zerar nada.
4. Apagar/trocar: primeiro toque pede confirmação, segundo apaga e
   libera cadastrar outra conta.
