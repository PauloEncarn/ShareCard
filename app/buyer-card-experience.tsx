'use client';

import { useEffect, useState } from 'react';
import { CreditCard, NavArrowLeft, NavArrowRight, Wallet } from 'iconoir-react';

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

export function BuyerCardExperience({ summary, onDispute }: { summary: BuyerSummary | null; onDispute: (purchase: BuyerPurchase) => void }) {
  const [active, setActive] = useState(0);
  const [view, setView] = useState<'open' | 'forecast'>('open');
  const cards = summary?.cards ?? [];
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
  const sixMonthProjection = Array.from({ length: 6 }, (_, month) => ({ month, cents: cards.reduce((total, item) => total + item.purchases.reduce((subtotal, purchase) => {
    const remaining = purchase.installment ? purchase.installment.total - purchase.installment.current : 0;
    return subtotal + (month < remaining ? purchase.futureCents ?? 0 : 0);
  }, 0), 0) }));
  const projectionMax = Math.max(1, ...sixMonthProjection.map(item => item.cents));
  const monthName = (offset: number) => new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(new Date().getFullYear(), new Date().getMonth() + offset + 1, 1)).replace('.', '');

  return <section className="buyer-overview buyer-card-experience">
    <div className="buyer-context buyer-context-open"><div><span className="eyebrow">MINHAS COMPRAS</span><h2>Um cartão por vez, tudo mais claro.</h2><p>Veja suas compras em aberto, o histórico pago e antecipe as próximas faturas.</p></div><span className="buyer-open-count">{cards.filter(item => !item.paidAt).length} {cards.filter(item => !item.paidAt).length === 1 ? 'em aberto' : 'em aberto'} · {cards.filter(item => item.paidAt).length} pagos</span></div>
    <div className="stats-grid buyer-stats"><article className="stat-card main-stat"><div className="stat-label">Sua parte em aberto <Wallet width={19}/></div><strong>{money(summary?.personalCents ?? 0)}</strong><div className="stat-foot">Em todos os seus cartões</div></article><article className="stat-card"><div className="stat-label">Compras vinculadas <CreditCard width={19}/></div><strong>{summary?.purchaseCount ?? 0}</strong><small>Itens distribuídos no seu perfil</small></article></div>

    <section className="buyer-card-navigator" aria-label="Navegação entre cartões">
      <button className="buyer-card-arrow" aria-label="Cartão anterior" onClick={() => move(-1)}><NavArrowLeft width={22}/></button>
      <div className={`buyer-visual-card ${theme(issuer)} ${card.paidAt ? 'paid' : ''}`}><div className="buyer-card-top"><span>{issuer}</span><CreditCard width={29}/></div><div className="buyer-card-chip"/><div className="buyer-card-number">•••• {card.card?.last4 || '0000'}</div><div className="buyer-card-bottom"><span>{card.paidAt ? `pago em ${dateLabel(card.paidAt)}` : 'seu cartão compartilhado'}</span><strong>vence dia {card.card?.dueDay ?? '—'}</strong></div></div>
      <button className="buyer-card-arrow" aria-label="Próximo cartão" onClick={() => move(1)}><NavArrowRight width={22}/></button>
    </section>
    <div className="buyer-card-pagination">{cards.map((item, index) => <button key={item.id} aria-label={`Ver cartão ${index + 1}`} className={index === active ? 'active' : ''} onClick={() => setActive(index)}/>)}</div>

    <div className="buyer-view-tabs" role="tablist"><button role="tab" aria-selected={view === 'open'} className={view === 'open' ? 'active' : ''} onClick={() => setView('open')}>{card.paidAt ? 'Histórico pago' : 'Em aberto'}</button><button role="tab" aria-selected={view === 'forecast'} className={view === 'forecast' ? 'active' : ''} onClick={() => setView('forecast')}>Previsão · 6 meses</button></div>
    {view === 'open' ? <section className="panel transaction-panel buyer-purchases"><div className="panel-heading buyer-card-heading"><div><span className="eyebrow">{issuer}{card.card?.last4 ? ` · •••• ${card.card.last4}` : ''}</span><h2>{card.paidAt ? `Fatura paga em ${dateLabel(card.paidAt)}` : card.dueDate ? `Fatura com vencimento em ${dateLabel(card.dueDate)}` : 'Fatura vinculada ao seu perfil'}</h2><p>{card.purchaseCount} {card.purchaseCount === 1 ? 'compra' : 'compras'} · sua parte: <strong>{money(card.personalCents)}</strong></p></div><span className={card.paidAt ? 'paid-tag' : 'soft-tag'}>{card.paidAt ? 'Paga' : card.sharedCount ? `${card.sharedCount} dividida${card.sharedCount > 1 ? 's' : ''}` : 'Suas compras'}</span></div><PurchaseList purchases={card.purchases} onDispute={onDispute}/></section> : <section className="panel buyer-forecast-panel"><div className="panel-heading"><div><span className="eyebrow">PRÓXIMOS 6 MESES</span><h2>Seu ritmo de gastos futuros.</h2><p>Estimativa baseada somente nas parcelas restantes, em todos os seus cartões.</p></div><strong className="forecast-total">{money(sixMonthProjection.reduce((total, item) => total + item.cents, 0))}</strong></div><div className="buyer-projection-chart">{sixMonthProjection.map(item => <div key={item.month}><strong>{money(item.cents)}</strong><div className="buyer-projection-bar"><span style={{ height: `${Math.max(4, item.cents / projectionMax * 100)}%` }}/></div><small>{monthName(item.month)}</small></div>)}</div>{futurePurchases.length ? <div className="buyer-purchase-list"><PurchaseList purchases={futurePurchases} forecast/></div> : <div className="buyer-forecast-empty"><CreditCard width={26}/><strong>Nenhuma parcela futura neste cartão.</strong><span>O gráfico ainda considera as parcelas dos seus demais cartões.</span></div>}</section>}
  </section>;
}

function PurchaseList({ purchases, onDispute, forecast = false }: { purchases: BuyerPurchase[]; onDispute?: (purchase: BuyerPurchase) => void; forecast?: boolean }) {
  return <div className="buyer-purchase-list">{purchases.map((purchase, index) => <article className="buyer-purchase-row" key={`${purchase.id || purchase.merchant}-${index}`}><div className="buyer-purchase-main"><span className="buyer-purchase-date">{purchase.date || '—'}</span><div><strong>{purchase.merchant}</strong><small>{forecast ? `${purchase.installment?.current ?? 1}/${purchase.installment?.total ?? '—'} · próxima parcela estimada` : purchase.assigned ? 'Compra indicada para você' : 'Compra dividida com o grupo'}</small></div></div><div className="buyer-purchase-action"><strong>{money(forecast ? purchase.futureCents ?? 0 : purchase.cents)}</strong>{!forecast && (purchase.dispute ? <span className={purchase.dispute.status === 'open' ? 'dispute-status open' : 'dispute-status'}>{purchase.dispute.status === 'open' ? 'Em análise' : purchase.dispute.status === 'resolved' ? 'Resolvida' : 'Encerrada'}</span> : <button className="text-button dispute-button" onClick={() => onDispute?.(purchase)}>Não reconheço</button>)}</div></article>)}</div>;
}
