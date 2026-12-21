const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const Message = sequelize.define('Message', {
    text: DataTypes.TEXT,
    mediaUrl: DataTypes.STRING,
    mediaType: {
        type: DataTypes.ENUM('image', 'video', 'file'),
        allowNull: true,
        defaultValue: null
    },
    status: {
        type: DataTypes.ENUM('sending', 'sent', 'delivered', 'read'),
        defaultValue: 'sent'
    },
    clientMessageId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: true
    },
    attachments: {
        type: DataTypes.JSONB,
        defaultValue: []
    },
    sharedPostId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'Posts', key: 'id' }
    },
    deliveredAt: DataTypes.DATE,
    readAt: DataTypes.DATE
}, {
    indexes: [
        { fields: ['conversationId', 'createdAt'] },
        { fields: ['senderId'] },
        { fields: ['receiverId', 'readAt'] },
        { fields: ['status'] }
    ]
});

module.exports = Message;
