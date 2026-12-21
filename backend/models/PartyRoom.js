const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const PartyRoom = sequelize.define('PartyRoom', {
    code: {
        type: DataTypes.STRING(16),
        unique: true,
        allowNull: false
    },
    title: {
        type: DataTypes.STRING(120),
        allowNull: false
    },
    mediaUrl: {
        type: DataTypes.STRING,
        allowNull: false
    },
    mediaType: {
        type: DataTypes.ENUM('video', 'audio'),
        defaultValue: 'video',
        allowNull: false
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false
    },
    hostId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' }
    },
    postId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'Posts', key: 'id' }
    }
}, {
    indexes: [
        { fields: ['isActive', 'createdAt'] },
        { fields: ['hostId'] }
    ]
});

module.exports = PartyRoom;
