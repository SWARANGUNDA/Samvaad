const { body, param, validationResult } = require('express-validator');

const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const mapped = errors.array().map(err => ({
            field: err.path,
            message: err.msg
        }));
        return res.status(400).json({
            success: false,
            error: mapped[0].message,
            message: mapped[0].message,
            errors: mapped
        });
    }
    next();
};

const passwordRule = (field) =>
    body(field)
        .isLength({ min: 6, max: 128 })
        .withMessage('Password must be between 6 and 128 characters')
        .matches(/\d/)
        .withMessage('Password must contain at least one number');

const signupValidation = [
    body('username')
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage('Username must be between 3 and 30 characters')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Username can only contain letters, numbers, and underscores'),
    body('email')
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),
    passwordRule('password'),
    body('fullname')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Full name must not exceed 100 characters'),
    validate
];

const loginValidation = [
    body('username').trim().notEmpty().withMessage('Username or email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validate
];

const changePasswordValidation = [
    body('oldPassword').notEmpty().withMessage('Current password is required'),
    passwordRule('newPassword'),
    validate
];

const forgotPasswordValidation = [
    body('email').trim().isEmail().withMessage('Please provide a valid email address').normalizeEmail(),
    validate
];

const resetPasswordValidation = [
    body('token').trim().notEmpty().withMessage('Reset token is required'),
    passwordRule('newPassword'),
    validate
];

const createPostValidation = [
    body('caption').optional().trim().isLength({ max: 2200 }).withMessage('Caption must not exceed 2200 characters'),
    body('songTitle').optional().trim().isLength({ max: 120 }).withMessage('Song title must not exceed 120 characters'),
    body('category').optional().isIn(['post', 'video', 'music', 'blog']).withMessage('Invalid category'),
    validate
];

const sendMessageValidation = [
    param('id').isInt({ min: 1 }).withMessage('Conversation ID must be a valid number'),
    body('text').optional({ nullable: true }).isString().isLength({ max: 5000 }).withMessage('Message must not exceed 5000 characters'),
    body('sharedPostId').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Shared post ID must be valid'),
    body('replyToId').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Reply message ID must be valid'),
    body('attachments').optional({ nullable: true }).isArray({ max: 5 }).withMessage('Attachments must be an array'),
    validate
];

const chatbotMessageValidation = [
    body('message')
        .trim()
        .notEmpty()
        .withMessage('Message is required')
        .isLength({ max: 1000 })
        .withMessage('Message must not exceed 1000 characters'),
    validate
];

const elaborateSuggestionValidation = [
    body('suggestion')
        .trim()
        .notEmpty()
        .withMessage('Suggestion is required')
        .isLength({ max: 500 })
        .withMessage('Suggestion must not exceed 500 characters'),
    validate
];

const createCommentValidation = [
    body('text')
        .trim()
        .notEmpty()
        .withMessage('Comment text is required')
        .isLength({ max: 500 })
        .withMessage('Comment must not exceed 500 characters'),
    body('stance')
        .optional({ nullable: true })
        .isIn(['note', 'agree', 'counter', 'build'])
        .withMessage('Invalid stance'),
    body('timestampSec')
        .optional({ nullable: true })
        .isInt({ min: 0, max: 36000 })
        .withMessage('Invalid timestamp'),
    param('id').isInt({ min: 1 }).withMessage('Post ID must be a valid number'),
    validate
];

const updateProfileValidation = [
    body('username')
        .optional()
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage('Username must be between 3 and 30 characters')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Username can only contain letters, numbers, and underscores'),
    body('fullname')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Full name must not exceed 100 characters'),
    body('bio')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Bio must not exceed 500 characters'),
    validate
];

module.exports = {
    validate,
    signupValidation,
    loginValidation,
    changePasswordValidation,
    forgotPasswordValidation,
    resetPasswordValidation,
    createPostValidation,
    sendMessageValidation,
    chatbotMessageValidation,
    elaborateSuggestionValidation,
    createCommentValidation,
    updateProfileValidation
};
