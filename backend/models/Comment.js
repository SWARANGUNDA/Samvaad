const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const Comment = sequelize.define('Comment', {
    text: { type: DataTypes.TEXT, allowNull: false }
}, {
    indexes: [
        { fields: ['postId', 'createdAt'] },
        { fields: ['userId', 'createdAt'] }
    ]
});

module.exports = Comment;
