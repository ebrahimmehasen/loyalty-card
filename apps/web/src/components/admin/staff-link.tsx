"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/dashboard/icons";
import type { StaffResult } from "./admin-data";

/** نتيجة إنشاء حساب موظف: لينك تعيين الباسورد (يتبعت للموظف) أو إن الحساب كان موجود */
export function StaffLinkResult({ who, result }: { who: string; result: StaffResult }) {
  const [copied, setCopied] = useState(false);
  if (!result.created || !result.setupLink) {
    return (
      <p className="rounded-md bg-success/10 p-3 text-sm text-success">
        الحساب {result.email} كان موجود، واتضافله الصلاحية الجديدة. يدخل بنفس الباسورد بتاعه.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-muted p-3 text-sm">
      <p>
        اتعمل حساب لـ{who} (<span dir="ltr">{result.email}</span>). ابعتله اللينك ده عشان يحط الباسورد بتاعه، وبعدها يدخل على اللوحة بالإيميل:
      </p>
      <div className="flex items-center gap-2">
        <code dir="ltr" className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1.5 text-xs">
          {result.setupLink}
        </code>
        <Button
          size="sm"
          variant="secondary"
          icon={<Icon name={copied ? "check" : "copy"} className="size-4" />}
          onClick={async () => {
            await navigator.clipboard.writeText(result.setupLink!);
            setCopied(true);
          }}
        >
          {copied ? "اتنسخ" : "انسخ"}
        </Button>
      </div>
    </div>
  );
}
