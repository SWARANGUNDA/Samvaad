const jwt = require('jsonwebtoken');
const { User } = require('../models');

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET environment variable is required');
    }
    return secret;
}

function signToken(user) {
    return jwt.sign(
        {
            id: user.id,
            username: user.username,
            tokenVersion: user.tokenVersion || 0
        },
        getJwtSecret(),
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
}

const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

        if (!token) {
            return res.status(401).json({ message: 'Authentication required' });
        }

        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findByPk(decoded.id, {
            attributes: ['id', 'username', 'profilePic', 'fullname', 'isPrivate', 'isAdmin', 'tokenVersion']
        });

        if (!user) {
            return res.status(401).json({ message: 'User account no longer exists' });
        }

        if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
            return res.status(401).json({ message: 'Session expired. Please sign in again.' });
        }

        req.user = {
            id: user.id,
            username: user.username,
            profilePic: user.profilePic,
            fullname: user.fullname,
            isPrivate: user.isPrivate,
            isAdmin: Boolean(user.isAdmin)
        };
        next();
    } catch (err) {
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expired. Please sign in again.' });
        }
        return res.status(401).json({ message: 'Invalid authentication token' });
    }
};

module.exports = { authenticateToken, getJwtSecret, signToken };
