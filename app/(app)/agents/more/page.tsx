import { redirect } from "next/navigation";

// Up for grabs, the schedule and the project notes are views on the agents page now.
export default function AgentsMorePage() {
  redirect("/agents#autopilot");
}
