import { redirect } from "next/navigation";

// Home base now lives on Today: agents, spend, what shipped and body stats are all in one place.
export default function HomeBasePage() {
  redirect("/dashboard#agents");
}
