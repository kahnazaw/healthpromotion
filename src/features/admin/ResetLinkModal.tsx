import { toast } from "sonner";

export default function ResetLinkModal({ userName, link, onClose }: { userName: string; link: string; onClose: () => void }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("تم نسخ الرابط");
    } catch {
      toast.error("تعذّر النسخ، حدّد الرابط وانسخه يدوياً");
    }
  };

  return (
    <div className="fixed inset-0 !m-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 text-start">
        <h3 className="text-xl font-bold text-gray-900">رابط كلمة المرور لـ {userName}</h3>
        <p className="text-sm text-gray-600">
          أرسله إلى صاحب الحساب وحده. يعمل مرة واحدة خلال 24 ساعة، ولن يظهر مجدداً بعد إغلاق هذه النافذة.
        </p>
        <input
          readOnly dir="ltr" value={link} aria-label="رابط تغيير كلمة المرور" onFocus={(e) => e.target.select()}
          className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-gray-50 text-sm"
        />
        <div className="flex gap-3">
          <button onClick={() => void copy()} className="flex-1 px-4 py-3 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700">
            نسخ الرابط
          </button>
          <button onClick={onClose} className="px-4 py-3 rounded-xl bg-gray-200 text-gray-700 font-medium hover:bg-gray-300">إغلاق</button>
        </div>
      </div>
    </div>
  );
}
