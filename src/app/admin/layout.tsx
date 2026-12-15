import { requirePage } from "@/lib/guard";
import { AdminTabs } from "@/components/admin/AdminTabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePage("/admin", "admin");
  return (
    <div className="space-y-8">
      <AdminTabs />
      {children}
    </div>
  );
}
