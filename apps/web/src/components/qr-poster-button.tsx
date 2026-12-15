"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { scanUrl } from "@/lib/config";
import { downloadQrPosterPdf, type QrPosterInput } from "@/lib/qr-poster";

/** زرار "تحميل QR": بيطلّع PDF A5 جاهز للطباعة. */
export function QrPosterButton({
  qrToken,
  ...poster
}: Omit<QrPosterInput, "url"> & { qrToken: string }) {
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const onClick = async () => {
    setLoading(true);
    try {
      const slug = poster.branchName.replace(/\s+/g, "-");
      await downloadQrPosterPdf({ ...poster, url: scanUrl(qrToken) }, `QR-${slug}.pdf`);
      toast({ tone: "success", title: "الـ QR اتحمّل", description: "اطبعه A5 وحطه على الكاشير" });
    } catch {
      toast({ tone: "danger", title: "مقدرناش نعمل الملف", description: "جرّب تاني" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={onClick} loading={loading} icon={<span aria-hidden>⬇️</span>}>
      تحميل QR
    </Button>
  );
}
