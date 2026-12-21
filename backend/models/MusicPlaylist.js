const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const MusicPlaylist = sequelize.define('MusicPlaylist', {
    title: {
        type: DataTypes.STRING(120),
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    coverTheme: {
        type: DataTypes.STRING(48),
        defaultValue: 'emerald',
        allowNull: false
    },
    category: {
        type: DataTypes.ENUM('playlist', 'podcast', 'audiobook'),
        defaultValue: 'playlist',
        allowNull: false
    },
    isPublic: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        allowNull: false
    },
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' }
    }
}, {
    indexes: [
        { fields: ['userId'] },
        { fields: ['isPublic', 'category'] },
        { fields: ['createdAt'] }
    ]
});

module.exports = MusicPlaylist;
