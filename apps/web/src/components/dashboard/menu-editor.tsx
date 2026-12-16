"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import { collection, deleteDoc, doc, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Button, Spinner } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatEgp } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { firebaseClient } from "@/lib/firebase-client";
import { resizeImage } from "@/lib/image-resize";
import { EmptyState, PageHeader, useCurrentBranch, useCurrentBrand } from "./brand-frame";
import { useMenu, type MenuCategoryDoc, type MenuItemDoc } from "./data";
import { Icon } from "./icons";
import { Modal, Switch } from "./modal";

type Drag = { kind: "cat" | "item"; id: string; categoryId?: string } | null;

/** يرتّب الحاجة اللي اتسحبت قبل اللي اتساب عليها ويرجّع الترتيب الجديد */
function reorder<T extends { id: string }>(list: T[], dragId: string, overId: string): T[] {
  const from = list.findIndex((x) => x.id === dragId);
  const to = list.findIndex((x) => x.id === overId);
  if (from < 0 || to < 0 || from === to) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function MenuEditor() {
  const brand = useCurrentBrand();
  const { branch } = useCurrentBranch();
  const branchId = branch?.id ?? null;
  const { categories, items, loading, error } = useMenu(branchId);
  const toast = useToast();
  const [drag, setDrag] = useState<Drag>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<Partial<MenuItemDoc> | null>(null);
  const [editingCat, setEditingCat] = useState<Partial<MenuCategoryDoc> | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const db = firebaseClient().db;
  const col = (name: "categories" | "items") => collection(db, "menus", branchId ?? "-", name);
  const fail = () => toast({ tone: "danger", title: "ماتحفظش", description: "اتأكد من النت وجرّب تاني" });

  async function saveOrder(name: "categories" | "items", list: { id: string }[]) {
    const batch = writeBatch(db);
    list.forEach((x, i) => batch.update(doc(col(name), x.id), { order: i }));
    await batch.commit().catch(fail);
  }

  function onDrop(e: DragEvent, target: { kind: "cat" | "item"; id: string; categoryId?: string }) {
    e.preventDefault();
    e.stopPropagation();
    setOverId(null);
    if (!drag || drag.kind !== target.kind || drag.id === target.id) return setDrag(null);
    if (drag.kind === "cat") {
      void saveOrder("categories", reorder(categories, drag.id, target.id));
    } else if (drag.categoryId === target.categoryId) {
      void saveOrder("items", reorder(items.filter((i) => i.categoryId === target.categoryId), drag.id, target.id));
    }
    setDrag(null);
  }

  async function toggle(name: "categories" | "items", id: string, isAvailable: boolean) {
    await updateDoc(doc(col(name), id), { isAvailable }).catch(fail);
  }

  async function removeCategory(c: MenuCategoryDoc) {
    const inside = items.filter((i) => i.categoryId === c.id);
    const batch = writeBatch(db);
    inside.forEach((i) => batch.delete(doc(col("items"), i.id)));
    batch.delete(doc(col("categories"), c.id));
    await batch.commit().then(() => toast({ tone: "info", title: `اتمسح قسم ${c.name}` }), fail);
    setConfirmDelete(null);
  }

  async function removeItem(i: MenuItemDoc) {
    await deleteDoc(doc(col("items"), i.id)).then(() => toast({ tone: "info", title: `اتمسح ${i.name}` }), fail);
    setConfirmDelete(null);
  }

  if (!branchId) return <EmptyState icon="menu" title="مفيش فرع" />;

  const dragProps = (d: NonNullable<Drag>) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = "move";
      setDrag(d);
    },
    onDragEnd: () => {
      setDrag(null);
      setOverId(null);
    },
    onDragOver: (e: DragEvent) => {
      if (drag && drag.kind === d.kind && (d.kind === "cat" || drag.categoryId === d.categoryId)) {
        e.preventDefault();
        e.stopPropagation();
        setOverId(d.id);
      }
    },
    onDrop: (e: DragEvent) => onDrop(e, d),
  });

  return (
    <>
      <PageHeader
        title="المنيو"
        description={`منيو فرع ${branch?.name}. اسحب من ⠿ عشان ترتّب، والتعديل بيظهر في التطبيق على طول.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditingCat({ name: "", isAvailable: true })} icon={<Icon name="plus" className="size-4" />}>
              قسم جديد
            </Button>
            <Button
              onClick={() => setEditingItem({ categoryId: categories[0]?.id, name: "", price: 0, isAvailable: true })}
              disabled={!categories.length}
              icon={<Icon name="plus" className="size-4" />}
            >
              صنف جديد
            </Button>
          </>
        }
      />

      {error && <p className="mb-4 rounded-md bg-danger/10 p-3 text-sm text-danger">مقدرناش نجيب المنيو.</p>}
      {loading ? (
        <div className="grid place-items-center py-20 text-muted">
          <Spinner className="size-6" />
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon="menu"
          title="المنيو فاضي"
          body="ابدأ بقسم (مثلاً: مشروبات سخنة) وبعدين ضيف الأصناف."
          action={<Button onClick={() => setEditingCat({ name: "", isAvailable: true })}>ضيف أول قسم</Button>}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {categories.map((c) => {
            const list = items.filter((i) => i.categoryId === c.id);
            return (
              <section
                key={c.id}
                {...dragProps({ kind: "cat", id: c.id })}
                className={cn(
                  "rounded-xl border bg-surface shadow-soft-sm transition",
                  overId === c.id && drag?.kind === "cat" ? "border-primary ring-2 ring-primary/20" : "border-border",
                  drag?.kind === "cat" && drag.id === c.id && "opacity-50",
                )}
              >
                <header className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <span className="cursor-grab text-muted active:cursor-grabbing" title="اسحب عشان ترتّب">
                    <Icon name="grip" />
                  </span>
                  <h2 className={cn("text-lg font-bold", !c.isAvailable && "text-muted line-through")}>{c.name}</h2>
                  <span className="text-sm text-muted">{list.length} صنف</span>
                  <div className="ms-auto flex items-center gap-1">
                    <Switch checked={c.isAvailable} onChange={(v) => toggle("categories", c.id, v)} label={c.isAvailable ? "القسم ظاهر" : "القسم مستخبي"} />
                    <IconButton icon="edit" label="عدّل القسم" onClick={() => setEditingCat(c)} />
                    {confirmDelete === c.id ? (
                      <span className="flex items-center gap-1">
                        <Button size="sm" variant="danger" onClick={() => removeCategory(c)}>
                          امسح{list.length ? ` (+${list.length} صنف)` : ""}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>
                          لأ
                        </Button>
                      </span>
                    ) : (
                      <IconButton icon="trash" label="امسح القسم" onClick={() => setConfirmDelete(c.id)} />
                    )}
                  </div>
                </header>
                {list.length === 0 ? (
                  <button
                    onClick={() => setEditingItem({ categoryId: c.id, name: "", price: 0, isAvailable: true })}
                    className="w-full p-5 text-sm text-muted hover:text-primary"
                  >
                    + ضيف صنف في القسم ده
                  </button>
                ) : (
                  <ul className="divide-y divide-border">
                    {list.map((i) => (
                      <li
                        key={i.id}
                        {...dragProps({ kind: "item", id: i.id, categoryId: c.id })}
                        className={cn(
                          "flex items-center gap-3 px-4 py-2.5 transition",
                          overId === i.id && drag?.kind === "item" && "bg-primary/5",
                          drag?.kind === "item" && drag.id === i.id && "opacity-50",
                        )}
                      >
                        <span className="cursor-grab text-muted active:cursor-grabbing">
                          <Icon name="grip" className="size-4" />
                        </span>
                        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-md bg-primary/10 text-primary">
                          {i.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- صورة المنيو من Storage
                            <img src={i.imageUrl} alt="" className="size-full object-cover" />
                          ) : (
                            <Icon name="image" className="size-5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className={cn("font-semibold", !i.isAvailable && "text-muted line-through")}>{i.name}</div>
                          {i.description && <div className="truncate text-sm text-muted">{i.description}</div>}
                        </div>
                        <span className="font-bold tabular-nums">{formatEgp(i.price)}</span>
                        <div className="flex items-center gap-1">
                          <span className={cn("hidden w-16 text-xs sm:inline", i.isAvailable ? "text-success" : "text-muted")}>
                            {i.isAvailable ? "متاح" : "خلص"}
                          </span>
                          <Switch checked={i.isAvailable} onChange={(v) => toggle("items", i.id, v)} label={i.isAvailable ? "متاح" : "خلص"} />
                          <IconButton icon="edit" label={`عدّل ${i.name}`} onClick={() => setEditingItem(i)} />
                          {confirmDelete === i.id ? (
                            <span className="flex items-center gap-1">
                              <Button size="sm" variant="danger" onClick={() => removeItem(i)}>
                                امسح
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>
                                لأ
                              </Button>
                            </span>
                          ) : (
                            <IconButton icon="trash" label={`امسح ${i.name}`} onClick={() => setConfirmDelete(i.id)} />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <CategoryDialog
        value={editingCat}
        onClose={() => setEditingCat(null)}
        onSave={async (name) => {
          const c = editingCat!;
          if (c.id) await updateDoc(doc(col("categories"), c.id), { name }).catch(fail);
          else await setDoc(doc(col("categories")), { name, order: categories.length, isAvailable: true }).catch(fail);
          setEditingCat(null);
        }}
      />
      <ItemDialog
        value={editingItem}
        categories={categories}
        brandId={brand.id}
        branchId={branchId}
        onClose={() => setEditingItem(null)}
        onSave={async (data) => {
          const it = editingItem!;
          const order = it.id && it.categoryId === data.categoryId ? (it.order ?? 0) : items.filter((x) => x.categoryId === data.categoryId).length;
          const payload = { ...data, order, isAvailable: it.isAvailable ?? true };
          if (it.id) await setDoc(doc(col("items"), it.id), payload).catch(fail);
          else await setDoc(doc(col("items")), payload).catch(fail);
          toast({ tone: "success", title: it.id ? "اتعدّل ✓" : "اتضاف ✓", description: data.name });
          setEditingItem(null);
        }}
      />
    </>
  );
}

function IconButton({ icon, label, onClick }: { icon: "edit" | "trash"; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn("grid size-9 place-items-center rounded-md text-muted hover:bg-surface-muted", icon === "trash" ? "hover:text-danger" : "hover:text-text")}
    >
      <Icon name={icon} className="size-4" />
    </button>
  );
}

function CategoryDialog({ value, onClose, onSave }: { value: Partial<MenuCategoryDoc> | null; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  return (
    <Modal open={!!value} title={value?.id ? "عدّل القسم" : "قسم جديد"} onClose={onClose}>
      {value && <CategoryForm key={value.id ?? "new"} initial={value.name ?? ""} onSave={onSave} onClose={onClose} />}
    </Modal>
  );
}

function CategoryForm({ initial, onSave, onClose }: { initial: string; onSave: (name: string) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        await onSave(name.trim());
        setBusy(false);
      }}
      className="flex flex-col gap-4"
    >
      <Input label="اسم القسم" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: حلويات" autoFocus maxLength={40} />
      <div className="flex gap-2">
        <Button type="submit" loading={busy} disabled={!name.trim()}>
          حفظ
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          إلغاء
        </Button>
      </div>
    </form>
  );
}

interface ItemInput {
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
}

function ItemDialog(props: {
  value: Partial<MenuItemDoc> | null;
  categories: MenuCategoryDoc[];
  brandId: string;
  branchId: string;
  onClose: () => void;
  onSave: (data: ItemInput) => Promise<void>;
}) {
  return (
    <Modal open={!!props.value} title={props.value?.id ? "عدّل الصنف" : "صنف جديد"} onClose={props.onClose}>
      {props.value && <ItemForm key={props.value.id ?? "new"} {...props} value={props.value} />}
    </Modal>
  );
}

function ItemForm({
  value,
  categories,
  brandId,
  branchId,
  onClose,
  onSave,
}: {
  value: Partial<MenuItemDoc>;
  categories: MenuCategoryDoc[];
  brandId: string;
  branchId: string;
  onClose: () => void;
  onSave: (data: ItemInput) => Promise<void>;
}) {
  const toast = useToast();
  const [name, setName] = useState(value.name ?? "");
  const [description, setDescription] = useState(value.description ?? "");
  const [price, setPrice] = useState(value.price ? String(value.price) : "");
  const [categoryId, setCategoryId] = useState(value.categoryId ?? categories[0]?.id ?? "");
  const [imageUrl, setImageUrl] = useState(value.imageUrl);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const priceNum = Number(price.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  const valid = name.trim().length > 0 && Number.isFinite(priceNum) && priceNum >= 0 && price !== "" && !!categoryId;

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast({ tone: "danger", title: "لازم تبقى صورة" });
    if (file.size > 15 * 1024 * 1024) return toast({ tone: "danger", title: "الصورة كبيرة أوي", description: "أقصى حاجة 15 ميجا" });
    setUploading(true);
    try {
      const blob = await resizeImage(file);
      const path = `brands/${brandId}/menu/${branchId}/${Date.now()}.webp`;
      const r = ref(firebaseClient().storage, path);
      await uploadBytes(r, blob, { contentType: blob.type || "image/webp" });
      setImageUrl(await getDownloadURL(r));
    } catch {
      toast({ tone: "danger", title: "الصورة ماترفعتش", description: "جرّب تاني" });
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    await onSave({ categoryId, name: name.trim(), description: description.trim(), price: Math.round(priceNum * 100) / 100, ...(imageUrl ? { imageUrl } : {}) });
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex gap-4">
        <label className="relative grid size-24 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-border bg-surface-muted text-muted hover:border-primary">
          {uploading ? (
            <Spinner />
          ) : imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- معاينة الصورة
            <img src={imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs">
              <Icon name="image" />
              صورة
            </span>
          )}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} aria-label="صورة الصنف" />
        </label>
        <div className="flex flex-1 flex-col gap-3">
          <Input label="اسم الصنف" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
          {imageUrl && (
            <button type="button" onClick={() => setImageUrl(undefined)} className="self-start text-sm text-danger">
              شيل الصورة
            </button>
          )}
        </div>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">الوصف (اختياري)</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          maxLength={140}
          className="resize-none rounded-md border border-border bg-surface px-4 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Input label="السعر (جنيه)" inputMode="decimal" dir="ltr" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="55" />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">القسم</span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-12 rounded-md border border-border bg-surface px-3 outline-none focus:border-primary"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex gap-2 border-t border-border pt-4">
        <Button type="submit" loading={busy} disabled={!valid || uploading}>
          حفظ
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          إلغاء
        </Button>
      </div>
    </form>
  );
}
