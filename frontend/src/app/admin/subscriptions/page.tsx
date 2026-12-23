import type {Metadata} from "next";
import { SubscriptionsAdmin } from "@/components/admin/subscriptions/SubscriptionsAdmin";

export const metadata: Metadata = { title: "সাবস্ক্রিপশন" };

export default function AdminSubscriptionsPage() {
  return <SubscriptionsAdmin />;
}
