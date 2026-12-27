# 🏗️ بنية المشروع - Architecture

## 📁 هيكل المجلدات

```
├── netlify/
│   ├── database/migrations/  # جداول قاعدة البيانات وبياناتها الأولية
│   └── functions/            # rpc (كل العمليات)، auth، me، poster-image
├── server/
│   ├── handlers/             # منطق كل قسم، وكل دالة تحدد من يحق له استدعاؤها
│   ├── rpc.ts                # الصلاحيات
│   ├── auth.ts               # كلمات المرور والجلسات
│   └── db.ts                 # الوصول إلى قاعدة البيانات
│
├── src/
│   ├── app/                  # نقطة الدخول الرئيسية
│   │   └── App.tsx           # المكون الرئيسي
│   │
│   ├── features/             # الميزات (Feature-based structure)
│   │   ├── auth/            # المصادقة
│   │   │   ├── SignInForm.tsx
│   │   │   └── SignOutButton.tsx
│   │   │
│   │   ├── dashboard/       # لوحات التحكم
│   │   │   ├── Dashboard.tsx
│   │   │   └── ManagerDashboard.tsx
│   │   │
│   │   ├── statistics/      # الإحصائيات
│   │   │   ├── DailyStatsForm.tsx
│   │   │   ├── WeeklyStats.tsx
│   │   │   ├── MonthlyStats.tsx
│   │   │   ├── ManagerReview.tsx
│   │   │   └── ManageTopics.tsx
│   │   │
│   │   ├── campaigns/       # الحملات الصحية
│   │   │   └── Campaigns.tsx
│   │   │
│   │   ├── activities/      # الأنشطة
│   │   │   └── Activities.tsx
│   │   │
│   │   ├── health-centers/  # المراكز الصحية
│   │   │   └── HealthCenters.tsx
│   │   │
│   │   ├── posters/         # البوسترات
│   │   │   ├── Posters.tsx
│   │   │   └── PosterGallery.tsx
│   │   │
│   │   ├── reports/         # التقارير
│   │   │   └── Reports.tsx
│   │   │
│   │   └── admin/           # إدارة النظام
│   │       ├── UserManagement.tsx
│   │       ├── UserRegistration.tsx
│   │
│   ├── shared/              # الكود المشترك
│   │   ├── components/      # مكونات مشتركة
│   │   │   ├── LandingPage.tsx
│   │   │   └── NotificationBell.tsx
│   │   ├── types/           # تعريفات الأنواع
│   │   │   └── index.ts
│   │   ├── constants/       # الثوابت
│   │   │   └── index.ts
│   │   └── utils/           # وظائف مساعدة
│   │       └── index.ts
│   │
│   ├── components/          # مكونات UI الأساسية (Shadcn)
│   │   └── ui/
│   │       ├── button.tsx
│   │       ├── input.tsx
│   │       └── tabs.tsx
│   │
│   ├── lib/                 # مكتبات ووظائف مساعدة
│   │   ├── utils.ts         # وظائف Tailwind (cn)
│   │   ├── exportToExcel.ts # تصدير Excel
│   │   ├── dailyStatsExporter.ts
│   │   ├── reportExporter.ts
│   │   └── reportPrinter.ts
│   │
│   ├── main.tsx             # نقطة الدخول
│   └── index.css           # الأنماط العامة
│
├── public/                  # الملفات الثابتة
│   ├── kirkuk-logo.png
│   └── manifest.json
│
└── [config files]          # ملفات الإعدادات
```

## 🎯 مبادئ التصميم

### 1. Feature-Based Structure
- كل ميزة في مجلدها الخاص تحت `features/`
- كل ميزة تحتوي على مكوناتها وملفاتها ذات الصلة
- يسهل الصيانة والتوسع

### 2. Shared Resources
- `shared/` يحتوي على الكود المستخدم في أكثر من ميزة
- `types/` للتعريفات المشتركة
- `constants/` للثوابت
- `utils/` للوظائف المساعدة

### 3. Separation of Concerns
- **Frontend**: `src/features/` و `src/shared/`
- **Backend**: `netlify/functions/` و `server/`
- **UI Components**: `src/components/ui/`
- **Utilities**: `src/lib/`

## 📦 الاستيراد (Imports)

### من نفس الميزة
```typescript
import { Component } from "./Component";
```

### من ميزة أخرى
```typescript
import { Component } from "../other-feature/Component";
```

### من shared
```typescript
import { UserRole } from "../../shared/types";
import { APP_NAME } from "../../shared/constants";
import { formatDateArabic } from "../../shared/utils";
```

### من lib
```typescript
import { exportToExcel } from "../../lib/exportToExcel";
```

### بيانات الخادم
```typescript
import { api, useMutation, useQuery } from "@/lib/api";
```

## 🔧 إضافة ميزة جديدة

1. إنشاء مجلد جديد في `src/features/`
2. إضافة المكونات والملفات ذات الصلة
3. إذا كانت هناك أنواع أو ثوابت مشتركة، أضفها في `shared/`
4. أضف دوال الخادم في `server/handlers/`

## 📝 ملاحظات مهمة

- **`src/app/`** لهيكل التطبيق فقط: القائمة والصفحات
- **استخدم `shared/` للكود المشترك** - لا تكرر الكود
- **حافظ على البنية الهرمية** - كل ميزة في مجلدها
- **استخدم TypeScript types** - من `shared/types/` عندما يكون ذلك ممكناً

## 🚀 التطوير المستقبلي

هذه البنية قابلة للتوسع بسهولة:
- إضافة ميزات جديدة: مجلد جديد في `features/`
- إضافة أنواع مشتركة: تحديث `shared/types/`
- إضافة ثوابت: تحديث `shared/constants/`
- إضافة وظائف مساعدة: تحديث `shared/utils/`

