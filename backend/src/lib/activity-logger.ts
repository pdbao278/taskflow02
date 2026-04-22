import { PrismaClient, ActivityType } from '@prisma/client';

// Singleton or passed prisma instance to support transactions
export async function logActivity(
  db: PrismaClient | Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
  params: {
    workspaceId: string;
    taskId: string;
    userId: string;
    type: ActivityType;
    fieldChanged?: string;
    oldValue?: string | null;
    newValue?: string | null;
  }
) {
  await (db as PrismaClient).activityLog.create({
    data: {
      workspace_id: params.workspaceId,
      task_id: params.taskId,
      user_id: params.userId,
      action_type: params.type,
      field_changed: params.fieldChanged ?? null,
      old_value: params.oldValue ?? null,
      new_value: params.newValue ?? null,
    }
  });
}
