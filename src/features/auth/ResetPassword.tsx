import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/api";
import AuthCard, { Field, SubmitButton } from "./AuthCard";

/** Opened from the one-time link that an admin sends. */
export default function ResetPassword({ token, onDone }: { token: string; onDone: () => void }) {
  const { resetPassword } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== form.get("repeat")) {
      toast.error("كلمتا المرور غير متطابقتين");
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword({ token, password });
      toast.success("تم تغيير كلمة المرور");
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "حدث خطأ");
      setSubmitting(false);
    }
  };

  return (
    <AuthCard title="كلمة مرور جديدة">
      <form className="flex flex-col gap-4" onSubmit={(e) => void handleSubmit(e)}>
        <Field label="كلمة المرور الجديدة" name="password" type="password" autoComplete="new-password" minLength={8} hint="8 أحرف على الأقل" />
        <Field label="أعد كتابتها" name="repeat" type="password" autoComplete="new-password" minLength={8} />
        <SubmitButton submitting={submitting}>حفظ والدخول</SubmitButton>
      </form>
      <p className="mt-4 text-center">
        <button type="button" className="text-sm font-medium text-blue-600 hover:underline" onClick={onDone}>إلغاء</button>
      </p>
    </AuthCard>
  );
}
