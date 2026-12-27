import type { InputHTMLAttributes, ReactNode } from "react";
import Logo from "@/shared/components/Logo";

export default function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <div className="w-full max-w-md rounded-2xl shadow-2xl bg-white p-6 md:p-8">
        <div className="mb-6 text-center">
          <Logo className="mx-auto mb-3 w-20 h-20 object-contain" />
          <h1 className="text-lg md:text-xl font-bold text-gray-900 mb-1">دائرة صحة كركوك - قطاع كركوك الأول</h1>
          <p className="text-xs text-gray-500">برمجة وتصميم: م. صيدلي علاء صالح احمد</p>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">{title}</h2>
        {children}
      </div>
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> { label: string; name: string; hint?: string }

export function Field({ label, name, hint, type = "text", ...input }: FieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2 text-start" htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        dir={type === "text" ? undefined : "ltr"}
        required
        className="w-full px-4 py-3 rounded-lg bg-white border border-gray-200 shadow-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
        {...input}
      />
      {hint && <p className="mt-1 text-xs text-gray-500 text-start">{hint}</p>}
    </div>
  );
}

export function SubmitButton({ submitting, children }: { submitting: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={submitting}
      className="w-full px-4 py-3 rounded-lg font-semibold text-white bg-gradient-to-r from-blue-500 to-blue-600 shadow-md hover:shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {submitting ? "يرجى الانتظار..." : children}
    </button>
  );
}
