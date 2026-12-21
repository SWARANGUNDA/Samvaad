const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const Comment = sequelize.define('Comment', {
    text: { type: DataTypes.TEXT, allowNull: false },
    stance: {
        type: DataTypes.ENUM('note', 'agree', 'counter', 'build'),
        defaultValue: 'note',
        allowNull: false
    },
    timestampSec: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null
    }
}, {
    indexes: [
        { fields: ['postId', 'createdAt'] },
        { fields: ['userId', 'createdAt'] }
    ]
});

module.exports = Comment;
