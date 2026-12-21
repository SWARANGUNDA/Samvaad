const { sequelize } = require('../db');
const User = require('./User');
const Post = require('./Post');
const Like = require('./Like');
const Comment = require('./Comment');
const Follow = require('./Follow');
const FollowRequest = require('./FollowRequest');
const Message = require('./Message');
const Notification = require('./Notification');
const ConversationAttempt = require('./ConversationAttempt');
const Conversation = require('./Conversation');
const GroupMember = require('./GroupMember');
const LoginActivity = require('./LoginActivity');
const PostAnalytics = require('./PostAnalytics');
const SavedPost = require('./SavedPost');
const ChatbotConversation = require('./ChatbotConversation');
const PasswordResetToken = require('./PasswordResetToken');
const PartyRoom = require('./PartyRoom');
const MusicPlaylist = require('./MusicPlaylist');
const MusicPlaylistTrack = require('./MusicPlaylistTrack');

// User & Post
User.hasMany(Post, { foreignKey: 'userId', onDelete: 'CASCADE' });
Post.belongsTo(User, { foreignKey: 'userId' });

// Likes
User.hasMany(Like, { foreignKey: 'userId', onDelete: 'CASCADE' });
Like.belongsTo(User, { foreignKey: 'userId' });
Post.hasMany(Like, { foreignKey: 'postId', onDelete: 'CASCADE' });
Like.belongsTo(Post, { foreignKey: 'postId' });

// Comments
User.hasMany(Comment, { foreignKey: 'userId', onDelete: 'CASCADE' });
Comment.belongsTo(User, { foreignKey: 'userId' });
Post.hasMany(Comment, { foreignKey: 'postId', onDelete: 'CASCADE' });
Comment.belongsTo(Post, { foreignKey: 'postId' });

// Follows & Follow Requests
User.belongsToMany(User, { as: 'Followers', through: Follow, foreignKey: 'followingId' });
User.belongsToMany(User, { as: 'Following', through: Follow, foreignKey: 'followerId' });
User.hasMany(FollowRequest, { foreignKey: 'requesterId', as: 'SentFollowRequests', onDelete: 'CASCADE' });
User.hasMany(FollowRequest, { foreignKey: 'targetId', as: 'ReceivedFollowRequests', onDelete: 'CASCADE' });
FollowRequest.belongsTo(User, { foreignKey: 'requesterId', as: 'Requester' });
FollowRequest.belongsTo(User, { foreignKey: 'targetId', as: 'Target' });

// Messages & Conversations
User.belongsToMany(Conversation, {
    through: 'UserConversations',
    foreignKey: 'userId',
    otherKey: 'conversationId'
});
Conversation.belongsToMany(User, {
    through: 'UserConversations',
    foreignKey: 'conversationId',
    otherKey: 'userId'
});

Conversation.hasMany(Message, { foreignKey: 'conversationId', onDelete: 'CASCADE' });
Message.belongsTo(Conversation, { foreignKey: 'conversationId' });

Message.belongsTo(User, { as: 'Sender', foreignKey: 'senderId', onDelete: 'CASCADE' });
Message.belongsTo(User, { as: 'Receiver', foreignKey: 'receiverId', onDelete: 'SET NULL' });
Message.belongsTo(Post, { as: 'SharedPost', foreignKey: 'sharedPostId', onDelete: 'SET NULL' });

Conversation.belongsTo(Message, { as: 'LastMessage', foreignKey: 'lastMessageId', constraints: false, onDelete: 'SET NULL' });
Conversation.belongsTo(User, { as: 'Creator', foreignKey: 'createdBy', onDelete: 'SET NULL' });

// Conversation Attempts
User.hasMany(ConversationAttempt, { foreignKey: 'initiatorId', as: 'InitiatedAttempts', onDelete: 'CASCADE' });
User.hasMany(ConversationAttempt, { foreignKey: 'targetId', as: 'ReceivedAttempts', onDelete: 'CASCADE' });
ConversationAttempt.belongsTo(User, { foreignKey: 'initiatorId', as: 'Initiator' });
ConversationAttempt.belongsTo(User, { foreignKey: 'targetId', as: 'Target' });

// Notifications
User.hasMany(Notification, { foreignKey: 'userId', as: 'Notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'Recipient' });
Notification.belongsTo(User, { foreignKey: 'actorId', as: 'Actor', onDelete: 'CASCADE' });

// Login Activity
User.hasMany(LoginActivity, { foreignKey: 'userId', onDelete: 'CASCADE' });
LoginActivity.belongsTo(User, { foreignKey: 'userId' });

// Post Analytics
Post.hasMany(PostAnalytics, { foreignKey: 'postId', onDelete: 'CASCADE' });
PostAnalytics.belongsTo(Post, { foreignKey: 'postId' });

// Saved Posts
User.hasMany(SavedPost, { foreignKey: 'userId', onDelete: 'CASCADE' });
SavedPost.belongsTo(User, { foreignKey: 'userId' });
Post.hasMany(SavedPost, { foreignKey: 'postId', onDelete: 'CASCADE' });
SavedPost.belongsTo(Post, { foreignKey: 'postId' });

// Group Members
Conversation.hasMany(GroupMember, { foreignKey: 'conversationId', onDelete: 'CASCADE' });
GroupMember.belongsTo(Conversation, { foreignKey: 'conversationId' });
User.hasMany(GroupMember, { foreignKey: 'userId', onDelete: 'CASCADE' });
GroupMember.belongsTo(User, { foreignKey: 'userId' });

// Chatbot Conversations
User.hasMany(ChatbotConversation, { foreignKey: 'userId', onDelete: 'CASCADE' });
ChatbotConversation.belongsTo(User, { foreignKey: 'userId' });

// Password Reset Tokens
User.hasMany(PasswordResetToken, { foreignKey: 'userId', onDelete: 'CASCADE' });
PasswordResetToken.belongsTo(User, { foreignKey: 'userId' });

// Watch & Listen Party Rooms
User.hasMany(PartyRoom, { foreignKey: 'hostId', as: 'HostedParties', onDelete: 'CASCADE' });
PartyRoom.belongsTo(User, { foreignKey: 'hostId', as: 'Host' });
Post.hasMany(PartyRoom, { foreignKey: 'postId', onDelete: 'SET NULL' });
PartyRoom.belongsTo(Post, { foreignKey: 'postId' });

// Music Playlists (Spotify-style Libraries)
User.hasMany(MusicPlaylist, { foreignKey: 'userId', as: 'Playlists', onDelete: 'CASCADE' });
MusicPlaylist.belongsTo(User, { foreignKey: 'userId', as: 'Owner' });
MusicPlaylist.hasMany(MusicPlaylistTrack, { foreignKey: 'playlistId', as: 'Entries', onDelete: 'CASCADE' });
MusicPlaylistTrack.belongsTo(MusicPlaylist, { foreignKey: 'playlistId' });
MusicPlaylistTrack.belongsTo(Post, { foreignKey: 'postId', as: 'Track' });
Post.hasMany(MusicPlaylistTrack, { foreignKey: 'postId', as: 'PlaylistEntries', onDelete: 'CASCADE' });

module.exports = {
    sequelize,
    User,
    Post,
    Like,
    Comment,
    Follow,
    FollowRequest,
    Message,
    Notification,
    Conversation,
    GroupMember,
    ConversationAttempt,
    LoginActivity,
    PostAnalytics,
    SavedPost,
    ChatbotConversation,
    PasswordResetToken,
    PartyRoom,
    MusicPlaylist,
    MusicPlaylistTrack
};
