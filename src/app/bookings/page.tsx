import { requirePage } from "@/lib/guard";
import { MyBookings } from "@/components/MyBookings";
import { PageTitle } from "@/components/ui";
import { RULES } from "@/lib/config";

export default async function BookingsPage() {
  await requirePage("/bookings");
  return (
    <>
      <PageTitle eyebrow="Driver" title="My bookings" sub={`You can hold up to ${RULES.MAX_ACTIVE_PER_USER} upcoming bookings. Cancel any time before the start. If you don't check in within ${RULES.NO_SHOW_GRACE_MIN} minutes of the start, the slot is released.`} />
      <MyBookings />
    </>
  );
}
