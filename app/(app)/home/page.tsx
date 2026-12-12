import { redirect } from "next/navigation";

// The old home base. Home is now the dashboard.
export default function HomeBasePage() {
  redirect("/dashboard");
}
