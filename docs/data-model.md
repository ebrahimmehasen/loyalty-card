# Firestore Data Model

> المرجع للأنواع في الكود: `functions/src/models.ts`. القواعد: `firestore.rules` و`storage.rules`. التستات: `tests/rules/`.

## الصلاحيات (Custom Claims)

كل مستخدم من الموظفين عنده Custom Claims بيتحطوا من Cloud Function (الأدمن بس):

| Claim | النوع | مين |
|---|---|---|
| `role` | `customer` \| `branch_manager` \| `brand_owner` \| `super_admin` | الكل (لو مش موجود = customer) |
| `brandIds` | `string[]` | branch_manager و brand_owner |
| `branchIds` | `string[]` | branch_manager بس (الفروع اللي بيديرها) |

> **إضافة على البلان:** `branchIds` claim، عشان القواعد تعرف مدير الفرع بيدير أنهي فرع من غير ما تقرأ مستندات زيادة.

## القاعدة الذهبية
- `cards` و`stampEvents` و`redeemCodes` و`notificationLog`: **مفيش أي كتابة من أي client** (ولا حتى super_admin). كل تغيير في النقط بيعدّي على Cloud Function، فكل نقطة ليها stampEvent في السجل.
- `orders`: الإنشاء من Function بس (`createOrder`) عشان الأسعار تتحسب من السيرفر. الموظفين يغيّروا الحالة لقدّام بس.

---

## Collections

### `brands/{brandId}`
| Field | Type | ملاحظات |
|---|---|---|
| name | string | |
| logo | string? | Storage URL |
| theme | `{ primaryColor, accentColor, cardBackground, stampIcon }` | `cardBackground` = hex أو URL صورة. `stampIcon` = cup \| donut \| star \| custom |
| theme.stampIconUrl | string? | لو `stampIcon = custom` |
| reward | `{ stampsRequired: number, rewardTitle: string }` | |
| notificationTemplates | `{ normal, nearReward, winback }` كل واحد `{ title, body }` | متغيرات: `{brandName} {branchName} {firstName} {remaining} {rewardTitle}` |
| ownerId | string | uid صاحب البراند |
| createdAt | timestamp | |

قراءة: أي حد عامل Login. تعديل: super_admin، أو brand_owner للحقول `name, logo, theme, reward, notificationTemplates` بس.

### `branches/{branchId}` (بيانات عامة)
| Field | Type | ملاحظات |
|---|---|---|
| brandId | string | |
| name, address | string | |
| location | GeoPoint | |
| geohash | string | للبحث عن الأقرب |
| radiusMeters | number | افتراضي 300، من 50 لـ 2000 |
| openingHours | `{ [day: "sat".."fri"]: { open: "08:00", close: "23:00" } \| null }` | بتوقيت القاهرة |
| isActive | bool | بيتغيّر من الأدمن / Scheduler الاشتراكات بس |

قراءة: أي حد عامل Login. إنشاء/حذف: super_admin. تعديل: brand_owner (`name, address, location, geohash, radiusMeters, openingHours`)، branch_manager لفرعه (`openingHours, radiusMeters`).

### `branchPrivate/{branchId}` (بيانات حساسة) — **تعديل على البلان**
| Field | Type |
|---|---|
| brandId | string |
| qrToken | string |
| subscription | `{ plan, startDate, endDate, paid, lastPaymentAt, graceDays }` |

> البلان كان حاطط `qrToken` و`subscription` جوه `branches`. اتنقلوا هنا لأن Firestore مش بيسمح بإخفاء حقول معيّنة، وكان أي عميل هيقدر يقرأ حالة دفع كل الفروع.

قراءة: super_admin، brand_owner للبراند، branch_manager لفرعه (عشان يحمّل الـ QR). كتابة: super_admin بس (وتجديد الـ QR من Function).

### `users/{uid}`
| Field | Type | ملاحظات |
|---|---|---|
| name | string | 1–60 حرف |
| phone | string? | لازم يطابق رقم الـ Auth |
| email | string? | للموظفين |
| photoUrl | string? | |
| role | string | للعرض بس، الصلاحية الحقيقية من الـ Claims |
| brandIds | string[] | للموظفين |
| fcmTokens | string[] | |
| notificationsOptIn | bool | Checkbox برومبت 3 |
| createdAt, updatedAt | timestamp | |

العميل يعمل مستنده بـ `role: customer` ومن غير `brandIds`، ويعدّل `name, photoUrl, fcmTokens, notificationsOptIn, updatedAt` بس. الموظفين مش بيقروا `users` مباشرة: بيانات العميل متكررة في `cards`.

### `cards/{brandId}_{uid}`
| Field | Type |
|---|---|
| brandId, uid | string |
| customerName, customerPhone, customerPhotoUrl | string — **إضافة**: نسخة من بيانات العميل عشان جدول العملاء في اللوحة |
| stamps | number (الحالي) |
| totalStampsEver | number |
| rewardsRedeemed | number |
| lastRedeemedAt | timestamp? |
| lastStampAt | timestamp? |
| lastScanDate | string `YYYY-MM-DD` بتوقيت القاهرة — **إضافة**: لقاعدة "مرة في اليوم" |
| lastVisitBranchId | string |
| joinedAt | timestamp |
| joinedBranchId | string |

قراءة: صاحب الكارت، موظفين البراند، super_admin. كتابة: ممنوعة.

### `stampEvents/{id}`
| Field | Type |
|---|---|
| cardId | string |
| brandId, uid | string — **إضافة** عشان القواعد والاستعلامات |
| branchId | string |
| branchName | string — **إضافة**: اسم الفرع وقت الحدث، لسجل الزيارات من غير قراية إضافية |
| type | `scan` \| `order` \| `manual` \| `redeem` |
| points | number (سالب في redeem) |
| orderId | string? |
| location | GeoPoint? |
| redeemedBy | string? — الموظف اللي صرف (في redeem) |
| createdAt | timestamp |

نفس صلاحيات `cards`. التطبيق بيقرا السجل بـ `uid` + `brandId` مترتب بـ `createdAt` (Index في `firestore.indexes.json`).

### `redeemCodes/{code}` — **إضافة**: QR صرف المكافأة
| Field | Type |
|---|---|
| cardId, brandId, uid | string |
| createdAt, expiresAt | timestamp (صالح **دقيقتين**) |
| usedAt, usedBy, usedBranchId | لما يتصرف (مرة واحدة بس) |

الكود نفسه هو الـ id: عشوائي 128 bit. محتوى الـ QR: `LCR1:{code}`. **محدش يقرا أو يكتب** من أي client.

**الصرف:**
1. العميل: `createRedeemCode({cardId})`. لازم الكارت بتاعه، والأختام ≥ `stampsRequired`.
2. الكاشير (لوحة الفرع، برومبت 8): `redeemReward({code, branchId})`. لازم يكون super_admin، أو صاحب البراند، أو مدير الفرع ده. الـ Function بتتأكد من الصلاحية والانتهاء وإن الكود ماتصرفش قبل كده، وبتعيد حساب الأختام.
3. في Transaction واحدة: `stamps -= stampsRequired`، و`rewardsRedeemed + 1`، والكود يتعلّم إنه اتصرف، وstampEvent من نوع `redeem`.
4. التطبيق شايف الكارت Realtime، فأول ما `rewardsRedeemed` يزيد بيعرض "بالهنا والشفا".

**تعديل على البلان:** البلان بيقول "تصفّر الأختام". إحنا بنخصم عدد المكافأة بس. لو العميل كمّل 10 من 10 الاتنين واحد، بس لو اتعلّم مرة زيادة بعد ما كمّل الختم ده مش بيضيع عليه.

### `menus/{branchId}/categories/{id}` و `menus/{branchId}/items/{id}`
- category: `name, order, isAvailable`
- item: `categoryId, name, description, price, imageUrl, isAvailable, order`

قراءة: عامة (المنيو معلومة عامة، وصفحة الويب ممكن تعرضه). كتابة: مدير الفرع، صاحب البراند، super_admin.

### `orders/{id}`
| Field | Type |
|---|---|
| brandId, branchId, uid | string |
| customerName, customerPhone | string |
| items | `{ itemId, name, price, qty, note? }[]` |
| total | number |
| status | `pending` → `accepted` → `ready` → `completed`، أو `cancelled` من أي حالة قبل completed |
| notes | string? |
| pointsAwarded | bool — **إضافة**: الـ Trigger يعلّمه عشان النقط ماتتضافش مرتين |
| statusHistory | `{ status, at, by }[]` |
| createdAt, updatedAt | timestamp |

قراءة: صاحب الطلب، مدير الفرع، صاحب البراند، super_admin. إنشاء: Function بس. تعديل: الموظفين يغيّروا `status` لقدّام بس (+ `updatedAt`)، والعميل يلغي طلبه وهو `pending` بس.

### `campaigns/{id}`
`scope (global|brand), brandId?, title, body, image?, link?, segment {type: all|inactive|nearReward, days?}, scheduledAt?, sentAt?, stats {sent, opened}, createdBy, createdAt`

قراءة/إنشاء: super_admin أي حاجة، موظفين البراند لـ `scope = brand` بتاع براندهم. `sentAt` و`stats` بتتكتب من Function بس.

### `notificationLog/{uid}_{brandId}_{YYYY-MM-DD}`
`uid, brandId, branchId, template, sentAt` — Functions بس. super_admin يقرأ.

---

## Storage
| Path | قراءة | كتابة |
|---|---|---|
| `users/{uid}/avatar.jpg` | أي حد عامل Login | صاحبه، صورة < 5MB |
| `brands/{brandId}/{file}` (لوجو، خلفية كارت، أيقونة) | عامة | brand_owner، super_admin |
| `brands/{brandId}/menu/{branchId}/{file}` | عامة | مدير الفرع، brand_owner، super_admin |
| `campaigns/{file}` | عامة | super_admin |
