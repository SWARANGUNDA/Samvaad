const express = require('express');
const router = express.Router();

const { Conversation, GroupMember } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const chatService = require('../services/chatService');

function emitGroupEvent(req, userIds, event, payload) {
    const io = req.app.get('io');
    if (!io) return;
    [...new Set(userIds)].forEach(uid => {
        io.to(`user_${uid}`).emit(event, payload);
    });
}

// Create new group
router.post('/', authenticateToken, asyncHandler(async (req, res) => {
    const { memberIds, groupName, groupIcon } = req.body;
    const creatorId = req.user.id;

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
        return res.status(400).json({ error: 'Please select at least one member' });
    }
    if (!groupName || !groupName.trim()) {
        return res.status(400).json({ error: 'Group name is required' });
    }

    const conversation = await chatService.createGroupConversation({
        creatorId,
        memberIds,
        groupName: groupName.trim().slice(0, 100),
        groupIcon
    });

    const members = await chatService.getConversationMemberIds(conversation.id);
    emitGroupEvent(req, members, 'group:updated', { conversationId: conversation.id, action: 'created' });

    res.status(201).json({
        success: true,
        conversation: {
            id: conversation.id,
            type: conversation.type,
            groupName: conversation.groupName,
            groupIcon: conversation.groupIcon,
            createdBy: conversation.createdBy
        }
    });
}));

// Get group details
router.get('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const conversation = await Conversation.findByPk(conversationId);
    if (!conversation || conversation.type !== 'group') {
        return res.status(404).json({ error: 'Group not found' });
    }

    const membership = await GroupMember.findOne({
        where: { conversationId, userId: req.user.id, leftAt: null }
    });
    if (!membership) {
        return res.status(403).json({ error: 'Not a member of this group' });
    }

    const members = await chatService.getGroupMembers({ conversationId });
    res.json({
        id: conversation.id,
        groupName: conversation.groupName,
        groupIcon: conversation.groupIcon,
        createdBy: conversation.createdBy,
        memberCount: members.length,
        members: members.map(m => ({
            userId: m.userId,
            role: m.role,
            joinedAt: m.joinedAt,
            user: m.User
        }))
    });
}));

// Update group info
router.put('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const { groupName, groupIcon } = req.body;

    const conversation = await chatService.updateGroupInfo({
        conversationId,
        groupName,
        groupIcon,
        updatedBy: req.user.id
    });

    const memberIds = await chatService.getConversationMemberIds(conversationId);
    emitGroupEvent(req, memberIds, 'group:updated', {
        conversationId,
        action: 'updated',
        groupName: conversation.groupName,
        groupIcon: conversation.groupIcon
    });

    res.json({
        success: true,
        conversation: {
            id: conversation.id,
            groupName: conversation.groupName,
            groupIcon: conversation.groupIcon
        }
    });
}));

// Add members
router.post('/:id/members', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const { memberIds } = req.body;

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
        return res.status(400).json({ error: 'Member IDs are required' });
    }

    await chatService.addGroupMembers({
        conversationId,
        memberIds,
        addedBy: req.user.id
    });

    const allMemberIds = await chatService.getConversationMemberIds(conversationId);
    emitGroupEvent(req, allMemberIds, 'group:updated', { conversationId, action: 'members_added' });

    res.json({ success: true });
}));

// Remove member
router.delete('/:id/members/:userId', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const targetUserId = Number(req.params.userId);

    const existingMemberIds = await chatService.getConversationMemberIds(conversationId);
    await chatService.removeGroupMember({
        conversationId,
        userId: targetUserId,
        removedBy: req.user.id
    });

    emitGroupEvent(req, existingMemberIds, 'group:updated', {
        conversationId,
        action: 'member_removed',
        userId: targetUserId
    });

    res.json({ success: true });
}));

// Leave group
router.post('/:id/leave', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const existingMemberIds = await chatService.getConversationMemberIds(conversationId);

    await chatService.leaveGroup({ conversationId, userId: req.user.id });

    emitGroupEvent(req, existingMemberIds, 'group:updated', {
        conversationId,
        action: 'member_left',
        userId: req.user.id
    });

    res.json({ success: true });
}));

// Get group members
router.get('/:id/members', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const membership = await GroupMember.findOne({
        where: { conversationId, userId: req.user.id, leftAt: null }
    });
    if (!membership) {
        return res.status(403).json({ error: 'Not a member of this group' });
    }

    const members = await chatService.getGroupMembers({ conversationId });
    res.json({
        members: members.map(m => ({
            userId: m.userId,
            role: m.role,
            joinedAt: m.joinedAt,
            user: m.User
        }))
    });
}));

// Delete group
router.delete('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const memberIds = await chatService.getConversationMemberIds(conversationId);

    await chatService.deleteGroup({ conversationId, deletedBy: req.user.id });

    emitGroupEvent(req, memberIds, 'group:updated', { conversationId, action: 'deleted' });

    res.json({ message: 'Group deleted successfully' });
}));

module.exports = router;
