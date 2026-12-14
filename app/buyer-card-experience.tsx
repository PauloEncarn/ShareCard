'use client';

import { useEffect, useMemo, useState } from 'react';
import { CreditCard, NavArrowLeft, NavArrowRight, StatsUpSquare, Wallet } from 'iconoir-react';

type BuyerPurchase = {
  id: string;
  merchant: string;
  date: string;
  cents: number;
  assigned: boolean;
  installment?: { current: number; total: number } | null;
  futureCents?: number;
  dispute?: { status: 'open' | 'resolved' | 'dismissed'; reason: string | null } | null;
};
type BuyerCardSummary = {
  id: string;
  card: { issuer: string; last4: string | null; dueDay: number | null } | null;
  dueDate: string | null;
  paidAt?: string | null;
  personalCents: number;
  purchaseCount: number;
  sharedCount: number;
  forecastCents?: number;
  forecastCount?: number;
  purchases: BuyerPurchase[];
};
type BuyerSummary = { cards: BuyerCardSummary[]; personalCents: number; purchaseCount: number; pendingCount: number; status?: string };

const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const dateLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR');
const theme = (issuer?: string) => {
  const normalized = issuer?.toLocaleLowerCase() ?? '';
  if (normalized.includes('nubank')) return 'nubank';
  if (normalized.includes('caixa')) return 'caixa';
  return 'itau';
};
const monthKey = (value: string | null) => value ? value.slice(0, 7) : 'sem-data';
const monthLabel = (value: string) => value === 'sem-data' ? 'Sem data' : new Date(`${value}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '');
const cardStatus = (card: BuyerCardSummary) => card.paidAt ? { label: 'Pagamento efetuado', tone: 'paid' } : card.dueDate && card.dueDate < new Date().toISOString().slice(0, 10) ? { label: 'Atrasado', tone: 'overdue' } : { label: 'Pendente', tone: 'pending' };

export function BuyerCardExperience({ summary, onDispute, generalOnly = false }: { summary: BuyerSummary | null; onDispute: (purchase: BuyerPurchase) => void; generalOnly?: boolean }) {
  const [active, setActive] = useState(0);
  const [view, setView] = useState<'open' | 'forecast'>(generalOnly ? 'forecast' : 'open');
  useEffect(() => setView(generalOnly ? 'forecast' : 'open'), [generalOnly]);
  const cards = summary?.cards ?? [];
  const months = useMemo(() => [...new Set([...cards].sort((a, b) => (b.dueDate || '').localeCompare(a.dueDate || '')).map(card => monthKey(card.dueDate)))].slice(0, 4), [cards]);
  useEffect(() => setActive(current => Math.min(current, Math.max(0, cards.length - 1))), [cards.length]);

  if (!cards.length) {
    const message = summary?.status === 'all_paid'
      ? 'Não há compras em aberto. As faturas vinculadas ao seu perfil já foram marcadas como pagas.'
      : 'Você foi adicionado como comprador. Ainda não há compras registradas no seu perfil.';
    return <section className="empty-workspace"><span className="pill">SEU ESPAÇO</span><h2>Suas compras aparecerão aqui.</h2><p>{message}</p></section>;
  }

  const card = cards[active];
  const move = (direction: number) => setActive(current => (current + direction + cards.length) % cards.length);
  const futurePurchases = card.purchases.filter(purchase => (purchase.futureCents ?? 0) > 0);
  const issuer = card.card?.issuer || 'Cartão compartilhado';
  const status = cardStatus(card);
  const sixMonthProjection = Array.from({ length: 6 }, (_, month) => ({ month, cents: cards.reduce((total, item) => total + item.purchases.reduce((subtotal, purchase) => {
    const remaining = purchase.installment ? purchase.installment.total - purchase.installment.current : 0;
    return subtotal + (month < remaining ? purchase.futureCents ?? 0 : 0);
  }, 0), 0) }));
  const projectionMax = Math.max(1, ...sixMonthProjection.map(item => item.cents));
  const monthName = (offset: number) => new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(new Date().getFullYear(), new Date().getMonth() + offset + 1, 1)).replace('.', '');

  return <section className="buyer-overview buyer-card-experience">
    <div className="buyer-context buyer-context-open"><div><span className="eyebrow">CARTÃO SELECIONADO</span><h2>{issuer} · •••• {card.card?.last4 || '0000'}</h2><p>As informações abaixo pertencem somente a esta fatura.</p></div><span className={`statement-status ${status.tone}`}>{status.label}</span></div>
    {!generalOnly && <div className="stats-grid buyer-stats"><article className="stat-card main-stat"><div className="stat-label">Sua parte nesta fatura <Wallet width={19}/></div><strong>{money(card.personalCents)}</strong><div className="stat-foot">Vencimento: {card.dueDate ? dateLabel(card.dueDate) : '—'}</div></article><article className="stat-card"><div className="stat-label">Compras neste cartão <CreditCard width={19}/></div><strong>{card.purchaseCount}</strong><small>{card.sharedCount ? `${card.sharedCount} compra(s) dividida(s)` : 'Nenhuma compra dividida'}</small></article></div>}

    <section className="buyer-card-navigator" aria-label="Navegação entre cartões">
      <button className="buyer-card-arrow" aria-label="Cartão anterior" onClick={() => move(-1)}><NavArrowLeft width={22}/></button>
      <div className={`buyer-visual-card ${theme(issuer)}`}><div className="buyer-card-top"><span>{issuer}</span><CreditCard width={29}/></div><div className="buyer-card-chip"/><div className="buyer-card-number">•••• {card.card?.last4 || '0000'}</div><div className="buyer-card-bottom"><span>vencimento</span><strong>dia {card.card?.dueDay ?? '—'}</strong></div></div>
      <button className="buyer-card-arrow" aria-label="Próximo cartão" onClick={() => move(1)}><NavArrowRight width={22}/></button>
    </section>
    <div className="buyer-card-pagination">{cards.map((item, index) => <button key={item.id} aria-label={`Ver cartão ${index + 1}`} className={index === active ? 'active' : ''} onClick={() => setActive(index)}/>)}</div>

    {!generalOnly && <div className="buyer-main-tabs" role="tablist"><button role="tab" aria-selected={view === 'open'} className={view === 'open' ? 'active' : ''} onClick={() => setView('open')}><CreditCard width={16}/> Minhas compras</button><a className="buyer-general-link" href="/organizador/dados"><StatsUpSquare width={16}/> Dados gerais</a></div>}
    {view === 'open' ? <><div className="buyer-months">{months.map(month => <button key={month} className={monthKey(card.dueDate) === month ? 'active' : ''} onClick={() => setActive(Math.max(0, cards.findIndex(item => monthKey(item.dueDate) === month)))}>{monthLabel(month)}</button>)}</div><section className="panel transaction-panel buyer-purchases"><div className="panel-heading buyer-card-heading"><div><span className="eyebrow">FATURA {monthLabel(monthKey(card.dueDate))}</span><h2>{issuer} · •••• {card.card?.last4 || '0000'}</h2><p>Vencimento em <strong>{card.dueDate ? dateLabel(card.dueDate) : '—'}</strong> · {card.purchaseCount} {card.purchaseCount === 1 ? 'compra' : 'compras'}</p></div><span className={`statement-status ${status.tone}`}>{status.label}</span></div><PurchaseList purchases={card.purchases} onDispute={onDispute}/></section></> : <section className="buyer-data-space"><div className="buyer-data-summary"><article><span>Em aberto</span><strong>{money(summary?.personalCents ?? 0)}</strong><small>Faturas pendentes</small></article><article><span>Compras</span><strong>{summary?.purchaseCount ?? 0}</strong><small>Nos meses visíveis</small></article><article><span>Cartões</span><strong>{cards.length}</strong><small>Com movimentação</small></article></div><section className="panel buyer-forecast-panel"><div className="panel-heading"><div><span className="eyebrow">PREVISÃO</span><h2>Próximos 6 meses</h2><p>Parcelas já existentes em todos os cartões.</p></div><strong className="forecast-total">{money(sixMonthProjection.reduce((total, item) => total + item.cents, 0))}</strong></div><div className="buyer-projection-chart">{sixMonthProjection.map(item => <div key={item.month}><strong>{money(item.cents)}</strong><div className="buyer-projection-bar"><span style={{ height: `${Math.max(4, item.cents / projectionMax * 100)}%` }}/></div><small>{monthName(item.month)}</small></div>)}</div></section></section>}
  </section>;
}

function PurchaseList({ purchases, onDispute, forecast = false }: { purchases: BuyerPurchase[]; onDispute?: (purchase: BuyerPurchase) => void; forecast?: boolean }) {
  return <div className="buyer-purchase-list">{purchases.map((purchase, index) => <article className="buyer-purchase-row" key={`${purchase.id || purchase.merchant}-${index}`}><div className="buyer-purchase-main"><span className="buyer-purchase-date">{purchase.date || '—'}</span><div><strong>{purchase.merchant}</strong><small>{forecast ? `${purchase.installment?.current ?? 1}/${purchase.installment?.total ?? '—'} · próxima parcela estimada` : purchase.assigned ? 'Compra indicada para você' : 'Compra dividida com o grupo'}</small></div></div><div className="buyer-purchase-action"><strong>{money(forecast ? purchase.futureCents ?? 0 : purchase.cents)}</strong>{!forecast && (purchase.dispute ? <span className={purchase.dispute.status === 'open' ? 'dispute-status open' : 'dispute-status'}>{purchase.dispute.status === 'open' ? 'Em análise' : purchase.dispute.status === 'resolved' ? 'Resolvida' : 'Encerrada'}</span> : <button className="text-button dispute-button" onClick={() => onDispute?.(purchase)}>Não reconheço</button>)}</div></article>)}</div>;
}
