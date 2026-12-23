import type {Metadata} from "next";
import { PlansAdmin } from "@/components/admin/plans/PlansAdmin";

export const metadata: Metadata = {
  title: "প্ল্যান ও মূল্য",
};

export default function AdminPlansPage() {
  return <PlansAdmin />;
}
