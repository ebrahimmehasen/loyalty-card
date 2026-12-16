/**
 * أنواع الداتا في Firestore. الشرح الكامل: docs/data-model.md
 */
import type { GeoPoint, Timestamp } from "firebase-admin/firestore";

export type Role = "customer" | "branch_manager" | "brand_owner" | "super_admin";

/** Custom Claims على الـ Auth token */
export interface AuthClaims {
  role?: Role;
  brandIds?: string[];
  branchIds?: string[];
}

export type StampIcon = "cup" | "donut" | "star" | "custom";

export interface NotificationTemplate {
  title: string;
  body: string;
}

export interface Brand {
  name: string;
  logo?: string;
  theme: {
    primaryColor: string;
    accentColor: string;
    cardBackground: string;
    stampIcon: StampIcon;
    stampIconUrl?: string;
  };
  reward: { stampsRequired: number; rewardTitle: string };
  notificationTemplates: {
    normal: NotificationTemplate;
    nearReward: NotificationTemplate;
    winback: NotificationTemplate;
  };
  ownerId: string;
  createdAt: Timestamp;
}

export type Weekday = "sat" | "sun" | "mon" | "tue" | "wed" | "thu" | "fri";
export type OpeningHours = Partial<Record<Weekday, { open: string; close: string } | null>>;

export interface Branch {
  brandId: string;
  name: string;
  address: string;
  location: GeoPoint;
  geohash: string;
  radiusMeters: number;
  openingHours: OpeningHours;
  isActive: boolean;
  /** الفرع اتوقف أوتوماتيك عشان الاشتراك خلص (بيرجع شغال لما الدفعة تتسجّل) */
  suspendedForSubscription?: boolean;
}

export interface BranchPrivate {
  brandId: string;
  qrToken: string;
  subscription: {
    plan: string;
    startDate: Timestamp;
    endDate: Timestamp;
    paid: boolean;
    lastPaymentAt?: Timestamp;
    graceDays?: number;
  };
}

/** branchPrivate/{branchId}/payments/{id} — Functions بس (adminRecordPayment) */
export interface Payment {
  amount: number; // جنيه
  months: number;
  periodStart: Timestamp;
  periodEnd: Timestamp;
  note: string;
  recordedBy: string;
  createdAt: Timestamp;
}

/** adminAlerts/{id} — تنبيهات الاشتراكات (subscriptionsDaily) */
export interface AdminAlert {
  type: "expiring" | "suspended";
  branchId: string;
  brandId: string;
  branchName: string;
  brandName: string;
  daysLeft?: number;
  endDate: Timestamp;
  resolved: boolean;
  createdAt: Timestamp;
}

export interface UserProfile {
  name: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  role: Role;
  brandIds?: string[];
  branchIds?: string[];
  fcmTokens: string[];
  notificationsOptIn: boolean;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface Card {
  brandId: string;
  uid: string;
  customerName: string;
  customerPhone?: string;
  customerPhotoUrl?: string;
  stamps: number;
  totalStampsEver: number;
  rewardsRedeemed: number;
  lastRedeemedAt?: Timestamp;
  lastStampAt?: Timestamp;
  /** YYYY-MM-DD بتوقيت القاهرة */
  lastScanDate?: string;
  lastVisitBranchId?: string;
  joinedAt: Timestamp;
  joinedBranchId: string;
}

export const cardId = (brandId: string, uid: string) => `${brandId}_${uid}`;

export type StampEventType = "scan" | "order" | "manual" | "redeem";

export interface StampEvent {
  cardId: string;
  brandId: string;
  uid: string;
  branchId: string;
  /** اسم الفرع وقت الختم (لسجل الزيارات من غير قراية إضافية) */
  branchName?: string;
  type: StampEventType;
  points: number;
  orderId?: string;
  /** للصرف: مين من الموظفين صرف */
  redeemedBy?: string;
  location?: GeoPoint;
  createdAt: Timestamp;
}

export interface MenuCategory {
  name: string;
  order: number;
  isAvailable: boolean;
}

export interface MenuItem {
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
  order: number;
}

export type OrderStatus = "pending" | "accepted" | "ready" | "completed" | "cancelled";

export interface Order {
  brandId: string;
  /** إضافة: عشان شاشة التتبع واللوحة من غير قراية إضافية */
  brandName?: string;
  branchName?: string;
  customerPhotoUrl?: string;
  branchId: string;
  uid: string;
  customerName: string;
  customerPhone?: string;
  items: { itemId: string; name: string; price: number; qty: number; note?: string }[];
  total: number;
  status: OrderStatus;
  notes?: string;
  pointsAwarded: boolean;
  statusHistory: { status: OrderStatus; at: Timestamp; by: string }[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Campaign {
  scope: "global" | "brand";
  brandId?: string;
  title: string;
  body: string;
  image?: string;
  link?: string;
  segment: { type: "all" | "inactive" | "nearReward"; days?: number };
  scheduledAt?: Timestamp;
  sentAt?: Timestamp;
  /** scheduled: الأدمن (بيتبعت لما scheduledAt ييجي). sent/failed: بيتكتب من الـ Functions بس */
  status?: "scheduled" | "sent" | "failed";
  error?: "INVALID" | "DAILY_LIMIT" | "BRAND_NOT_FOUND";
  /** targeted: اللي في الشريحة وموافقين على الإشعارات وعندهم جهاز */
  stats?: { sent: number; opened: number; targeted?: number };
  createdBy: string;
  createdAt: Timestamp;
}

export interface NotificationLog {
  uid: string;
  brandId: string;
  branchId: string;
  template: "normal" | "nearReward" | "winback" | "campaign";
  sentAt: Timestamp;
}

/**
 * redeemCodes/{code}: QR مؤقت لصرف المكافأة (صالح دقيقتين، مرة واحدة).
 * Functions بس بتقرا وتكتب. الكود نفسه هو الـ id (عشوائي 128 bit).
 */
export interface RedeemCode {
  cardId: string;
  brandId: string;
  uid: string;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  usedAt?: Timestamp;
  usedBy?: string;
  usedBranchId?: string;
}
