import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlay, FiMusic, FiFileText } from 'react-icons/fi';
import { getMediaUrl } from '../config/api';
import Avatar from './ui/Avatar';

export default function SharedPostPreview({ post }) {
    const navigate = useNavigate();
    const [imgFailed, setImgFailed] = useState(false);

    if (!post) return null;

    const url = getMediaUrl(post.mediaUrl);
    const isVideo = post.mediaType === 'video' || post.category === 'video';
    const isAudio = post.mediaType === 'audio' || post.category === 'music';
    const isBlog = post.category === 'blog' && !url;

    return (
        <button
            type="button"
            onClick={() => navigate(`/post/${post.id}`)}
            className="w-full max-w-[260px] rounded-2xl overflow-hidden bg-surface border border-line text-left hover:border-accent/50 transition block"
        >
            <div className="flex items-center gap-2 px-3 py-2 border-b border-line/60">
                <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                <span className="text-xs font-bold text-ink truncate">@{post.User?.username || 'creator'}</span>
            </div>

            {isBlog ? (
                <div className="p-3 bg-gradient-to-br from-accent-soft to-subtle flex items-start gap-2">
                    <FiFileText className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <p className="text-xs text-ink line-clamp-3 leading-snug">{post.caption}</p>
                </div>
            ) : isAudio ? (
                <div className="p-3 bg-accent-soft/60 flex items-center gap-2.5">
                    <FiMusic className="w-5 h-5 text-accent shrink-0" />
                    <span className="text-xs font-semibold text-ink truncate">{post.songTitle || 'Audio clip'}</span>
                </div>
            ) : url && !imgFailed ? (
                <div className="relative h-36 bg-black/90 flex items-center justify-center overflow-hidden">
                    {isVideo ? (
                        <>
                            <video src={url} muted preload="metadata" className="w-full h-full object-cover" />
                            <span className="absolute inset-0 m-auto w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center">
                                <FiPlay className="w-4 h-4 fill-white ml-0.5" />
                            </span>
                        </>
                    ) : (
                        <img
                            src={url}
                            alt={post.caption || 'Shared post'}
                            onError={() => setImgFailed(true)}
                            className="w-full h-full object-cover"
                        />
                    )}
                </div>
            ) : (
                <div className="p-4 bg-subtle text-center text-xs text-muted">
                    Tap to view post
                </div>
            )}

            {!isBlog && post.caption && (
                <p className="px-3 py-2 text-xs text-muted line-clamp-2">{post.caption}</p>
            )}
        </button>
    );
}
