const path = require('path');

/**
 * Validates that an external or local media/icon URL uses a safe scheme.
 */
function isSafeUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (trimmed.startsWith('/uploads/')) return true;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

/**
 * Extracts a normalized media URL from a Multer/Cloudinary file object.
 */
function extractUploadedUrl(file) {
    if (!file) return null;
    if (file.secure_url && isSafeUrl(file.secure_url)) return file.secure_url;
    if (file.url && isSafeUrl(file.url)) return file.url;
    if (file.path && isSafeUrl(file.path)) return file.path;
    if (file.filename) {
        const normalizedDest = (file.destination || '').replace(/\\/g, '/');
        const subfolder = normalizedDest.endsWith('/profiles') ? 'profiles/' : '';
        return `/uploads/${subfolder}${path.basename(file.filename)}`;
    }
    return null;
}

module.exports = { isSafeUrl, extractUploadedUrl };
