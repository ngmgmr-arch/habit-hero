# بطل العادات ⚔️

موقع شخصي لبناء العادات: شخصية ثلاثية الأبعاد بستايل الألعاب تكبر مع كل عادة، والمكان حولها يتغير (كتب، أدوات قوة، نور...).
كل يوم تنجز فيه نصف عاداتك تتقدم خطوة في رحلة على مدن السعودية ومعالمها، من بريدة إلى العلا، والذهب من العادات يشتري عتاد البطل. وتقدر تضيف مواعيدك لتقويم الآيفون.
البيانات محفوظة على جوالك فقط.

## التشغيل محلياً
```
npm install
npm run dev
```
الاختبارات: `npx vitest run` (المحرك) و `npx playwright test` (تجربة كاملة).

## النشر (مرة وحدة)

### ١) الموقع على GitHub Pages (مجاني)
1. ارفع المستودع إلى GitHub على فرع `main`.
2. في المستودع: Settings ← Pages ← Source: **GitHub Actions**.
3. كل رفع على `main` ينشر الموقع تلقائياً على `https://اسمك.github.io/habit-hero/`.

### ٢) خادم التذكيرات على Cloudflare Workers (مجاني)
```
cd push && npm install
npx wrangler login
npx wrangler kv namespace create SUBS      # انسخ الـ id إلى wrangler.toml
node ../scripts/vapid.mjs                  # يطلع مفتاحين
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler deploy                         # يطلع رابط مثل https://habit-hero-push.xxx.workers.dev
```
عدّل في `wrangler.toml`: `ALLOWED_ORIGIN` = رابط موقعك (مثل `https://اسمك.github.io`).

### ٣) اربط الموقع بالخادم
في GitHub: Settings ← Secrets and variables ← Actions ← **Variables**:
- `VITE_PUSH_URL` = رابط الـ Worker
- `VITE_VAPID_PUBLIC_KEY` = المفتاح العام

ثم أعد تشغيل النشر (Actions ← Deploy ← Run workflow).

### ٤) على الآيفون
افتح الموقع في Safari ← زر المشاركة ← **إضافة إلى الشاشة الرئيسية** ← افتحه من الأيقونة ← المزيد ← **فعّل الإشعارات الذكية**.

## الخصوصية
- كل بياناتك في جوالك. خذ نسخة احتياطية من الإعدادات كل فترة.
- خادم التذكيرات يعرف فقط: أوقات التذكير، ونصوصها، وأي تذكير تم اليوم. التذكير الخاص بالحصن نصّه دائماً «لحظة ثبات 🛡️».

## الرسومات
النماذج ثلاثية الأبعاد من Quaternius (CC0) — التفاصيل في `public/models/LICENSE.md`.
