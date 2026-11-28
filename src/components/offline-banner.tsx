"use client";

import { useEffect, useState } from "react";

export function OfflineBanner() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (online) return null;
  return (
    <div role="status" className="bg-[#8a3b2a] px-4 py-2 text-center text-sm text-white">
      أنت غير متصل. يمكن تصفح الصفحات المحفوظة، ولا يمكن إرسال طلب شراء بدون اتصال.
    </div>
  );
}
