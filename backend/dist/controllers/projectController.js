"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteProject = exports.closeProject = exports.addProjectComment = exports.updateProject = exports.getProjectById = exports.createProject = exports.getProjects = void 0;
const client_1 = require("@prisma/client");
const helpers_1 = require("../utils/helpers");
const errorHandler_1 = require("../middleware/errorHandler");
const prisma = new client_1.PrismaClient();
const projectDetailInclude = {
    admin: {
        select: { id: true, name: true, email: true }
    },
    teamMembers: {
        include: {
            user: {
                select: { id: true, name: true, email: true, role: true }
            }
        }
    },
    tasks: {
        include: {
            assignees: {
                include: {
                    user: {
                        select: { id: true, name: true, email: true, role: true }
                    }
                }
            },
            creator: {
                select: { id: true, name: true, email: true, role: true }
            },
            history: {
                include: {
                    user: { select: { id: true, name: true } }
                },
                orderBy: { timestamp: 'desc' }
            }
        },
        orderBy: { createdAt: 'desc' }
    },
    comments: {
        include: {
            author: {
                select: { id: true, name: true, email: true }
            }
        },
        orderBy: { createdAt: 'desc' }
    }
};
const getProjectDetails = async (projectId) => prisma.project.findUnique({
    where: { id: projectId },
    include: projectDetailInclude
});
const getProjectAccessState = async (projectId, userId) => {
    const project = await prisma.project.findUnique({
        where: { id: projectId },
        include: {
            teamMembers: {
                select: { userId: true }
            },
            tasks: {
                select: { id: true, status: true }
            }
        }
    });
    if (!project) {
        throw new errorHandler_1.AppError(404, 'Project not found');
    }
    const isAdmin = project.adminId === userId;
    const isMember = project.teamMembers.some((teamMember) => teamMember.userId === userId);
    if (!isAdmin && !isMember) {
        throw new errorHandler_1.AppError(403, 'You do not have access to this project');
    }
    return {
        project,
        isAdmin,
        isMember
    };
};
const ensureProjectOpen = (status, message = 'This project is closed') => {
    if (status === client_1.ProjectStatus.CLOSED) {
        throw new errorHandler_1.AppError(400, message);
    }
};
const getProjects = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        const projects = await prisma.project.findMany({
            where: {
                OR: [
                    { adminId: req.user.id },
                    { teamMembers: { some: { userId: req.user.id } } }
                ]
            },
            include: {
                admin: {
                    select: { id: true, name: true, email: true }
                },
                teamMembers: {
                    include: {
                        user: {
                            select: { id: true, name: true, email: true }
                        }
                    }
                },
                _count: {
                    select: { tasks: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.status(200).json((0, helpers_1.sendResponse)(true, 'Projects retrieved', projects));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to get projects', undefined, error.message));
        }
    }
};
exports.getProjects = getProjects;
const createProject = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        if (req.user.role !== 'ADMIN') {
            throw new errorHandler_1.AppError(403, 'Only admins can create projects');
        }
        const { name, description } = req.body;
        if (!name?.trim()) {
            throw new errorHandler_1.AppError(400, 'Project name is required');
        }
        const project = await prisma.project.create({
            data: {
                name: name.trim(),
                description: description?.trim() || undefined,
                adminId: req.user.id
            },
            include: {
                admin: {
                    select: { id: true, name: true, email: true }
                }
            }
        });
        res.status(201).json((0, helpers_1.sendResponse)(true, 'Project created successfully', project));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to create project', undefined, error.message));
        }
    }
};
exports.createProject = createProject;
const getProjectById = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        const id = req.params.id;
        const accessState = await getProjectAccessState(id, req.user.id);
        const project = await getProjectDetails(accessState.project.id);
        if (!project) {
            throw new errorHandler_1.AppError(404, 'Project not found');
        }
        res.status(200).json((0, helpers_1.sendResponse)(true, 'Project retrieved', project));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to get project', undefined, error.message));
        }
    }
};
exports.getProjectById = getProjectById;
const updateProject = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        const id = req.params.id;
        const { name, description } = req.body;
        const project = await prisma.project.findUnique({
            where: { id }
        });
        if (!project) {
            throw new errorHandler_1.AppError(404, 'Project not found');
        }
        if (project.adminId !== req.user.id) {
            throw new errorHandler_1.AppError(403, 'Only project admin can update project');
        }
        ensureProjectOpen(project.status, 'Closed projects can no longer be edited');
        const updatedProject = await prisma.project.update({
            where: { id },
            data: {
                ...(name !== undefined && { name: name.trim() }),
                ...(description !== undefined && { description: description.trim() || null })
            },
            include: projectDetailInclude
        });
        res.status(200).json((0, helpers_1.sendResponse)(true, 'Project updated successfully', updatedProject));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to update project', undefined, error.message));
        }
    }
};
exports.updateProject = updateProject;
const addProjectComment = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        const projectId = req.params.id;
        const content = String(req.body.content || '').trim();
        if (!content) {
            throw new errorHandler_1.AppError(400, 'Comment is required');
        }
        const { project } = await getProjectAccessState(projectId, req.user.id);
        ensureProjectOpen(project.status, 'Closed projects cannot accept new comments');
        await prisma.projectComment.create({
            data: {
                projectId,
                authorId: req.user.id,
                content
            }
        });
        const updatedProject = await getProjectDetails(projectId);
        res.status(201).json((0, helpers_1.sendResponse)(true, 'Project comment added successfully', updatedProject));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to add project comment', undefined, error.message));
        }
    }
};
exports.addProjectComment = addProjectComment;
const closeProject = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        const id = req.params.id;
        const { project, isAdmin } = await getProjectAccessState(id, req.user.id);
        if (!isAdmin) {
            throw new errorHandler_1.AppError(403, 'Only project admin can close the project');
        }
        if (project.status === client_1.ProjectStatus.CLOSED) {
            throw new errorHandler_1.AppError(400, 'Project is already closed');
        }
        if (project.tasks.length === 0) {
            throw new errorHandler_1.AppError(400, 'Add at least one task before closing the project');
        }
        const hasOpenTasks = project.tasks.some((task) => task.status !== client_1.TaskStatus.DONE);
        if (hasOpenTasks) {
            throw new errorHandler_1.AppError(400, 'All tasks must be completed before closing the project');
        }
        const updatedProject = await prisma.project.update({
            where: { id },
            data: {
                status: client_1.ProjectStatus.CLOSED,
                closedAt: new Date()
            },
            include: projectDetailInclude
        });
        res.status(200).json((0, helpers_1.sendResponse)(true, 'Project closed successfully', updatedProject));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to close project', undefined, error.message));
        }
    }
};
exports.closeProject = closeProject;
const deleteProject = async (req, res) => {
    try {
        if (!req.user) {
            throw new errorHandler_1.AppError(401, 'Not authenticated');
        }
        const id = req.params.id;
        const project = await prisma.project.findUnique({
            where: { id }
        });
        if (!project) {
            throw new errorHandler_1.AppError(404, 'Project not found');
        }
        if (project.adminId !== req.user.id) {
            throw new errorHandler_1.AppError(403, 'Only project admin can delete project');
        }
        await prisma.project.delete({
            where: { id }
        });
        res.status(200).json((0, helpers_1.sendResponse)(true, 'Project deleted successfully'));
    }
    catch (error) {
        if (error instanceof errorHandler_1.AppError) {
            res.status(error.statusCode).json((0, helpers_1.sendResponse)(false, error.message, undefined, error.message));
        }
        else {
            res.status(500).json((0, helpers_1.sendResponse)(false, 'Failed to delete project', undefined, error.message));
        }
    }
};
exports.deleteProject = deleteProject;
//# sourceMappingURL=projectController.js.map