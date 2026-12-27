import { useState } from "react";
import { toast } from "sonner";
import { api, useMutation, useQuery } from "@/lib/api";

/** Shown only until the first super admin exists. */
export default function AdminSetup() {
  const setupNeeded = useQuery(api.userManagement.setupNeeded);
  const claim = useMutation(api.userManagement.claimSuperAdmin);
  const [code, setCode] = useState("");
  if (!setupNeeded) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await claim({ code });
      toast.success("تم تعيينك مديراً للنظام");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "حدث خطأ");
    }
  };

  return (
    <details className="mt-6 border-t border-gray-200 pt-4 text-start">
      <summary className="cursor-pointer text-sm text-gray-600">أنا مدير النظام ولديّ رمز الإعداد</summary>
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="رمز الإعداد"
          dir="ltr"
          autoComplete="off"
          required
          className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-gray-300"
        />
        <button type="submit" className="px-4 py-2 rounded-lg bg-gray-900 text-white font-medium">تفعيل</button>
      </form>
    </details>
  );
}
