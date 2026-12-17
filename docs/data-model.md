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

`subscription.graceDays`: أيام السماح بعد ما الاشتراك يخلص قبل ما الفرع يتوقف (الأدمن بيحددها، الافتراضي 3). `paid`: آخر فترة اتدفعت؟

#### `branchPrivate/{branchId}/payments/{id}` — برومبت 9
`amount (جنيه), months, periodStart, periodEnd, note, recordedBy, createdAt` — سجل المدفوعات. قراءة: super_admin وصاحب البراند. كتابة: `adminRecordPayment` / `adminCreateBranch` بس.

#### الاشتراكات (`subscriptionsDaily`) — برومبت 9
Cloud Scheduler كل يوم 9 الصبح بتوقيت القاهرة (`functions/src/admin/subscriptions.ts`):
- فاضل **7 أو 3 أيام أو يوم** ومتدفعش للفترة الجاية ← تنبيه في `adminAlerts` + إيميل لصاحب البراند في `mail`. الـ ID فيه تاريخ النهاية وعدد الأيام، فالتنبيه مايتكررش لو الـ Scheduler اشتغل مرتين.
- خلص ← `paid: false`.
- خلص وعدّت فترة السماح ← الفرع `isActive: false, suspendedForSubscription: true` (الـ Scan بيرجّع `BRANCH_INACTIVE`) + تنبيه وإيميل.
- `adminRecordPayment` بيمدّ الاشتراك من آخر تاريخ نهاية (أو من النهارده لو خلص)، ويقفل التنبيهات المفتوحة، ويرجّع الفرع يشتغل **لو كان متوقف بسبب الاشتراك بس** (الفرع اللي الأدمن وقّفه بإيده بيفضل متوقف).

نفس حسابات الأيام (`cairoDaysBetween`, `subscriptionState`) في `apps/web/src/lib/subscription.ts` — لازم يفضلوا متطابقين.

### `adminAlerts/{id}` — برومبت 9
`type (expiring|suspended), branchId, brandId, branchName, brandName, endDate, daysLeft?, resolved, resolvedAt?, createdAt` — Functions بس بتعمل. super_admin يقرأ ويعلّم `resolved` (وبس).

### `mail/{id}` — برومبت 9
بصيغة إضافة **Trigger Email** (`to, message {subject, text, html}`). Functions بس، ومحدش يقرأه من التطبيق أو اللوحة.

### أوامر الأدمن (Callables، super_admin بس) — برومبت 9
| Function | بيعمل إيه |
|---|---|
| `adminCreateBrand` | براند جديد (ثيم من لونين، المكافأة، القوالب الافتراضية) + حساب صاحبه |
| `adminSetBrandOwner` | يغيّر صاحب البراند (ولو الإيميل عنده حساب صاحب براند، البراند بيتضافله) |
| `adminCreateBranch` | فرع + `branchPrivate` (qrToken واشتراك) + أول دفعة لو فيه مبلغ + مدير اختياري |
| `adminAddManager` | مدير لفرع |
| `adminRecordPayment` | دفعة وتمديد (شوف فوق) |

حسابات الموظفين بتتعمل بالإيميل، والرد فيه **لينك تعيين الباسورد** (الأدمن بيبعته). لو الإيميل عنده حساب بدور مختلف ← `ROLE_CONFLICT`. الأخطاء في `details.code`.

### `users/{uid}`
| Field | Type | ملاحظات |
|---|---|---|
| name | string | 1–60 حرف |
| phone | string? | لازم يطابق رقم الـ Auth |
| email | string? | للموظفين |
| photoUrl | string? | |
| role | string | للعرض بس، الصلاحية الحقيقية من الـ Claims |
| brandIds | string[] | للموظفين |
| fcmTokens | string[] | **أجهزة الإشعارات**: Firebase Installation IDs (FID) مش tokens (FCM الجديد). أقصى 10 (القواعد بتمنع أكتر) |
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
| brandName, branchName | string — **إضافة**: لشاشة التتبع واللوحة من غير قراية إضافية |
| customerName, customerPhone, customerPhotoUrl? | string |
| items | `{ itemId, name, price, qty, note? }[]` — الاسم والسعر من المنيو على السيرفر وقت الطلب |
| total | number — بيتحسب في `createOrder` (بالقرش عشان مفيش أخطاء كسور) |
| status | `pending` → `accepted` → `ready` → `completed`، أو `cancelled` من أي حالة قبل completed |
| notes | string? (≤ 300) |
| pointsAwarded | bool — **إضافة**: الـ Trigger يعلّمه عشان النقط ماتتضافش مرتين |
| statusHistory | `{ status, at, by }[]` — بيكتبه الـ Trigger بس (`by` = مين غيّر الحالة) |
| createdAt, updatedAt | timestamp |

قراءة: صاحب الطلب، مدير الفرع، صاحب البراند، super_admin. إنشاء: Function بس. تعديل: الموظفين يغيّروا `status` لقدّام بس (+ `updatedAt`)، والعميل يلغي طلبه وهو `pending` بس. `statusHistory` و`pointsAwarded` محدش يكتبهم غير الـ Functions.

#### دورة الطلب
1. **`createOrder`** (callable، العميل): `{ branchId, items: [{ itemId, qty (1–20), note? }] (≤ 30 سطر), notes? }` ← `{ orderId, total }`.
   - الأسعار والأسماء من `menus/{branchId}/items` على السيرفر. أي سعر أو total جاي من التطبيق بيتجاهل.
   - أخطاء (`details.code`): `PROFILE_REQUIRED`، `INVALID_INPUT`، `BRANCH_INACTIVE` (الفرع مقفول أو الاشتراك خلص)، `BRANCH_CLOSED` (برّه مواعيد الفرع بتوقيت القاهرة)، `ITEM_UNAVAILABLE` (+ `itemIds`, `names`: صنف مش متاح أو قسمه مش متاح أو مش موجود)، `TOO_MANY_OPEN_ORDERS` (أقصى 3 طلبات مفتوحة للعميل).
   - المواعيد: يوم مش موجود أو `null` = مقفول، وفرع من غير مواعيد خالص = فاتح، و`close` قبل `open` = بيعدّي نص الليل (07:00 → 02:00).
2. **`updateOrderStatus`** (callable): `{ orderId, status }`. محدش بيكتب في الطلب مباشرة (القواعد بتمنع create وupdate).
   - **الموظف** (super_admin، صاحب البراند، مدير الفرع): لقدّام بس، pending ← accepted/cancelled، accepted ← ready/cancelled، ready ← completed/cancelled.
   - **العميل:** يلغي طلبه وهو لسه `pending` بس.
   - أخطاء (`details.code`): `UNAUTHENTICATED`، `INVALID_ARGUMENT`، `NOT_FOUND`، `PERMISSION_DENIED`، `INVALID_TRANSITION`. التحقق والكتابة في Transaction، فلو اتنين داسوا في نفس اللحظة واحد بس اللي بيعدّي.
   - بعد الكتابة بينادي `handleOrderUpdate` (`functions/src/order/onOrderUpdated.ts`)، اللي بيعمل التالي:
   - يضيف سطر في `statusHistory`.
   - **`completed`**: في Transaction، لو `pointsAwarded` لسه false: **+2** على الكارت (ولو مفيش كارت بيتعمل)، و`stampEvent` نوعه `order` بـ `points: 2` و`orderId`، و`pointsAwarded = true`. **مش** بيلمس `lastScanDate`، يعني الطلب مش بيتحسب في "ختم واحد في اليوم" بتاع الـ Scan.
   - **`cancelled`**: مفيش نقط.
   - إشعار FCM للعميل مع كل حالة (اتقبل، جاهز، اتسلّم، اتلغى). لو العميل هو اللي لغى مفيش إشعار. لو الإشعار فشل النقط مش بتتأثر، والأجهزة اللي مبقتش شغالة بتتمسح من `fcmTokens`.

إشعارات الطلبات معاملات (transactional): بتوصل لأي حد طلب، وإذن الإشعارات بيتطلب بعد أول طلب. `notificationsOptIn` للعروض وإشعارات القرب بس.

### `campaigns/{id}`
`scope (global|brand), brandId?, title, body, image?, link?, segment {type: all|inactive|nearReward, days?}, scheduledAt?, status? (scheduled|sent|failed), error?, sentAt?, stats {sent, opened, targeted?}, createdBy, createdAt`

قراءة/إنشاء: super_admin أي حاجة، موظفين البراند لـ `scope = brand` بتاع براندهم. `status` و`sentAt` و`stats` بتتكتب من Function بس.

#### إرسال حملة البراند (`sendCampaign`) — برومبت 8
اللوحة بتعمل `create` لمستند فيه `scope: "brand"` بس (القواعد: `title` 1–65، `body` 1–180، `segment` صح، `inactive.days` من 1 لـ 365، `createdBy` = اللي عامل Login، `createdAt` = وقت السيرفر، ومن غير `scheduledAt/status/sentAt/stats`). الحملة بتتبعت على طول، ومحدش يعدّلها أو يمسحها بعد ما الـ Function تمسكها.

بعد الإنشاء اللوحة بتنادي **`sendCampaign {campaignId}`** (callable: اللي عمل الحملة بس، `createdBy`). جوه Transaction بتتأكد إنها ماتبعتتش قبل كده ومش مجدولة لبعدين، وبعدين:
- نص غلط ← `status: failed, error: INVALID`
- البراند بعت حملتين النهارده بتوقيت القاهرة ← `status: failed, error: DAILY_LIMIT` (`MAX_BRAND_CAMPAIGNS_PER_DAY = 2`)
- غير كده ← `status: sent, sentAt` وبعدين بتبعت لكل عميل في الشريحة موافق على الإشعارات (`notificationsOptIn`) وعنده جهاز، على قناة `offers` و`data: {type: "campaign", campaignId, brandId, cardId}` (الضغط بيفتح الكارت). في الآخر بتكتب `stats.sent` (اللي وصل) و`stats.targeted` (عدد الأجهزة).

الشرايح: `all` كل اللي عنده كارت؛ `inactive` آخر ختم (أو التسجيل) من `days` يوم أو أكتر (الافتراضي 14)؛ `nearReward` فاضله 1–3 أختام. نفس المنطق في `functions/src/campaign/sendCampaign.ts` و`apps/web/src/lib/segments.ts` (اللوحة بتعرض عدد الشريحة قبل الإرسال).
Indexes: `campaigns (scope, brandId, createdAt)` للسجل، و`campaigns (brandId, sentAt)` لحد اليوم.

#### إعلانات الأدمن (`scope: "global"`) — برومبت 9
- **الجمهور:** من غير `brandId` ← كل العملاء (`users` بـ `role: customer` و`notificationsOptIn`)، والشريحة لازم `all`. مع `brandId` ← عملاء البراند بالشريحة.
- مفيش حد يومي (الحد للبراند بس). `image` لازم HTTPS (أو Storage Emulator وإحنا على الـ Emulator)، و`link` مسار جوه التطبيق (`/order`) أو HTTPS.
- **مجدول:** `status: "scheduled"` + `scheduledAt` ← اللوحة مابتناديش `sendCampaign`، والـ cron (`/api/cron/dispatch-campaigns` كل 5 دقايق) بيبعت اللي ميعاده جه. الأدمن يلغيه بالمسح قبل ما يتبعت.
- **اتفتح:** التطبيق بينادي `campaignOpened {campaignId}` لما العميل يدوس على الإشعار. بيتحسب مرة واحدة لكل عميل (`campaigns/{id}/opens/{uid}`) ويزوّد `stats.opened`. بعدها التطبيق بيفتح `link` (أو الكارت).

### `notificationLog/{uid}_{brandId}_{YYYY-MM-DD}`
`uid, brandId, branchId, template, sentAt` — Functions بس. super_admin يقرأ.
الـ ID نفسه هو قفل "إشعار واحد في اليوم لكل براند" (التاريخ بتوقيت القاهرة): الـ Function بتعمل `create`، فلو طلبين وصلوا في نفس اللحظة واحد بس بيعدّي.

#### إشعار القرب (`onNearBranch`) — برومبت 7
التطبيق بيسجّل Geofence لأقرب فروع البراندات اللي العميل عنده فيها كارت (iOS: 20 منطقة بالكتير ← 19 فرع + دايرة "تحديث" حوالين العميل؛ لما يخرج منها التطبيق يعيد الحساب). أول ما يدخل دايرة فرع بينادي `onNearBranch({branchId, lat?, lng?})`.

الـ Function بترجع `{sent: true, template}` أو `{sent: false, reason}` وبتتأكد بالترتيب:
1. الفرع شغال والاشتراك ساري (`BRANCH_INACTIVE`)، والفرع فاتح دلوقتي بتوقيت القاهرة (`BRANCH_CLOSED`)
2. لو اتبعت مكان: العميل فعلاً جوه نطاق الفرع + 500 متر سماحية (`TOO_FAR`)
3. العميل موافق على الإشعارات `notificationsOptIn` (`NOT_OPTED_IN`) وعنده جهاز متسجّل (`NO_DEVICE`)
4. عنده كارت في البراند (`NO_CARD`)
5. ماتعلّمش النهارده ومعملش طلب النهارده (غير الملغي) (`VISITED_TODAY`)
6. مااتبعتلوش إشعار من البراند ده النهارده (`ALREADY_NOTIFIED`)

اختيار القالب: فاضله 1–3 أختام ← `nearReward`؛ آخر ختم من أكتر من 14 يوم ← `winback`؛ غير كده `normal`. القوالب من `brands.notificationTemplates`، ولو مش موجودة الافتراضي (نفس النصوص في `functions/src/nearby/onNearBranch.ts` و`apps/web/src/lib/notification-templates.ts`). الإشعار على قناة `nearby` وفيه `data: {type: "nearby", branchId}`؛ الضغط عليه بيفتح منيو الفرع. لو الإرسال فشل، سجل اليوم بيتمسح عشان محاولة تانية تنفع.

القواعد على القوالب: لو موجودة لازم الـ 3 (`normal, nearReward, winback`) وكل واحد `{title ≤ 65, body ≤ 180}` ومش فاضيين.
Index: `orders (uid, brandId, createdAt)` لفحص "طلب النهارده".

### مسح الحساب — `deleteAccount` (Callable، العميل بس)

شرط Apple وGoogle Play. الكود في `functions/src/account/deleteAccount.ts`، والزرار في التطبيق `features/account`.

- **بيتمسح:** `users/{uid}`، كل `cards` بتاعته، `redeemCodes`، `notificationLog`، الملفات تحت `users/{uid}/` في Storage، وحساب الـ Auth.
- **بيتشال منه البيانات الشخصية ومش بيتمسح** (عشان أرقام البراند ماتتغيرش):
  - `orders`: `uid = "deleted"`، `customerName = "عميل محذوف"`، ومن غير موبايل ولا صورة.
  - `stampEvents`: `uid = cardId = "deleted"` ومن غير `location`.
- `campaigns/{id}/opens/{uid}` بيفضل (مفيهوش غير وقت الفتح).
- **أخطاء** (`details.code`): `STAFF_ACCOUNT` (حسابات الموظفين بتتقفل من الأدمن)، `OPEN_ORDERS` (عنده طلب pending/accepted/ready).
- لو اتنادت تاني بعد ما الحساب اتمسح من الـ Auth مابتقعش.
- طلبات المسح بالإيميل: `npm run delete-customer` (`functions/scripts/delete-customer.mjs`) بينادي نفس `deleteAccountLogic`. من غير `--yes` بيعرض بس.

الصفحات العامة على الويب: `/privacy` (سياسة الخصوصية) و`/delete-account` (طلب المسح من غير التطبيق، لـ Google Play). إيميل الدعم من `NEXT_PUBLIC_SUPPORT_EMAIL`.

---

## Storage
| Path | قراءة | كتابة |
|---|---|---|
| `users/{uid}/avatar.jpg` | أي حد عامل Login | صاحبه، صورة < 5MB |
| `brands/{brandId}/{file}` (لوجو، خلفية كارت، أيقونة) | عامة | brand_owner، super_admin |
| `brands/{brandId}/menu/{branchId}/{file}` | عامة | مدير الفرع، brand_owner، super_admin |
| `campaigns/{file}` | عامة | super_admin |
