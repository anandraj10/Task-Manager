"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDashboardOverview = void 0;
const client_1 = require("@prisma/client");
const helpers_1 = require("../utils/helpers");
const errorHandler_1 = require("../middleware/errorHandler");
const prisma = new client_1.PrismaClient();
const getDashboardOverview = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        const accessibleProjects = await prisma.project.findMany({
            where: {
                OR: [
                    { adminId: req.user.id },
                    { teamMembers: { some: { userId: req.user.id } } }
                ]
            },
            select: {
                id: true,
                name: true,
                status: true,
                closedAt: true
            }
        });
        const managedProjects = req.user.role === 'ADMIN'
            ? await prisma.project.findMany({
                where: { adminId: req.user.id },
                include: {
                    teamMembers: {
                        select: { id: true }
                    },
                    tasks: {
                        select: { id: true, status: true }
                    }
                },
                orderBy: { updatedAt: 'desc' }
            })
            : [];
        const accessibleProjectIds = accessibleProjects.map((project) => project.id);
        const managedProjectIds = managedProjects.map((project) => project.id);
        const activityProjectIds = managedProjectIds.length > 0 ? managedProjectIds : accessibleProjectIds;
        const allTasks = accessibleProjectIds.length > 0
            ? await prisma.task.findMany({
                where: { projectId: { in: accessibleProjectIds } }
            })
            : [];
        const assignedTasks = accessibleProjectIds.length > 0
            ? await prisma.task.findMany({
                where: {
                    assignees: {
                        some: { userId: req.user.id }
                    },
                    projectId: { in: accessibleProjectIds }
                },
                include: {
                    project: { select: { name: true } }
                },
                orderBy: { updatedAt: 'desc' }
            })
            : [];
        const recentTasks = activityProjectIds.length > 0
            ? await prisma.task.findMany({
                where: { projectId: { in: activityProjectIds } },
                include: {
                    project: { select: { name: true } },
                    assignees: {
                        include: {
                            user: { select: { name: true } }
                        }
                    },
                    creator: { select: { name: true } }
                },
                orderBy: { updatedAt: 'desc' },
                take: 10
            })
            : [];
        const taskHistory = activityProjectIds.length > 0
            ? await prisma.taskHistory.findMany({
                where: {
                    task: {
                        projectId: { in: activityProjectIds }
                    }
                },
                include: {
                    task: {
                        select: {
                            id: true,
                            title: true,
                            projectId: true,
                            project: {
                                select: { name: true }
                            }
                        }
                    },
                    user: {
                        select: { id: true, name: true }
                    }
                },
                orderBy: { timestamp: 'desc' },
                take: 20
            })
            : [];
        const projectComments = activityProjectIds.length > 0
            ? await prisma.projectComment.findMany({
                where: { projectId: { in: activityProjectIds } },
                include: {
                    project: {
                        select: { id: true, name: true }
                    },
                    author: {
                        select: { id: true, name: true }
                    }
                },
                orderBy: { createdAt: 'desc' },
                take: 20
            })
            : [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const overview = {
            stats: {
                totalProjects: accessibleProjects.length,
                openProjects: accessibleProjects.filter((project) => project.status === client_1.ProjectStatus.OPEN).length,
                closedProjects: accessibleProjects.filter((project) => project.status === client_1.ProjectStatus.CLOSED).length,
                totalTasks: allTasks.length,
                completedTasks: allTasks.filter((task) => task.status === 'DONE').length,
                inProgressTasks: allTasks.filter((task) => task.status === 'IN_PROGRESS').length,
                todoTasks: allTasks.filter((task) => task.status === 'TODO').length,
                overdueTasks: allTasks.filter((task) => task.dueDate && new Date(task.dueDate) < today && task.status !== 'DONE').length,
                assignedToYou: assignedTasks.length
            },
            assignedTasks: assignedTasks.map((task) => ({
                id: task.id,
                title: task.title,
                status: task.status,
                priority: task.priority,
                projectName: task.project.name,
                dueDate: task.dueDate
            })),
            recentTasks: recentTasks.map((task) => ({
                id: task.id,
                title: task.title,
                status: task.status,
                priority: task.priority,
                projectName: task.project.name,
                assignees: task.assignees.map((assignee) => assignee.user.name),
                creator: task.creator.name,
                createdAt: task.createdAt
            })),
            managedProjects: managedProjects.map((project) => ({
                id: project.id,
                name: project.name,
                status: project.status,
                closedAt: project.closedAt,
                totalTasks: project.tasks.length,
                completedTasks: project.tasks.filter((task) => task.status === 'DONE').length,
                openTasks: project.tasks.filter((task) => task.status !== 'DONE').length,
                memberCount: project.teamMembers.length
            })),
            recentActivity: [
                ...taskHistory.map((entry) => ({
                    id: entry.id,
                    type: entry.changeType === 'COMMENT' ? 'TASK_COMMENT' : 'TASK_STATUS',
                    projectId: entry.task.projectId,
                    projectName: entry.task.project.name,
                    taskId: entry.task.id,
                    taskTitle: entry.task.title,
                    author: entry.user.name,
                    message: entry.changeType === 'COMMENT'
                        ? entry.newValue || ''
                        : entry.oldValue
                            ? `${entry.oldValue} -> ${entry.newValue}`
                            : entry.newValue || '',
                    createdAt: entry.timestamp
                })),
                ...projectComments.map((comment) => ({
                    id: comment.id,
                    type: 'PROJECT_COMMENT',
                    projectId: comment.projectId,
                    projectName: comment.project.name,
                    taskId: null,
                    taskTitle: null,
                    author: comment.author.name,
                    message: comment.content,
                    createdAt: comment.createdAt
                }))
            ]
                .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
                .slice(0, 12)
        };
        res.status(200).json((0, helpers_1.sendResponse)(true, 'Dashboard overview retrieved', overview));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to get dashboard overview', undefined, error.message));
        }
    }
};
exports.getDashboardOverview = getDashboardOverview;
//# sourceMappingURL=dashboardController.js.map