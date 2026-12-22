import { useState, useEffect, useRef } from 'react';
import { FiImage, FiVideo, FiMusic, FiFileText, FiUploadCloud, FiCamera, FiX } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import CameraModal from './CameraModal';

const CATEGORIES = [
    { key: 'post', label: 'Photo', icon: FiImage, accept: 'image/*' },
    { key: 'video', label: 'Reel', icon: FiVideo, accept: 'video/*' },
    { key: 'music', label: 'Music', icon: FiMusic, accept: 'audio/*' },
    { key: 'blog', label: 'Tweet / Blog', icon: FiFileText, accept: 'image/*' }
];

export function CreatePostForm({ onSuccess, onCancel, defaultCategory = 'post' }) {
    const { user } = useAuth();
    const isAdmin = Boolean(user?.isAdmin);
    const toast = useToast();
    const inputRef = useRef(null);

    const visibleCategories = isAdmin ? CATEGORIES : CATEGORIES.filter((c) => c.key !== 'music');
    const safeDefault = defaultCategory === 'music' && !isAdmin ? 'post' : defaultCategory;
    const [category, setCategory] = useState(safeDefault);
    const [file, setFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [caption, setCaption] = useState('');
    const [songTitle, setSongTitle] = useState('');
    const [dragOver, setDragOver] = useState(false);
    const [cameraOpen, setCameraOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!file) {
            setPreviewUrl('');
            return;
        }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const currentCat = visibleCategories.find((c) => c.key === category) || visibleCategories[0];

    const pickFile = (selected) => {
        if (!selected) return;
        if (selected.type.startsWith('audio') && !isAdmin) {
            toast.error('Only admins can upload music tracks.');
            return;
        }
        setFile(selected);
        if (selected.type.startsWith('video')) setCategory('video');
        else if (selected.type.startsWith('audio') && isAdmin) setCategory('music');
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) pickFile(dropped);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (category !== 'blog' && !file) {
            toast.error(`Please attach a ${currentCat.label.toLowerCase()} file.`);
            return;
        }
        if (category === 'blog' && !caption.trim() && !file) {
            toast.error('Please write something for your blog post.');
            return;
        }

        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('category', category);
            fd.append('caption', caption.trim());
            if (category === 'music' && songTitle.trim()) {
                fd.append('songTitle', songTitle.trim());
            }
            if (file) {
                fd.append('media', file);
            }
            const created = await apiFetch('/posts', { method: 'POST', body: fd });
            toast.success('Your post is live!');
            setFile(null);
            setCaption('');
            setSongTitle('');
            onSuccess?.(created);
        } catch (err) {
            toast.error(err.message || 'Could not publish post');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Category Tabs */}
                <div className={`grid ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'} gap-2 p-1 rounded-2xl bg-subtle`}>
                    {visibleCategories.map((cat) => {
                        const Icon = cat.icon;
                        return (
                            <button
                                key={cat.key}
                                type="button"
                                onClick={() => {
                                    setCategory(cat.key);
                                    setFile(null);
                                }}
                                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                                    category === cat.key
                                        ? 'bg-surface text-accent shadow-sm'
                                        : 'text-muted hover:text-ink'
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{cat.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Author Preview */}
                <div className="flex items-center gap-3">
                    <Avatar src={user?.profilePic} name={user?.fullname || user?.username} size="sm" />
                    <div>
                        <p className="text-sm font-bold text-ink">{user?.fullname || user?.username}</p>
                        <p className="text-xs text-muted">Posting to {currentCat.label}</p>
                    </div>
                </div>

                {/* File Dropzone */}
                {category !== 'blog' && (
                    <div
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={handleDrop}
                        className={`relative rounded-2xl border-2 border-dashed transition overflow-hidden ${
                            dragOver ? 'border-accent bg-accent-soft/60' : 'border-line bg-subtle/50'
                        }`}
                    >
                        {file && previewUrl ? (
                            <div className="relative bg-black/90 flex items-center justify-center min-h-[200px] max-h-[340px]">
                                {file.type.startsWith('video') ? (
                                    <video src={previewUrl} controls className="w-full max-h-[340px] object-contain" />
                                ) : file.type.startsWith('audio') ? (
                                    <div className="w-full p-6 bg-subtle flex flex-col items-center gap-3">
                                        <FiMusic className="w-10 h-10 text-accent" />
                                        <p className="text-sm font-semibold text-ink truncate max-w-full">{file.name}</p>
                                        <audio controls src={previewUrl} className="w-full" />
                                    </div>
                                ) : (
                                    <img src={previewUrl} alt="Selected preview" className="w-full max-h-[340px] object-contain" />
                                )}
                                <button
                                    type="button"
                                    onClick={() => setFile(null)}
                                    aria-label="Remove media"
                                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            </div>
                        ) : (
                            <div className="py-10 px-6 text-center space-y-3">
                                <div className="w-12 h-12 mx-auto rounded-2xl bg-accent-soft text-accent flex items-center justify-center">
                                    <FiUploadCloud className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-ink">
                                        Drag & drop a {currentCat.label.toLowerCase()} file here
                                    </p>
                                    <p className="text-xs text-muted mt-0.5">or choose from your device</p>
                                </div>
                                <div className="flex items-center justify-center gap-2.5 pt-1">
                                    <Button variant="primary" size="sm" onClick={() => inputRef.current?.click()}>
                                        Browse files
                                    </Button>
                                    {category === 'post' && (
                                        <Button variant="outline" size="sm" onClick={() => setCameraOpen(true)}>
                                            <FiCamera className="w-4 h-4" /> Camera
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}
                        <input
                            ref={inputRef}
                            type="file"
                            accept={currentCat.accept}
                            onChange={(e) => pickFile(e.target.files?.[0])}
                            className="hidden"
                        />
                    </div>
                )}

                {category === 'music' && (
                    <div>
                        <label htmlFor="song-title" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                            Track Title
                        </label>
                        <input
                            id="song-title"
                            type="text"
                            value={songTitle}
                            onChange={(e) => setSongTitle(e.target.value)}
                            maxLength={120}
                            placeholder="e.g. Late Night Acoustic Loop"
                            className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm border border-transparent focus:border-accent focus:bg-surface outline-none transition"
                        />
                    </div>
                )}

                <div>
                    <label htmlFor="post-caption" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                        {category === 'blog' ? 'Write your post' : 'Caption'}
                    </label>
                    <textarea
                        id="post-caption"
                        rows={category === 'blog' ? 6 : 3}
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        maxLength={2200}
                        placeholder={
                            category === 'blog'
                                ? 'What is happening? Share a quick tweet or a longer blog post...'
                                : 'Add a caption, context, or #hashtags...'
                        }
                        className="w-full px-4 py-3 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm border border-transparent focus:border-accent focus:bg-surface outline-none resize-none transition"
                    />
                    <p className="mt-1 text-right text-[11px] text-muted">{caption.length}/2200</p>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-line">
                    {onCancel && (
                        <Button variant="ghost" onClick={onCancel}>
                            Cancel
                        </Button>
                    )}
                    <Button type="submit" loading={submitting} size="lg">
                        Publish Post
                    </Button>
                </div>
            </form>

            {cameraOpen && (
                <CameraModal
                    onClose={() => setCameraOpen(false)}
                    onCapture={(captured) => {
                        setCategory('post');
                        setFile(captured);
                    }}
                />
            )}
        </>
    );
}

export default function CreatePostModal({ onClose, onCreated, defaultCategory = 'post' }) {
    const { user } = useAuth();
    const isAdmin = Boolean(user?.isAdmin);
    const safeDefault = defaultCategory === 'music' && !isAdmin ? 'post' : defaultCategory;
    return (
        <Modal
            open
            onClose={onClose}
            title={safeDefault === 'music' ? 'Upload a track (Admin)' : 'Create new post'}
            subtitle={safeDefault === 'music' ? 'Add a song or audio clip to the Samvaad Music catalog' : 'Share a photo, reel, or tweet / blog'}
            maxWidth="max-w-xl"
        >
            <CreatePostForm onSuccess={onCreated} onCancel={onClose} defaultCategory={safeDefault} />
        </Modal>
    );
}
