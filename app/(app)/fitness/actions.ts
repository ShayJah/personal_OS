"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/dal";
import { userToday } from "@/lib/user/preferences";
import { planSession } from "@/lib/training";
import { planSessionSchema } from "@/lib/validation/fitness";

const DAY_MS = 86_400_000;

export async function planSessionAction(formData: FormData) {
  const session = await requireSession();
  const input = planSessionSchema.parse(Object.fromEntries(formData));

  // Only plan from today up to two weeks out, so a stale form can't write to the past.
  const today = await userToday(session.user.id);
  const target = new Date(`${input.date}T00:00:00.000Z`).getTime();
  if (target < today.getTime() || target > today.getTime() + 14 * DAY_MS) {
    throw new Error("Pick a day from today to two weeks ahead.");
  }

  await planSession(session.user.id, input);
  revalidatePath("/fitness");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}
