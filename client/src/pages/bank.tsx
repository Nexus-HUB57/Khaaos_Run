import { useState } from "react";
import { useBank, useTransactions, useTransfer } from "@/hooks/use-bank";
import { useLoans, useRequestLoan, usePayLoan } from "@/hooks/use-loans";
import { CyberCard } from "@/components/cyber-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Wallet, Award, AlertTriangle, TrendingUp, CreditCard, Loader2, ShieldCheck, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { computeLoanTerms } from "@shared/money";
import { KRC_ACCOUNTS, KRC_COIN, formatKrcAmount, formatKrcMinorUnits, sumKrcAmounts } from "@shared/krc";
import { KRC_PURCHASE_ACKNOWLEDGEMENT } from "@shared/krcPurchase";
import "./bank.css";
import { cn } from "@/lib/utils";
import { useCreateStripeCheckout, useStripeKrcCatalog, useStripePaymentOrder, type PaymentOrder } from "@/hooks/use-stripe-payments";

export default function Bank() {
  const bankQuery = useBank();
  const { data: bank } = bankQuery;
  const transactionsQuery = useTransactions();
  const { data: transactions } = transactionsQuery;
  const { data: loans } = useLoans();
  const returnParams = new URLSearchParams(window.location.search);
  const paymentReturn = returnParams.get("payment");
  const paymentOrderId = returnParams.get("orderId");
  const paymentOrderQuery = useStripePaymentOrder(paymentOrderId, paymentReturn === "success");

  const balances = [bank?.weaponsBalance, bank?.bonusBalance, bank?.fbmBalance];
  const totalKrc = bank ? sumKrcAmounts(balances) : null;

  return (
    <div className="bankhaaos space-y-6">
      <section className="bk-vault" aria-label="Bankhaaos, casa da KRC">
        <div className="bk-rivets" aria-hidden="true" />
        <div className="bk-hero">
          <div className="bk-coin" aria-hidden="true"><img src={KRC_COIN.emblemAsset} alt="" /></div>
          <div>
            <h1 className="bk-title">Bankhaaos</h1>
            <p className="bk-sub">{KRC_COIN.name} · moeda exclusiva do Khaaos Run</p>
            {bankQuery.isLoading ? (
              <p className="bk-total" role="status">Abrindo o cofre…</p>
            ) : bankQuery.isError || !bank ? (
              <div className="bk-state" role="alert">
                <p>Não foi possível ler seu saldo no servidor. Nenhum valor é exibido sem confirmação.</p>
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void bankQuery.refetch()}>TENTAR DE NOVO</Button>
              </div>
            ) : (
              <>
                <p className="bk-total">{totalKrc ?? "—"} <small>KRC NO COFRE</small></p>
                <p className="bk-note">
                  1 KRC = 100 centi-KRC. Saldo interno de jogo, autoritativo no servidor e
                  registrado no ledger do Bankhaaos — sem cotação externa, sem saque e sem
                  promessa de dinheiro real.
                </p>
              </>
            )}
          </div>
        </div>
        {bank && (
          <div className="bk-accounts">
            {KRC_ACCOUNTS.map((account, index) => (
              <article className="bk-account" key={account.id}>
                <h3>{account.name}</h3>
                <p className="bk-balance">{formatKrcAmount(balances[index]) ?? "—"} <small>KRC</small></p>
                <p className="bk-role">{account.role}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <PaymentReturnNotice payment={paymentReturn} orderQuery={paymentOrderQuery} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Operations Panel */}
        <div className="lg:col-span-2 space-y-6">
          <Tabs defaultValue="transfer" className="w-full">
            <TabsList className="w-full grid grid-cols-2 bg-black/40 border border-border/40 p-1 h-auto rounded-none">
              <TabsTrigger value="transfer" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary font-display tracking-widest py-2 text-xs rounded-none">TRANSFERIR</TabsTrigger>
              <TabsTrigger value="loans" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary font-display tracking-widest py-2 text-xs rounded-none">EMPRÉSTIMOS</TabsTrigger>
            </TabsList>

            <TabsContent value="transfer" className="mt-4">
              <TransferPanel />
            </TabsContent>

            <TabsContent value="loans" className="mt-4">
              <LoansPanel loans={loans || []} />
            </TabsContent>
          </Tabs>

          <CyberCard title="EXTRATO DO COFRE" subtitle="ÚLTIMAS 50 MOVIMENTAÇÕES REGISTRADAS">
            {transactionsQuery.isLoading ? (
              <p className="bk-state" role="status">Lendo o ledger…</p>
            ) : transactionsQuery.isError ? (
              <div className="bk-state" role="alert">
                <p>Extrato indisponível agora. Seu saldo não foi alterado por esta leitura.</p>
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void transactionsQuery.refetch()}>TENTAR DE NOVO</Button>
              </div>
            ) : !transactions?.length ? (
              <p className="bk-state">Nenhuma movimentação registrada ainda. Quando a KRC entrar ou sair, ela aparece aqui com a operação do ledger.</p>
            ) : (
              <div className="bk-statement">
                {transactions.map((tx) => (
                  <article className="bk-tx" key={tx.id}>
                    <div>
                      <p className="bk-tx-type">{tx.type}</p>
                      {tx.description && <p className="bk-tx-desc">{tx.description}</p>}
                    </div>
                    <p className="bk-tx-amount">{formatKrcAmount(tx.amountKrc) ?? "—"} KRC</p>
                    <p className="bk-tx-meta">{tx.operationId ? `op ${tx.operationId.slice(0, 8)}` : "sem operação"}</p>
                    <p className="bk-tx-meta">{tx.timestamp ? format(new Date(tx.timestamp), "dd/MM/yyyy HH:mm") : ""}</p>
                  </article>
                ))}
              </div>
            )}
          </CyberCard>
        </div>

        {/* Info Panel */}
        <div className="lg:col-span-1 space-y-5">
          <CyberCard title="KRC DE JOGO" subtitle="MOEDA INTERNA — SEM COTAÇÃO EXTERNA" variant="gold">
            <div className="space-y-4">
              <div className="text-[11px] text-muted-foreground p-3 border border-dashed border-border/30 font-mono leading-relaxed tracking-wide space-y-2">
                <p className="font-bold text-foreground">MOEDA VIRTUAL DO JOGO:</p>
                <p>KRC serve apenas para recursos e progressão dentro do Khaaos Run. Não representa USD, não é resgatável e não tem cotação externa.</p>
                <p>Pacotes opcionais usam checkout hospedado do Stripe (Pix ou cartão, conforme disponibilidade). O KRC só é creditado após confirmação server-side; não há saque, conversão de volta nem prêmio externo.</p>
                <p>O FBM é o registro interno do Fundo Battle Million: protegido das pilhagens em batalha, sem valor ou prêmio externo.</p>
              </div>
            </div>
          </CyberCard>

          <CyberCard title="RESUMO CONTA KR" subtitle="ACCOUNT KR STATUS">
            <div className="space-y-3">
              {[
                { label: "Conta Principal", sublabel: "Operação e arsenal", icon: Wallet, color: "text-primary" },
                { label: "Conta Bônus", sublabel: "Recompensas internas", icon: Award, color: "text-accent" },
                { label: "FBM", sublabel: "Fundo Battle Million — registro interno", icon: TrendingUp, color: "text-purple-400" },
              ].map(a => (
                <div key={a.label} className="flex items-center gap-3 p-2.5 border border-border/30 bg-black/20">
                  <a.icon className={cn("w-4 h-4 shrink-0", a.color)} />
                  <div>
                    <p className="text-xs font-display font-bold text-foreground tracking-widest">{a.label}</p>
                    <p className="text-[10px] font-mono text-muted-foreground tracking-widest">{a.sublabel}</p>
                  </div>
                </div>
              ))}
            </div>
          </CyberCard>
        </div>
      </div>
      <KrcPackStore />
    </div>
  );
}

function KrcPackStore() {
  const { data: catalog, isLoading, isError } = useStripeKrcCatalog();
  const checkout = useCreateStripeCheckout();
  const [accepted, setAccepted] = useState(false);
  const live = catalog?.mode === "live";

  const beginCheckout = (productId: string) => {
    if (!catalog || !accepted) return;
    checkout.mutate({ productId, termsVersion: catalog.termsVersion }, {
      onSuccess: ({ checkoutUrl }) => window.location.assign(checkoutUrl),
    });
  };

  return (
    <CyberCard title="PACOTES FIXOS DE KRC" subtitle={live ? "STRIPE CHECKOUT // SALDO REAL → KRC INTERNO" : "STRIPE CHECKOUT // AMBIENTE DE TESTE"} variant="gold">
      <div className="space-y-4">
        <div className="flex items-start gap-3 border border-primary/20 bg-primary/5 p-3 text-[11px] font-mono leading-relaxed text-muted-foreground" role="note">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          {live ? (
            <p><strong className="text-foreground">Compra real:</strong> o valor em reais compra KRC interno do jogo. Sem saque, sem conversão de volta e sem prêmio externo. O saldo só muda após confirmação assinada do provedor.</p>
          ) : (
            <p><strong className="text-foreground">Sandbox Stripe:</strong> use somente dados de teste. Nenhuma cobrança real ocorre neste ambiente. O saldo só muda após confirmação assinada do provedor.</p>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 p-5 text-xs font-mono text-muted-foreground" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> VERIFICANDO DISPONIBILIDADE…
          </div>
        ) : isError ? (
          <p className="p-4 text-xs font-mono text-muted-foreground" role="status">Não foi possível carregar o catálogo. Nenhum pagamento foi iniciado.</p>
        ) : !catalog?.enabled || catalog.packs.length === 0 ? (
          <p className="border border-dashed border-border/40 p-5 text-xs font-mono leading-relaxed text-muted-foreground" role="status">
            Checkout desativado ou catálogo ainda não configurado. Nenhum pacote está à venda e nenhum pagamento será solicitado.
          </p>
        ) : (
          <>
          <div className="space-y-2 border border-border/40 bg-black/20 p-3 text-[11px] font-mono leading-relaxed text-muted-foreground">
            {catalog.disclosures.map((disclosure) => <p key={disclosure}>• {disclosure}</p>)}
            {catalog.seller && (
              <p>Vendedor: {catalog.seller.legalName} · {catalog.seller.taxId} · suporte {catalog.seller.supportEmail}</p>
            )}
            {catalog.limits && (
              <p>Limites: {formatBrlMinor(Number(catalog.limits.dailyBrlMinor))}/24h · {formatBrlMinor(Number(catalog.limits.monthlyBrlMinor))}/30 dias.</p>
            )}
            {live && !catalog.eligibility.eligible && (
              <p role="alert" className="text-amber-200">
                Verificação pendente para compra real ({catalog.eligibility.reasons.join(", ")}). Conclua maioridade/identidade antes de pagar; nenhum pagamento será iniciado.
              </p>
            )}
            <label className="flex items-start gap-2 pt-1 text-foreground">
              <input type="checkbox" checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)} className="mt-0.5" />
              <span>{KRC_PURCHASE_ACKNOWLEDGEMENT} Termos {catalog.termsVersion}.</span>
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {catalog.packs.map((pack) => (
              <div key={pack.id} className="flex flex-col justify-between gap-4 border border-border/50 bg-black/30 p-4" data-testid={`krc-pack-${pack.id}`}>
                <div>
                  <h3 className="font-display font-bold tracking-widest text-sm text-foreground">{pack.name}</h3>
                  <p className="mt-2 text-xl font-display font-bold text-primary">{formatBrlMinor(pack.priceBrlMinor)}</p>
                  <p className="mt-1 text-xs font-mono text-muted-foreground">{formatKrcMinor(pack.krcMinorUnits)} KRC internos</p>
                </div>
                <Button
                  type="button"
                  onClick={() => beginCheckout(pack.id)}
                  disabled={checkout.isPending || !accepted || (live && !catalog.eligibility.eligible)}
                  className="w-full font-display tracking-widest font-bold text-xs"
                  data-testid={`button-buy-${pack.id}`}
                >
                  {checkout.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> ABRINDO…</> : <><CreditCard className="mr-2 h-4 w-4" /> CONTINUAR PARA CHECKOUT</>}
                </Button>
              </div>
            ))}
          </div>
          </>
        )}

        {checkout.error && <p className="text-xs font-mono text-destructive" role="alert">{checkout.error.message}</p>}
        {catalog?.enabled && (
          <p className="text-[10px] font-mono text-muted-foreground">Métodos neste ambiente: {catalog.paymentMethodTypes.map((method) => method === "pix" ? "Pix" : "cartão").join(" e ")}. Disponibilidade Pix depende da elegibilidade e ativação da conta Stripe.</p>
        )}
      </div>
    </CyberCard>
  );
}

function PaymentReturnNotice({
  payment,
  orderQuery,
}: {
  payment: string | null;
  orderQuery: ReturnType<typeof useStripePaymentOrder>;
}) {
  if (payment !== "success" && payment !== "cancelled") return null;
  if (payment === "cancelled") {
    return <div className="border border-border/50 bg-black/30 p-4 text-sm font-mono text-muted-foreground" role="status">Checkout cancelado. Nenhum KRC foi creditado; você pode voltar ao jogo.</div>;
  }

  const order = orderQuery.data as PaymentOrder | undefined;
  if (order?.status === "fulfilled") {
    return <div className="flex items-start gap-3 border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm font-mono text-emerald-200" role="status" aria-live="polite">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
      <p>Pagamento confirmado. {formatKrcMinor(Number(order.krcMinorUnits))} KRC foram creditados na conta Weapons.</p>
    </div>;
  }
  if (order?.status === "rejected") {
    return <div className="border border-destructive/30 bg-destructive/5 p-4 text-sm font-mono text-muted-foreground" role="status" aria-live="polite">O pedido foi colocado em análise e nenhum KRC foi creditado. Não repita a compra; contate o suporte antes de tentar novamente.</div>;
  }
  if (order?.status === "refunded" || order?.status === "partially_refunded" || order?.status === "disputed") {
    return <div className="border border-amber-500/30 bg-amber-500/5 p-4 text-sm font-mono text-amber-100" role="status" aria-live="polite">Estorno/disputa registrado: o KRC correspondente foi revertido no ledger. Se já tiver sido gasto, a diferença fica como recebível e novas compras podem ficar bloqueadas.</div>;
  }
  if (order?.status === "failed" || order?.status === "expired") {
    return <div className="border border-destructive/30 bg-destructive/5 p-4 text-sm font-mono text-muted-foreground" role="status" aria-live="polite">Pagamento não concluído ou expirado. Nenhum KRC foi creditado.</div>;
  }

  return <div className="flex flex-col gap-3 border border-amber-500/30 bg-amber-500/5 p-4 text-sm font-mono text-amber-100" role="status" aria-live="polite">
    <div className="flex items-start gap-3">
      {orderQuery.isFetching ? <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin" /> : <RefreshCw className="mt-0.5 h-5 w-5 shrink-0" />}
      <p>{orderQuery.isError ? "Não foi possível consultar o pedido agora." : order?.status === "pending" ? "Aguardando confirmação do provedor. Pix pode levar alguns instantes; não repita a compra. O saldo só é atualizado após webhook verificado." : "Consultando o estado do pedido…"}</p>
    </div>
    <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => void orderQuery.refetch()} disabled={orderQuery.isFetching}>
      ATUALIZAR STATUS
    </Button>
  </div>;
}

function formatBrlMinor(value: number): string {
  const whole = Math.trunc(value / 100);
  const cents = String(value % 100).padStart(2, "0");
  return `R$ ${whole.toLocaleString("pt-BR")},${cents}`;
}

function formatKrcMinor(value: number): string {
  return formatKrcMinorUnits(BigInt(value));
}

function TransferPanel() {
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState<"fbm" | "bonus">("bonus");
  const { mutate, isPending } = useTransfer();
  const { toast } = useToast();

  const handleTransfer = () => {
    mutate({ amountKrc: amount, destination }, {
      onSuccess: () => {
        toast({ title: "TRANSFERÊNCIA EXECUTADA", description: "Fundos movidos com sucesso.", className: "border-primary text-primary" });
        setAmount("");
      },
      onError: (err) => toast({ title: "TRANSFERÊNCIA NEGADA", description: err.message, variant: "destructive" })
    });
  };

  return (
    <CyberCard>
      <div className="grid gap-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="font-mono text-xs tracking-widest text-muted-foreground">VALOR (KRC)</Label>
            <Input
              type="number"
              placeholder="0,00" inputMode="decimal" min="0.01" step="0.01"
              className="bg-black/50 border-border/40 font-mono rounded-none"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              data-testid="input-transfer-amount"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="font-mono text-xs tracking-widest text-muted-foreground">DESTINO</Label>
            <Select value={destination} onValueChange={(v: any) => setDestination(v)}>
              <SelectTrigger className="bg-black/50 border-border/40 rounded-none" data-testid="select-transfer-destination">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-border rounded-none">
                <SelectItem value="bonus">CONTA BÔNUS</SelectItem>
                <SelectItem value="fbm">FBM — FUNDO BATTLE MILLION</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button
          onClick={handleTransfer}
          disabled={isPending || !amount || !(Number(amount) > 0)}
          className="w-full font-display tracking-widest font-bold text-xs border-0"
          style={{ background: "linear-gradient(135deg, hsl(25 95% 55%), hsl(15 90% 45%))", color: "hsl(260 25% 5%)" }}
          data-testid="button-execute-transfer"
        >
          {isPending ? "EXECUTANDO..." : "EXECUTAR TRANSFERÊNCIA"}
        </Button>
      </div>
    </CyberCard>
  );
}

function LoansPanel({ loans }: { loans: any[] }) {
  const [amount, setAmount] = useState("");
  const [days, setDays] = useState("7");
  const { mutate: requestLoan, isPending: isRequesting } = useRequestLoan();
  const { mutate: payLoan, isPending: isPaying } = usePayLoan();
  const { toast } = useToast();

  const handleRequest = () => {
    requestLoan({ amountKrc: Number(amount), days: Number.parseInt(days, 10) }, {
      onSuccess: () => {
        toast({ title: "EMPRÉSTIMO APROVADO", description: "Fundos liberados na sua conta.", className: "border-primary text-primary" });
        setAmount("");
      },
      onError: (err) => toast({ title: "SOLICITAÇÃO NEGADA", description: err.message, variant: "destructive" })
    });
  };

  const handlePay = (id: number) => {
    payLoan(id, {
      onSuccess: () => toast({ title: "PAGAMENTO EFETUADO", description: "Empréstimo quitado.", className: "border-primary text-primary" }),
      onError: (err) => toast({ title: "PAGAMENTO NEGADO", description: err.message, variant: "destructive" })
    });
  };

  let loanPreview: ReturnType<typeof computeLoanTerms> | null = null;
  try {
    if (amount && days) loanPreview = computeLoanTerms(amount, Number.parseInt(days, 10));
  } catch { /* Incomplete input while editing. */ }

  return (
    <div className="space-y-5">
      <CyberCard title="SOLICITAR CAPITAL" subtitle="APROVAÇÃO INSTANTÂNEA // JUROS 5% A.D.">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5">
            <Label className="font-mono text-xs tracking-widest text-muted-foreground">PRINCIPAL (KRC)</Label>
            <Input
              type="number"
              step="1"
              placeholder="Mín. 100"
              className="bg-black/50 border-border/40 font-mono rounded-none"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              data-testid="input-loan-amount"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="font-mono text-xs tracking-widest text-muted-foreground">PRAZO (DIAS)</Label>
            <Input
              type="number"
              value={days}
              min={1} max={30}
              className="bg-black/50 border-border/40 font-mono rounded-none"
              onChange={(e) => setDays(e.target.value)}
              data-testid="input-loan-days"
            />
          </div>
          <Button
            onClick={handleRequest}
            disabled={isRequesting || !amount}
            className="font-display tracking-widest font-bold text-xs border-0"
            style={{ background: "linear-gradient(135deg, hsl(25 95% 55%), hsl(15 90% 45%))", color: "hsl(260 25% 5%)" }}
            data-testid="button-request-loan"
          >
            {isRequesting ? "CALCULANDO..." : "SOLICITAR"}
          </Button>
        </div>
        {loanPreview && (
          <div className="mt-4 p-3 border border-amber-500/20 bg-amber-500/5 text-xs font-mono tracking-widest text-muted-foreground">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 inline mr-2" />
            VOCÊ RECEBE <span className="text-amber-400 font-bold">{formatKrcAmount(loanPreview.principal)} KRC</span> ·
            DEVOLVE <span className="text-amber-400 font-bold">{formatKrcAmount(loanPreview.totalDue)} KRC</span> em {days} dia(s)
            (juros de {formatKrcAmount(loanPreview.interest)} KRC)
          </div>
        )}
      </CyberCard>

      <div className="space-y-3">
        <h3 className="font-display font-bold text-primary tracking-widest text-sm text-glow-primary">EMPRÉSTIMOS ATIVOS</h3>
        {loans.length === 0 ? (
          <div className="p-10 border border-dashed border-border/40 text-center text-muted-foreground font-mono text-xs tracking-widest">
            NENHUM EMPRÉSTIMO ATIVO
          </div>
        ) : (
          <div className="grid gap-3">
            {loans.map(loan => (
              <div key={loan.id} className="p-4 bg-black/40 border border-border/40 flex justify-between items-center">
                <div>
                  <p className="font-bold text-foreground font-display text-sm tracking-wider">{loan.totalDue} KRC DEVIDO</p>
                  <p className="text-[11px] text-muted-foreground font-mono tracking-widest mt-0.5">Vence em {loan.daysRemaining} dia(s)</p>
                </div>
                {loan.isPaid ? (
                  <span className="text-green-400 text-xs font-bold border border-green-500/20 px-2 py-1 font-mono tracking-widest">QUITADO</span>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-primary/40 text-primary hover:bg-primary/10 font-display tracking-widest text-xs"
                    onClick={() => handlePay(loan.id)}
                    disabled={isPaying}
                    data-testid={`button-pay-loan-${loan.id}`}
                  >
                    PAGAR
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
