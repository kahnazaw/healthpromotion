import { LOGO_URL } from "@/shared/constants";

export default function Logo({ className }: { className?: string }) {
  return <img src={LOGO_URL} alt="شعار دائرة صحة كركوك" className={className} />;
}
