const cloudinary = require('cloudinary').v2;
const CloudinaryStorage = require('multer-storage-cloudinary');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const logger = require('../utils/logger');

const hasCloudinary = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_MEDIA_TYPES = new Set([
    ...ALLOWED_IMAGE_TYPES,
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'audio/mpeg',
    'audio/wav',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/ogg',
    'audio/webm'
]);

const ALLOWED_EXT_BY_MIME = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/quicktime': '.mov',
    'video/x-msvideo': '.avi',
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'audio/mp4': '.m4a',
    'audio/x-m4a': '.m4a',
    'audio/aac': '.aac',
    'audio/ogg': '.ogg',
    'audio/webm': '.webm'
};

const uploadsRoot = path.join(__dirname, '..', 'uploads');
const profilesRoot = path.join(uploadsRoot, 'profiles');
fs.mkdirSync(profilesRoot, { recursive: true });

if (hasCloudinary) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
    logger.info('Cloudinary storage initialized');
} else {
    logger.warn('Cloudinary env vars missing; falling back to local /uploads disk storage');
}

function makeLocalStorage(folder) {
    const dest = folder === 'profiles' ? profilesRoot : uploadsRoot;
    return multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, dest),
        filename: (_req, file, cb) => {
            const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
            const ext = ALLOWED_EXT_BY_MIME[baseMime] || path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '';
            cb(null, `${crypto.randomUUID()}${ext}`);
        }
    });
}

function makeStorage(folder = 'samvaad') {
    if (hasCloudinary) {
        return CloudinaryStorage({
            cloudinary: { v2: cloudinary },
            params: {
                folder,
                allowed_formats: ['jpg', 'png', 'jpeg', 'webp', 'gif', 'mp4', 'webm', 'mov', 'avi', 'mp3', 'wav', 'm4a', 'aac', 'ogg'],
                resource_type: 'auto'
            }
        });
    }
    return makeLocalStorage(folder === 'samvaad/profiles' ? 'profiles' : 'uploads');
}

function makeFileFilter(allowedTypes, errorLabel) {
    return (_req, file, cb) => {
        const baseMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
        if (allowedTypes.has(baseMime)) {
            return cb(null, true);
        }
        const err = new Error(`Unsupported file type. Allowed: ${errorLabel}`);
        err.statusCode = 400;
        return cb(err, false);
    };
}

const storage = makeStorage('samvaad');

const uploadPostMedia = multer({
    storage: makeStorage('samvaad/posts'),
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: makeFileFilter(ALLOWED_MEDIA_TYPES, 'images, videos, and audio')
});

const uploadAvatar = multer({
    storage: makeStorage('samvaad/profiles'),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: makeFileFilter(ALLOWED_IMAGE_TYPES, 'JPG, PNG, WEBP, GIF images')
});

const uploadChatMedia = multer({
    storage: makeStorage('samvaad/chat'),
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: makeFileFilter(ALLOWED_MEDIA_TYPES, 'images, videos, and audio')
});

module.exports = {
    cloudinary,
    storage,
    uploadPostMedia,
    uploadAvatar,
    uploadChatMedia,
    hasCloudinary
};
