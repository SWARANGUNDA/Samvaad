const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const Notification = sequelize.define('Notification', {
    type: {
        type: DataTypes.ENUM('like', 'comment', 'follow', 'follow_request', 'message', 'mention'),
        allowNull: false
    },
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' }
    },
    actorId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' }
    },
    referenceId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    payload: {
        type: DataTypes.JSON,
        defaultValue: {}
    },
    isRead: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    }
}, {
    indexes: [
        { fields: ['userId', 'createdAt'] },
        { fields: ['userId', 'isRead'] },
        { unique: true, fields: ['userId', 'actorId', 'type', 'referenceId'] }
    ]
});

module.exports = Notification;
