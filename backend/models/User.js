const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const User = sequelize.define('User', {
    username: {
        type: DataTypes.STRING(30),
        unique: true,
        allowNull: false,
        validate: {
            len: [3, 30],
            is: /^[a-zA-Z0-9_]+$/
        }
    },
    email: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
        validate: {
            isEmail: true
        }
    },
    password: { type: DataTypes.STRING, allowNull: false },
    profilePic: { type: DataTypes.STRING, allowNull: true },
    bio: { type: DataTypes.TEXT, defaultValue: null },
    fullname: { type: DataTypes.STRING(100), allowNull: true },
    postsCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    followersCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    followingCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    isPrivate: { type: DataTypes.BOOLEAN, defaultValue: false },
    isAdmin: { type: DataTypes.BOOLEAN, defaultValue: false, allowNull: false },
    tokenVersion: { type: DataTypes.INTEGER, defaultValue: 0, allowNull: false }
});

module.exports = User;
