import type { Metadata } from "next";
import { DesignShowcase } from "./design-showcase";

export const metadata: Metadata = { title: "نظام التصميم · كارت الولاء" };

export default function DesignPage() {
  return <DesignShowcase />;
}
