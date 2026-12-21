import { useNavigate } from 'react-router-dom';
import { CreatePostForm } from '../components/CreatePostModal';

export default function Create() {
    const navigate = useNavigate();

    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-12">
            <div className="mb-6">
                <h1 className="font-display text-2xl font-bold tracking-tight">Create Post</h1>
                <p className="text-sm text-muted mt-1">
                    Publish a photo, vertical reel, music track, or short blog to your feed.
                </p>
            </div>

            <div className="rounded-3xl bg-surface border border-line p-5 sm:p-7 card-shadow">
                <CreatePostForm
                    onSuccess={() => {
                        window.dispatchEvent(new CustomEvent('samvaad:post-created'));
                        navigate('/');
                    }}
                    onCancel={() => navigate(-1)}
                />
            </div>
        </div>
    );
}
