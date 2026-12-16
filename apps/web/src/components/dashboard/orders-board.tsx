"use client";

import { useState, type DragEvent } from "react";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cairoDayStart, formatEgp, formatTime, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { firebaseClient } from "@/lib/firebase-client";
import { EmptyState, PageHeader, useCurrentBranch } from "./brand-frame";
import type { OrderDoc, OrderStatus } from "./data";
import { Icon } from "./icons";
import { useOrders } from "./orders-context";

type Column = "pending" | "accepted" | "ready" | "completed";

const COLUMNS: { status: Column; title: string; hint: string; tone: string }[] = [
  { status: "pending", title: "جديد", hint: "مستني تقبله", tone: "bg-accent" },
  { status: "accepted", title: "بيتحضّر", hint: "في المطبخ", tone: "bg-info" },
  { status: "ready", title: "جاهز", hint: "مستني العميل", tone: "bg-success" },
  { status: "completed", title: "اتسلّم", hint: "النهارده", tone: "bg-muted" },
];

/** نفس validStaffTransition في firestore.rules */
const NEXT: Partial<Record<OrderStatus, Column>> = { pending: "accepted", accepted: "ready", ready: "completed" };
const NEXT_LABEL: Partial<Record<OrderStatus, string>> = { pending: "اقبل الطلب", accepted: "جاهز", ready: "اتسلّم ✓" };
const canMove = (from: OrderStatus, to: OrderStatus) => NEXT[from] === to || (to === "cancelled" && from in NEXT);

export function OrdersBoard() {
  const { branch } = useCurrentBranch();
  const { orders, loading, error, fresh, acknowledge, muted, setMuted } = useOrders();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [dragging, setDragging] = useState<OrderDoc | null>(null);
  const [over, setOver] = useState<Column | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);

  const todayStart = cairoDayStart().getTime();
  const byColumn = (c: Column) =>
    orders
      .filter((o) => o.status === c && (c !== "completed" || (o.updatedAt ?? o.createdAt).toMillis() >= todayStart))
      // الأقدم الأول في الأعمدة الشغالة (اللي مستني من بدري يتعمل الأول)
      .sort((a, b) => (c === "completed" ? b.createdAt.toMillis() - a.createdAt.toMillis() : a.createdAt.toMillis() - b.createdAt.toMillis()));
  const cancelledToday = orders.filter((o) => o.status === "cancelled" && o.createdAt.toMillis() >= todayStart).length;

  async function move(o: OrderDoc, to: OrderStatus) {
    if (!canMove(o.status, to)) {
      toast({ tone: "info", title: "مينفعش", description: "الطلب بيمشي خطوة خطوة لقدّام" });
      return;
    }
    setBusy(o.id);
    acknowledge(o.id);
    try {
      await updateDoc(doc(firebaseClient().db, "orders", o.id), { status: to, updatedAt: serverTimestamp() });
      if (to === "completed") toast({ tone: "success", title: "اتسلّم ✓", description: `${o.customerName} خد نقطتين على الكارت` });
      if (to === "cancelled") toast({ tone: "info", title: "الطلب اتلغى", description: "العميل هيوصله إشعار" });
    } catch {
      toast({ tone: "danger", title: "ماتحدّثش", description: "ممكن حد تاني غيّر حالته. جرّب تاني" });
    } finally {
      setBusy(null);
      setConfirmCancel(null);
    }
  }

  function onDrop(e: DragEvent, c: Column) {
    e.preventDefault();
    setOver(null);
    if (dragging && dragging.status !== c) void move(dragging, c);
    setDragging(null);
  }

  const total = COLUMNS.slice(0, 3).reduce((s, c) => s + byColumn(c.status).length, 0);

  return (
    <>
      <PageHeader
        title="الطلبات"
        description={
          <>
            طلبات فرع {branch?.name} لحظة بلحظة. اسحب الكارت للعمود اللي بعده أو دوس على الزرار.
            {cancelledToday > 0 && <span className="ms-1">({cancelledToday} اتلغوا النهارده)</span>}
          </>
        }
        actions={
          <Button variant="secondary" size="sm" onClick={() => setMuted(!muted)} icon={<Icon name={muted ? "mute" : "sound"} className="size-4" />}>
            {muted ? "الصوت مقفول" : "الصوت شغال"}
          </Button>
        }
      />

      {error && <p className="mb-4 rounded-md bg-danger/10 p-3 text-sm text-danger">مقدرناش نجيب الطلبات. اتأكد من النت.</p>}

      {!loading && total === 0 && byColumn("completed").length === 0 ? (
        <EmptyState icon="orders" title="مفيش طلبات دلوقتي" body="أول ما عميل يطلب من التطبيق هيظهر هنا بصوت تنبيه. سيب الصفحة مفتوحة." />
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          <div className="grid min-w-[880px] grid-cols-4 gap-4">
            {COLUMNS.map((col) => {
              const list = byColumn(col.status);
              const droppable = dragging ? canMove(dragging.status, col.status) : false;
              return (
                <section
                  key={col.status}
                  aria-label={col.title}
                  onDragOver={(e) => {
                    if (droppable) {
                      e.preventDefault();
                      setOver(col.status);
                    }
                  }}
                  onDragLeave={() => setOver((o) => (o === col.status ? null : o))}
                  onDrop={(e) => onDrop(e, col.status)}
                  className={cn(
                    "flex min-h-[60vh] flex-col rounded-xl border bg-surface-muted/50 p-3 transition",
                    over === col.status ? "border-primary bg-primary/5" : droppable ? "border-dashed border-primary/50" : "border-transparent",
                  )}
                >
                  <header className="mb-3 flex items-center gap-2 px-1">
                    <span className={cn("size-2.5 rounded-full", col.tone)} aria-hidden />
                    <h2 className="font-bold">{col.title}</h2>
                    <span className="rounded-full bg-surface px-2 text-sm font-semibold tabular-nums">{list.length}</span>
                    <span className="ms-auto text-xs text-muted">{col.hint}</span>
                  </header>
                  <div className="flex flex-col gap-3">
                    {loading && <div className="h-32 animate-pulse rounded-lg bg-surface" />}
                    {list.map((o) => (
                      <OrderCard
                        key={o.id}
                        order={o}
                        fresh={fresh.has(o.id)}
                        busy={busy === o.id}
                        confirming={confirmCancel === o.id}
                        onAdvance={() => NEXT[o.status] && move(o, NEXT[o.status]!)}
                        onCancel={() => (confirmCancel === o.id ? move(o, "cancelled") : setConfirmCancel(o.id))}
                        onKeepOrder={() => setConfirmCancel(null)}
                        onSeen={() => acknowledge(o.id)}
                        onDragStart={() => setDragging(o)}
                        onDragEnd={() => {
                          setDragging(null);
                          setOver(null);
                        }}
                      />
                    ))}
                    {!loading && list.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted">فاضي</p>}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}

function OrderCard({
  order: o,
  fresh,
  busy,
  confirming,
  onAdvance,
  onCancel,
  onKeepOrder,
  onSeen,
  onDragStart,
  onDragEnd,
}: {
  order: OrderDoc;
  fresh: boolean;
  busy: boolean;
  confirming: boolean;
  onAdvance: () => void;
  onCancel: () => void;
  onKeepOrder: () => void;
  onSeen: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const active = o.status in NEXT;
  const count = o.items.reduce((s, i) => s + i.qty, 0);
  return (
    <article
      draggable={active && !busy}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onMouseEnter={fresh ? onSeen : undefined}
      onFocus={fresh ? onSeen : undefined}
      className={cn(
        "rounded-lg border bg-surface p-3.5 shadow-soft-sm transition",
        active && "cursor-grab active:cursor-grabbing",
        fresh ? "animate-order-glow border-accent" : "border-border",
        busy && "opacity-60",
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-sm font-bold text-primary">
          {o.customerPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- صورة العميل من Storage
            <img src={o.customerPhotoUrl} alt="" className="size-full object-cover" />
          ) : (
            o.customerName.slice(0, 1)
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{o.customerName}</span>
            {fresh && <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-on-accent">جديد</span>}
          </div>
          <div className="text-xs text-muted" title={formatTime(o.createdAt.toDate())}>
            #{o.id.slice(-4).toUpperCase()} · {relativeTime(o.createdAt.toDate())}
          </div>
        </div>
      </div>

      <ul className="mt-3 flex flex-col gap-1 text-sm">
        {o.items.map((i) => (
          <li key={i.itemId} className="flex gap-2">
            <span className="font-bold tabular-nums text-primary">{i.qty}×</span>
            <span className="flex-1">{i.name}</span>
          </li>
        ))}
      </ul>
      {o.notes && <p className="mt-2 rounded-md bg-warning/10 px-2 py-1.5 text-xs text-warning">📝 {o.notes}</p>}

      <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-sm">
        <span className="text-muted">{count} صنف</span>
        <span className="font-bold">{formatEgp(o.total)}</span>
      </div>

      {active &&
        (confirming ? (
          <div className="mt-3 flex flex-col gap-2 rounded-md bg-danger/5 p-2">
            <span className="text-center text-xs font-medium text-danger">متأكد إنك عايز تلغي الطلب؟</span>
            <div className="flex gap-2">
              <Button size="sm" variant="danger" className="flex-1" loading={busy} onClick={onCancel}>
                ألغيه
              </Button>
              <Button size="sm" variant="secondary" className="flex-1" onClick={onKeepOrder}>
                لأ
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex gap-2">
            <Button size="sm" className="flex-1" loading={busy} onClick={onAdvance}>
              {NEXT_LABEL[o.status]}
            </Button>
            <Button size="sm" variant="ghost" onClick={onCancel} aria-label="الغي الطلب" title="الغي الطلب">
              <Icon name="close" className="size-4" />
            </Button>
          </div>
        ))}
    </article>
  );
}
