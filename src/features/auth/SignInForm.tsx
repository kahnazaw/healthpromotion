import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/api";
import Logo from "@/shared/components/Logo";

const INPUT =
  "w-full px-4 py-3 rounded-lg bg-white border border-gray-200 shadow-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
const LABEL = "block text-sm font-medium text-gray-700 mb-2 text-start";

export function SignInForm() {
  const { signIn, signUp } = useAuth();
  const [isNew, setIsNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "");
    setSubmitting(true);
    try {
      const credentials = { email: value("email"), password: value("password") };
      await (isNew ? signUp({ name: value("name"), ...credentials }) : signIn(credentials));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "حدث خطأ");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <div className="w-full max-w-md rounded-2xl shadow-2xl bg-white p-6 md:p-8">
        <div className="mb-6 text-center">
          <Logo className="mx-auto mb-3 w-20 h-20 object-contain" />
          <h1 className="text-lg md:text-xl font-bold text-gray-900 mb-1">دائرة صحة كركوك - قطاع كركوك الأول</h1>
          <p className="text-xs text-gray-500">برمجة وتصميم: م. صيدلي علاء صالح احمد</p>
        </div>

        <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">{isNew ? "إنشاء حساب" : "تسجيل الدخول"}</h2>

        <form className="flex flex-col gap-4" onSubmit={(e) => void handleSubmit(e)}>
          {isNew && (
            <div>
              <label className={LABEL} htmlFor="name">الاسم الكامل</label>
              <input id="name" name="name" autoComplete="name" required minLength={2} className={INPUT} />
            </div>
          )}
          <div>
            <label className={LABEL} htmlFor="email">البريد الإلكتروني</label>
            <input id="email" name="email" type="email" dir="ltr" autoComplete="email" required className={INPUT} />
          </div>
          <div>
            <label className={LABEL} htmlFor="password">كلمة المرور</label>
            <input
              id="password" name="password" type="password" dir="ltr" required
              minLength={isNew ? 8 : undefined}
              autoComplete={isNew ? "new-password" : "current-password"}
              className={INPUT}
            />
            {isNew && <p className="mt-1 text-xs text-gray-500 text-start">8 أحرف على الأقل</p>}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full px-4 py-3 rounded-lg font-semibold text-white bg-gradient-to-r from-blue-500 to-blue-600 shadow-md hover:shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "يرجى الانتظار..." : isNew ? "إنشاء الحساب" : "دخول"}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-gray-600">
          {isNew ? "لديك حساب؟ " : "ليس لديك حساب؟ "}
          <button type="button" className="font-medium text-blue-600 hover:underline" onClick={() => setIsNew(!isNew)}>
            {isNew ? "سجّل الدخول" : "أنشئ حساباً"}
          </button>
        </p>
      </div>
    </div>
  );
}
