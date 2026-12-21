require('dotenv').config();
const bcrypt = require('bcryptjs');
const {
    sequelize,
    User,
    Post,
    Comment,
    Like,
    Follow,
    SavedPost,
    PostAnalytics,
    Conversation,
    Message,
    GroupMember,
    Notification
} = require('./models');

async function seed() {
    await sequelize.authenticate();
    await sequelize.sync();

    const passwordHash = await bcrypt.hash('Samvaad123', 12);

    const userSpecs = [
        {
            username: 'demo',
            email: 'demo@samvaad.app',
            fullname: 'Swaran Demo',
            bio: 'Building Samvaad — sharing code, coffee, music, and campus life.'
        },
        {
            username: 'ananya',
            email: 'ananya@samvaad.app',
            fullname: 'Ananya Rao',
            bio: 'UI/UX enthusiast | Photography & weekend travel dumps.'
        },
        {
            username: 'rohan',
            email: 'rohan@samvaad.app',
            fullname: 'Rohan Verma',
            bio: 'Indie music listener & late-night guitar covers.'
        },
        {
            username: 'meera',
            email: 'meera@samvaad.app',
            fullname: 'Meera Nair',
            bio: 'Writing short blogs on web dev, AI tools, and student life.'
        },
        {
            username: 'kabir',
            email: 'kabir@samvaad.app',
            fullname: 'Kabir Shah',
            bio: 'Short-form filmmaker & campus tech club lead.',
            isPrivate: false
        }
    ];

    const users = {};
    for (const spec of userSpecs) {
        const [user] = await User.findOrCreate({
            where: { username: spec.username },
            defaults: { ...spec, password: passwordHash }
        });
        users[spec.username] = user;
    }

    // Follows
    const followPairs = [
        ['demo', 'ananya'], ['demo', 'rohan'], ['demo', 'meera'], ['demo', 'kabir'],
        ['ananya', 'demo'], ['rohan', 'demo'], ['meera', 'demo'], ['kabir', 'ananya']
    ];
    for (const [from, to] of followPairs) {
        await Follow.findOrCreate({
            where: { followerId: users[from].id, followingId: users[to].id }
        });
    }

    // Posts (idempotent check via existing count)
    const existingPosts = await Post.count();
    if (existingPosts === 0) {
        const postSpecs = [
            {
                userId: users.ananya.id,
                category: 'post',
                mediaType: 'image',
                mediaUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1200&q=80',
                caption: 'Late-night full-stack sprint before project review. Clean UI makes everything click!'
            },
            {
                userId: users.demo.id,
                category: 'post',
                mediaType: 'image',
                mediaUrl: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&q=80',
                caption: 'Refactored Samvaad with a brand new design system, real-time messaging, and creator analytics.'
            },
            {
                userId: users.kabir.id,
                category: 'video',
                mediaType: 'video',
                mediaUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
                caption: 'Testing our vertical Reels player — smooth playback, mute toggle, and quick sharing!'
            },
            {
                userId: users.meera.id,
                category: 'blog',
                mediaType: 'image',
                mediaUrl: null,
                caption: '3 lessons from rebuilding my B.Tech college project:\n\n1. Fix security and broken state before chasing extra features.\n2. Consistent spacing and dark-mode contrast beat flashy gradients.\n3. A smooth end-to-end demo tells a better story than 10 half-finished tabs.'
            },
            {
                userId: users.rohan.id,
                category: 'music',
                mediaType: 'audio',
                songTitle: 'Evening Acoustic Loop',
                mediaUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
                caption: 'Recorded a mellow focus track for coding sessions. Headphones recommended.'
            },
            {
                userId: users.ananya.id,
                category: 'post',
                mediaType: 'image',
                mediaUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&q=80',
                caption: 'Golden hour escape after mid-sem exams.'
            }
        ];

        const createdPosts = [];
        for (const spec of postSpecs) {
            const p = await Post.create(spec);
            createdPosts.push(p);
        }

        // Likes, comments, saves, analytics
        for (const post of createdPosts) {
            const likers = [users.demo, users.ananya, users.rohan].filter(u => u.id !== post.userId);
            for (const u of likers) {
                await Like.findOrCreate({ where: { postId: post.id, userId: u.id } });
            }
            await Comment.create({
                postId: post.id,
                userId: users.ananya.id === post.userId ? users.demo.id : users.ananya.id,
                text: 'Love how clean this looks!'
            });
            const viewsCount = 24 + post.id * 9;
            await post.update({
                likesCount: likers.length,
                commentsCount: 1,
                sharesCount: 1,
                viewsCount
            });

            // Populate 7 days of analytics for demo post charts
            for (let i = 0; i < 7; i++) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const date = d.toISOString().split('T')[0];
                await PostAnalytics.findOrCreate({
                    where: { postId: post.id, date },
                    defaults: {
                        likes: i === 0 ? likers.length : Math.floor(Math.random() * 4),
                        comments: i % 2 === 0 ? 1 : 0,
                        shares: i === 1 ? 1 : 0,
                        views: 3 + Math.floor(Math.random() * 12)
                    }
                });
            }
        }

        await SavedPost.findOrCreate({ where: { userId: users.demo.id, postId: createdPosts[0].id } });
        await SavedPost.findOrCreate({ where: { userId: users.demo.id, postId: createdPosts[3].id } });

        // Sample DM
        const dm = await Conversation.create({ type: 'direct' });
        await dm.addUsers([users.demo.id, users.ananya.id]);
        const msg1 = await Message.create({
            conversationId: dm.id,
            senderId: users.ananya.id,
            receiverId: users.demo.id,
            text: 'Hey! The new Samvaad UI looks super crisp. Ready for the project demo?'
        });
        await dm.update({ lastMessageId: msg1.id, lastMessageAt: msg1.createdAt });

        // Sample Group Chat
        const grp = await Conversation.create({
            type: 'group',
            groupName: 'B.Tech 2-1 Builders',
            createdBy: users.demo.id
        });
        await GroupMember.bulkCreate([
            { conversationId: grp.id, userId: users.demo.id, role: 'admin' },
            { conversationId: grp.id, userId: users.ananya.id, role: 'member' },
            { conversationId: grp.id, userId: users.rohan.id, role: 'member' },
            { conversationId: grp.id, userId: users.meera.id, role: 'member' }
        ]);
        await grp.addUsers([users.demo.id, users.ananya.id, users.rohan.id, users.meera.id]);
        const gMsg = await Message.create({
            conversationId: grp.id,
            senderId: users.rohan.id,
            text: 'Pushed the final slides—let us test real-time chat before the viva!'
        });
        await grp.update({ lastMessageId: gMsg.id, lastMessageAt: gMsg.createdAt });

        // Sample notification
        await Notification.findOrCreate({
            where: {
                userId: users.demo.id,
                actorId: users.ananya.id,
                type: 'like',
                referenceId: createdPosts[1].id
            },
            defaults: { payload: { postId: createdPosts[1].id, preview: createdPosts[1].mediaUrl } }
        });
    }

    // Recompute accurate user counters
    for (const user of Object.values(users)) {
        const [postsCount, followersCount, followingCount] = await Promise.all([
            Post.count({ where: { userId: user.id } }),
            Follow.count({ where: { followingId: user.id } }),
            Follow.count({ where: { followerId: user.id } })
        ]);
        await user.update({ postsCount, followersCount, followingCount });
    }

    console.log('Seed complete! Demo login -> username: demo | password: Samvaad123');
    await sequelize.close();
}

seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
