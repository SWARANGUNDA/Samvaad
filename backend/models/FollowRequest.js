const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const FollowRequest = sequelize.define('FollowRequest', {
    requesterId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' }
    },
    targetId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' }
    },
    status: {
        type: DataTypes.ENUM('pending', 'accepted', 'declined'),
        defaultValue: 'pending',
        allowNull: false
    }
}, {
    indexes: [
        { unique: true, fields: ['requesterId', 'targetId'] },
        { fields: ['targetId', 'status'] }
    ]
});

module.exports = FollowRequest;
