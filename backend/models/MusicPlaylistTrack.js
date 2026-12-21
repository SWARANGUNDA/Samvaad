const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const MusicPlaylistTrack = sequelize.define('MusicPlaylistTrack', {
    playlistId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'MusicPlaylists', key: 'id' }
    },
    postId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'Posts', key: 'id' }
    },
    position: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false
    }
}, {
    indexes: [
        { unique: true, fields: ['playlistId', 'postId'] },
        { fields: ['playlistId', 'position'] }
    ]
});

module.exports = MusicPlaylistTrack;
