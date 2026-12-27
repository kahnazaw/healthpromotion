import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/api";
import AuthCard, { Field, SubmitButton } from "./AuthCard";

type Mode = "signIn" | "signUp" | "forgot" | "recoverAdmin";
const TITLES: Record<Mode, string> = {
  signIn: "تسجيل الدخول",
  signUp: "إنشاء حساب",
  forgot: "نسيت كلمة المرور؟",
  recoverAdmin: "استعادة حساب مدير النظام",
};
const LINK = "text-sm font-medium text-blue-600 hover:underline";

export function SignInForm() {
  const { signIn, signUp, recoverAdmin } = useAuth();
  const [mode, setMode] = useState<Mode>("signIn");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "");
    const credentials = { email: value("email"), password: value("password") };
    setSubmitting(true);
    try {
      if (mode === "signUp") await signUp({ name: value("name"), ...credentials });
      else if (mode === "recoverAdmin") await recoverAdmin({ code: value("code"), ...credentials });
      else await signIn(credentials);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "حدث خطأ");
      setSubmitting(false);
    }
  };

  if (mode === "forgot") {
    return (
      <AuthCard title={TITLES.forgot}>
        <div className="bg-blue-50 rounded-xl p-4 text-start text-gray-700 space-y-2">
          <p>تواصل مع مدير النظام واطلب منه رابط تغيير كلمة المرور.</p>
          <p className="text-sm">الرابط يعمل مرة واحدة خلال 24 ساعة، وتختار منه كلمة مرورك الجديدة بنفسك.</p>
        </div>
        <div className="mt-6 flex justify-between">
          <button type="button" className={LINK} onClick={() => setMode("signIn")}>العودة للدخول</button>
          <button type="button" className={LINK} onClick={() => setMode("recoverAdmin")}>أنا مدير النظام</button>
        </div>
      </AuthCard>
    );
  }

  const choosing = mode !== "signIn";
  return (
    <AuthCard title={TITLES[mode]}>
      <form key={mode} className="flex flex-col gap-4" onSubmit={(e) => void handleSubmit(e)}>
        {mode === "signUp" && <Field label="الاسم الكامل" name="name" autoComplete="name" minLength={2} />}
        <Field label="البريد الإلكتروني" name="email" type="email" autoComplete="email" />
        {mode === "recoverAdmin" && (
          <Field
            label="رمز الطوارئ" name="code" autoComplete="off" dir="ltr"
            hint="القيمة التي وضعتها في Netlify باسم ADMIN_RECOVERY_CODE"
          />
        )}
        <Field
          label={mode === "recoverAdmin" ? "كلمة المرور الجديدة" : "كلمة المرور"}
          name="password" type="password"
          autoComplete={choosing ? "new-password" : "current-password"}
          minLength={choosing ? 8 : undefined}
          hint={choosing ? "8 أحرف على الأقل" : undefined}
        />
        <SubmitButton submitting={submitting}>
          {mode === "signUp" ? "إنشاء الحساب" : mode === "recoverAdmin" ? "حفظ والدخول" : "دخول"}
        </SubmitButton>
      </form>

      {mode === "signIn" && (
        <p className="mt-4 text-center">
          <button type="button" className={LINK} onClick={() => setMode("forgot")}>نسيت كلمة المرور؟</button>
        </p>
      )}
      <p className="mt-3 text-center text-sm text-gray-600">
        {mode === "signIn" ? "ليس لديك حساب؟ " : mode === "signUp" ? "لديك حساب؟ " : ""}
        <button type="button" className={LINK} onClick={() => setMode(mode === "signIn" ? "signUp" : "signIn")}>
          {mode === "signIn" ? "أنشئ حساباً" : mode === "signUp" ? "سجّل الدخول" : "العودة للدخول"}
        </button>
      </p>
    </AuthCard>
  );
}
