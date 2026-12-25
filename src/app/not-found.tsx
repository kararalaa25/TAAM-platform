import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <p className="font-mono text-sm font-bold text-[#ec6b2f]">404</p>
      <h1 className="mt-2 text-3xl font-black text-white">الصفحة غير موجودة</h1>
      <p className="mt-2 text-sm text-[#a1a1a1]">
        ربما تم نقل هذه الخدمة أو حذفها. يمكنك العودة لتصفح الكتالوج.
      </p>
      <Link
        href="/services"
        className="brand-pill mt-6 inline-flex h-11 items-center justify-center rounded-full px-7 text-sm font-bold"
      >
        تصفح الخدمات
      </Link>
    </div>
  );
}
