"use client";

import { RestaurantOverview } from "@/components/dashboard/restaurant-overview";
import { useActiveClient } from "@/lib/client-context";

export default function DashboardPage() {
  const { activeClient } = useActiveClient();
  return <RestaurantOverview key={activeClient.id} client={activeClient} />;
}
