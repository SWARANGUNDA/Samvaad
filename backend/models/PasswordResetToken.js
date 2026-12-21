const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const PasswordResetToken = sequelize.define('PasswordResetToken', {
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' }
    },
    tokenHash: {
        type: DataTypes.STRING(128),
        allowNull: false,
        unique: true
    },
    expiresAt: {
        type: DataTypes.DATE,
        allowNull: false
    },
    usedAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    indexes: [
        { fields: ['userId'] },
        { fields: ['expiresAt'] }
    ]
});

module.exports = PasswordResetToken;
