"use server";

import { userToday } from "@/lib/user/preferences";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/dal";
import { prisma } from "@/lib/db";
import { createTaskSchema, updateTaskSchema } from "@/lib/validation/task";
import { createTask, deleteTask, updateTask } from "@/lib/tasks";

function readTaskFields(formData: FormData) {
  const dueDateRaw = formData.get("dueDate");
  const priorityRaw = formData.get("priority");
  const projectIdRaw = formData.get("projectId");
  const tagsRaw = formData.get("tags");

  return {
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    dueDate: dueDateRaw ? String(dueDateRaw) : undefined,
    priority: priorityRaw ? Number(priorityRaw) : undefined,
    projectIdRaw: projectIdRaw ? String(projectIdRaw) : "",
    section: formData.get("section") ? String(formData.get("section")) : undefined,
    hasSectionField: formData.has("section"),
    tags: tagsRaw
      ? String(tagsRaw)
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : undefined,
  };
}

function revalidateTaskPaths(projectId?: string | null) {
  revalidatePath("/tasks");
  revalidatePath("/today");
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

export async function createTaskAction(formData: FormData) {
  const session = await requireSession();
  const { projectIdRaw, section, ...fields } = readTaskFields(formData);

  const body = createTaskSchema.parse({
    ...fields,
    section,
    projectId: projectIdRaw || undefined,
  });

  const task = await createTask(session.user.id, body);
  revalidateTaskPaths(task.projectId);
}

export async function updateTaskAction(taskId: string, formData: FormData) {
  const session = await requireSession();
  const { projectIdRaw, hasSectionField, section, ...fields } = readTaskFields(formData);

  const body = updateTaskSchema.parse({
    ...fields,
    projectId: projectIdRaw === "" ? null : projectIdRaw,
    // Only touch the section when the form actually had that field; an empty one clears it.
    section: hasSectionField ? (section ?? null) : undefined,
  });

  const task = await updateTask(session.user.id, taskId, body);
  revalidateTaskPaths(task.projectId);
}

export async function toggleTaskAction(taskId: string, completed: boolean) {
  const session = await requireSession();
  const task = await updateTask(session.user.id, taskId, { completed });
  revalidateTaskPaths(task.projectId);
}

export async function deleteTaskAction(taskId: string, projectId?: string | null) {
  const session = await requireSession();
  await deleteTask(session.user.id, taskId);
  revalidateTaskPaths(projectId);
}

export async function moveTaskToTodayAction(taskId: string) {
  const session = await requireSession();
  const task = await updateTask(session.user.id, taskId, { dueDate: await userToday(session.user.id) });
  revalidateTaskPaths(task.projectId);
}

export async function rescheduleOverdueAction() {
  const session = await requireSession();
  const today = await userToday(session.user.id);
  await prisma.task.updateMany({
    where: { userId: session.user.id, completed: false, dueDate: { lt: today } },
    data: { dueDate: today },
  });
  revalidateTaskPaths();
}
