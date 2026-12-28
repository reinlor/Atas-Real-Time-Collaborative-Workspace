import type { Types } from "mongoose";
import { Task } from "./task.model.js";
import { Team } from "@/modules/team/team.model.js";
import { Account } from "@/modules/account/account.model.js";
import { AppError } from "@/middleware/errorHandler.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";
import {
    transactionRunService,
    createAndEmitNotification,
    createOrUpdateEmitDashboard,
    createActivityForUsers,
    getJson,
    setJson,
    deleteKeys,
    invalidateUserCaches,
    invalidateTaskCaches,
} from "@/shared/services/index.js";
import type {
    CreateTaskInput,
    UpdateTaskInput,
    GetTasksQueryInput,
    TaskStatus,
} from "./task.schema.js";
import type {
    CreateTaskDTO,
    TaskPermissions,
    TaskDetailDTO,
    UpdateTaskResponseDTO,
    DeleteTaskResponseDTO,
} from "./task.types.js";

const taskLogger = logger.child({ module: "TaskService" });

const STATUS_MAP: Record<Exclude<GetTasksQueryInput["status"], "all">, TaskStatus> = {
    pending: "Pending",
    "in progress": "In Progress",
    complete: "Complete",
};

const truncate = (str: string | null | undefined, maxLength = 20): string => {
    if (!str) return "";
    return str.length > maxLength ? `${str.substring(0, maxLength)}...` : str;
};

interface PermissionTaskLike {
    createdBy: Types.ObjectId | string;
    team?: Types.ObjectId | string | null;
}

export async function resolveTaskPermissions(
    taskDoc: PermissionTaskLike,
    userId: string,
): Promise<TaskPermissions> {
    const isOwner = taskDoc.createdBy.toString() === userId;
    if (isOwner) {
        return { isOwner: true, canEdit: true, hasAccess: true };
    }

    if (!taskDoc.team) {
        return { isOwner: false, canEdit: false, hasAccess: false };
    }

    const team = await Team.findById(taskDoc.team);
    if (!team) {
        return { isOwner: false, canEdit: false, hasAccess: false };
    }

    const isTeamOwner = team.owner?.toString() === userId;
    const membership = team.members.find((m) => m.user?.toString() === userId);

    if (!isTeamOwner && !membership) {
        return { isOwner: false, canEdit: false, hasAccess: false };
    }

    const canEdit = isTeamOwner || membership?.role === "Editor";
    return { isOwner: false, canEdit, hasAccess: true };
}

async function notifyAndUpdateDashboards(
    recipientIds: Iterable<string>,
    payload: { type: string; text: string },
): Promise<void> {
    for (const recipientId of recipientIds) {
        try {
            await createAndEmitNotification({
                userId: recipientId,
                type: payload.type,
                text: payload.text,
            });
        } catch (err) {
            taskLogger.error(
                { err: sanitizedError(err), recipientId },
                "Failed to notify recipient",
            );
        }

        try {
            await createOrUpdateEmitDashboard({
                userId: recipientId,
                stats: { shared: 0 },
                recentActivity: { text: payload.text },
            });
        } catch (err) {
            taskLogger.error(
                { err: sanitizedError(err), recipientId },
                "Failed to update dashboard for recipient",
            );
        }
    }
}

async function getSharedUserIds(
    teamId: Types.ObjectId | string,
    creatorId: Types.ObjectId | string,
): Promise<string[]> {
    const teamDoc = await Team.findById(teamId).select("owner members");
    if (!teamDoc) return [];

    const userIds = new Set<string>();
    if (teamDoc.owner) {
        userIds.add(teamDoc.owner.toString());
    }
    for (const member of teamDoc.members) {
        if (member.user) {
            userIds.add(member.user.toString());
        }
    }
    userIds.delete(creatorId.toString());
    return [...userIds];
}

export async function createTask(
    userId: string,
    input: CreateTaskInput,
): Promise<CreateTaskDTO> {
    const { title, content, status } = input;
    const taskCacheKey = `task:${userId}`;

    const newTask = await transactionRunService(async (session) => {
        const created = await Task.create(
            [
                {
                    title,
                    content,
                    status,
                    createdBy: userId,
                },
            ],
            { session },
        );
        const createdTask = created[0];

        await createOrUpdateEmitDashboard({
            userId,
            stats: {
                inProgress: status === "In Progress" || status === "Pending" ? 1 : 0,
                completed: status === "Complete" ? 1 : 0,
            },
            recentTask: { title: createdTask.title, status: createdTask.status },
            recentActivity: { text: `You created "${createdTask.title}"` },
            session,
        });

        return createdTask;
    });

    await createActivityForUsers({
        userIds: [userId],
        actorId: userId,
        type: "task_created",
        text: `created "${newTask.title}"`,
    });

    await invalidateUserCaches(userId);
    await deleteKeys(taskCacheKey);

    return {
        _id: newTask._id,
        title: newTask.title,
        status: newTask.status,
    };
}

export async function updateTask(
    userId: string,
    taskId: string,
    updates: UpdateTaskInput,
): Promise<UpdateTaskResponseDTO> {
    const currentTask = await Task.findById(taskId);
    if (!currentTask) {
        throw new AppError("Task not found", 404);
    }

    const { isOwner, canEdit } = await resolveTaskPermissions(currentTask, userId);
    if (!canEdit) {
        throw new AppError("You do not have permission to edit this task", 403);
    }

    if (!isOwner && Object.prototype.hasOwnProperty.call(updates, "team")) {
        throw new AppError("Only the task creator can change sharing", 403);
    }

    const initialTeamId = currentTask.team ? currentTask.team.toString() : null;
    const initialStatus = currentTask.status;

    Object.assign(currentTask, updates);
    const updatedTask = await currentTask.save();

    const actor = await Account.findById(userId).select("username");
    const actorName = truncate(actor?.username || "Someone", 15);
    const taskTitle = truncate(updatedTask.title, 20);

    if (initialStatus !== updatedTask.status) {
        await createOrUpdateEmitDashboard({
            userId: updatedTask.createdBy,
            stats: {
                inProgress:
                    (updatedTask.status === "Pending" || updatedTask.status === "In Progress" ? 1 : 0) -
                    (initialStatus === "Pending" || initialStatus === "In Progress" ? 1 : 0),
                completed:
                    (updatedTask.status === "Complete" ? 1 : 0) -
                    (initialStatus === "Complete" ? 1 : 0),
            },
        });
    }

    const newTeamId = updatedTask.team ? updatedTask.team.toString() : null;
    const affectedUserIds = new Set<string>([userId, updatedTask.createdBy.toString()]);

    if (initialTeamId !== newTeamId) {
        const previousRecipients = initialTeamId
            ? await getSharedUserIds(initialTeamId, updatedTask.createdBy)
            : [];
        const nextRecipients = newTeamId
            ? await getSharedUserIds(newTeamId, updatedTask.createdBy)
            : [];

        previousRecipients.forEach((recipientId) => affectedUserIds.add(recipientId));
        nextRecipients.forEach((recipientId) => affectedUserIds.add(recipientId));

        await Promise.all(
            previousRecipients.map((recipientId) =>
                createOrUpdateEmitDashboard({ userId: recipientId, stats: { shared: -1 } }),
            ),
        );
        await Promise.all(
            nextRecipients.map((recipientId) =>
                createOrUpdateEmitDashboard({ userId: recipientId, stats: { shared: 1 } }),
            ),
        );

        await createActivityForUsers({
            userIds: [userId, ...previousRecipients, ...nextRecipients],
            actorId: userId,
            type: newTeamId ? "task_shared" : "task_unshared",
            text: newTeamId
                ? `shared "${taskTitle}" with a team`
                : `stopped sharing "${taskTitle}"`,
        });
    } else {
        const recipients = newTeamId
            ? await getSharedUserIds(newTeamId, updatedTask.createdBy)
            : [];
        recipients.forEach((recipientId) => affectedUserIds.add(recipientId));

        await createActivityForUsers({
            userIds: [updatedTask.createdBy, ...recipients],
            actorId: userId,
            type: initialStatus !== updatedTask.status ? "task_completed" : "task_updated",
            text: `updated "${taskTitle}"`,
        });
    }

    if (newTeamId) {
        const teamDoc = await Team.findById(newTeamId);
        if (teamDoc) {
            const recipients = new Set<string>();

            if (initialTeamId && updatedTask.createdBy.toString() !== userId) {
                recipients.add(updatedTask.createdBy.toString());
            }
            if (teamDoc.owner && teamDoc.owner.toString() !== userId) {
                recipients.add(teamDoc.owner.toString());
            }
            for (const member of teamDoc.members) {
                const memberId = member.user?.toString();
                if (memberId && memberId !== userId) {
                    recipients.add(memberId);
                }
            }

            if (!initialTeamId) {
                await notifyAndUpdateDashboards(recipients, {
                    type: "share",
                    text: `${actorName} shared "${taskTitle}" with you`,
                });
            } else {
                await notifyAndUpdateDashboards(recipients, {
                    type: "update",
                    text: `${actorName} updated "${taskTitle}"`,
                });
            }
        }
    }

    await Promise.all([...affectedUserIds].map((id) => invalidateUserCaches(id)));
    await invalidateTaskCaches(taskId);

    const taskObject =
        typeof updatedTask.toObject === "function"
            ? (updatedTask.toObject() as Record<string, unknown>)
            : (updatedTask as unknown as Record<string, unknown>);

    return {
        message: "Task updated successfully",
        task: taskObject,
    };
}

export async function getTasks(
    userId: string,
    query: GetTasksQueryInput,
): Promise<unknown[]> {
    const { status: statusParam, sort: sortParam, scope: scopeParam } = query;
    const status = statusParam === "all" ? undefined : STATUS_MAP[statusParam];
    const sort: Record<string, 1 | -1> =
        sortParam === "oldest"
            ? { updatedAt: 1, createdAt: 1 }
            : { updatedAt: -1, createdAt: -1 };

    const cacheKey = `tasks:${userId}:${statusParam}:${sortParam}:${scopeParam}`;
    const cachedTasks = await getJson<unknown[]>(cacheKey);
    if (cachedTasks) {
        return cachedTasks;
    }

    const myTeams = await Team.find({
        $or: [{ owner: userId }, { "members.user": userId }],
    }).select("_id");
    const myTeamIds = myTeams.map((t) => t._id);

    const visibility =
        scopeParam === "local"
            ? { createdBy: userId, team: null }
            : scopeParam === "shared"
                ? { team: { $in: myTeamIds } }
                : { $or: [{ createdBy: userId }, { team: { $in: myTeamIds } }] };

    const filter = status ? { ...visibility, status } : visibility;
    const myTasks = await Task.find(filter).sort(sort);

    await setJson(cacheKey, myTasks, 60);

    return myTasks;
}

export async function getTaskById(
    userId: string,
    taskId: string,
): Promise<TaskDetailDTO> {
    const cacheKey = `task:${taskId}:${userId}`;
    const cachedTask = await getJson<TaskDetailDTO>(cacheKey);
    if (cachedTask) {
        return cachedTask;
    }

    const myTask = await Task.findById(taskId);
    if (!myTask) {
        throw new AppError("Task not found", 404);
    }

    const { isOwner, canEdit, hasAccess } = await resolveTaskPermissions(myTask, userId);
    if (!hasAccess) {
        throw new AppError("You do not have access to this task", 403);
    }

    const baseTask =
        typeof myTask.toObject === "function"
            ? (myTask.toObject() as Record<string, unknown>)
            : (myTask as unknown as Record<string, unknown>);

    const responseBody: TaskDetailDTO = {
        ...baseTask,
        isOwner,
        canEdit,
    };

    await setJson(cacheKey, responseBody, 60);

    return responseBody;
}

export async function deleteTask(
    userId: string,
    taskId: string,
): Promise<DeleteTaskResponseDTO> {
    const deletedItem = await Task.findOneAndDelete({ _id: taskId, createdBy: userId });
    if (!deletedItem) {
        throw new AppError("Task not found", 404);
    }

    const statusStats = {
        inProgress:
            deletedItem.status === "Pending" || deletedItem.status === "In Progress" ? -1 : 0,
        completed: deletedItem.status === "Complete" ? -1 : 0,
    };

    await createOrUpdateEmitDashboard({
        userId: deletedItem.createdBy,
        stats: statusStats,
    });

    const deletedRecipients = deletedItem.team
        ? await getSharedUserIds(deletedItem.team, deletedItem.createdBy)
        : [];

    for (const recipientId of deletedRecipients) {
        await createOrUpdateEmitDashboard({
            userId: recipientId,
            stats: { shared: -1 },
        });
    }

    await createActivityForUsers({
        userIds: [deletedItem.createdBy, ...deletedRecipients],
        actorId: userId,
        type: "task_deleted",
        text: `deleted "${deletedItem.title}"`,
    });

    const affectedUserIds = new Set<string>([userId, ...deletedRecipients]);
    await Promise.all([...affectedUserIds].map((id) => invalidateUserCaches(id)));
    await invalidateTaskCaches(taskId);

    return {
        message: "Task Deleted Successfully",
    };
}
