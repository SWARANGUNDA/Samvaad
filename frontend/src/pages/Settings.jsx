import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiUser,
    FiLock,
    FiShield,
    FiClock,
    FiCamera,
    FiBarChart2,
    FiActivity,
    FiLogOut,
    FiMonitor,
    FiSmartphone
} from 'react-icons/fi';
import { apiFetch, formatRelativeTime } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import { Spinner } from '../components/ui/Feedback';

const TABS = [
    { key: 'profile', label: 'Edit Profile', icon: FiUser },
    { key: 'password', label: 'Password', icon: FiLock },
    { key: 'privacy', label: 'Privacy', icon: FiShield },
    { key: 'activity', label: 'Login Activity', icon: FiClock }
];

export default function Settings() {
    const { user, updateUser, setToken, logout } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const fileRef = useRef(null);

    const [tab, setTab] = useState('profile');

    // Profile form
    const [profileForm, setProfileForm] = useState({
        fullname: user?.fullname || '',
        username: user?.username || '',
        bio: user?.bio || ''
    });
    const [avatarFile, setAvatarFile] = useState(null);
    const [avatarPreview, setAvatarPreview] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);

    // Password form
    const [pwForm, setPwForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
    const [savingPw, setSavingPw] = useState(false);

    // Privacy
    const [isPrivate, setIsPrivate] = useState(Boolean(user?.isPrivate));
    const [savingPrivacy, setSavingPrivacy] = useState(false);

    // Login activity
    const [activity, setActivity] = useState([]);
    const [loadingActivity, setLoadingActivity] = useState(false);

    useEffect(() => {
        setProfileForm({
            fullname: user?.fullname || '',
            username: user?.username || '',
            bio: user?.bio || ''
        });
        setIsPrivate(Boolean(user?.isPrivate));
    }, [user]);

    useEffect(() => {
        if (!avatarFile) {
            setAvatarPreview('');
            return;
        }
        const url = URL.createObjectURL(avatarFile);
        setAvatarPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [avatarFile]);

    useEffect(() => {
        if (tab !== 'activity') return;
        setLoadingActivity(true);
        apiFetch('/auth/login-activity')
            .then((data) => setActivity(Array.isArray(data) ? data : []))
            .catch((err) => toast.error(err.message || 'Could not load login activity'))
            .finally(() => setLoadingActivity(false));
    }, [tab, toast]);

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSavingProfile(true);
        try {
            const fd = new FormData();
            fd.append('fullname', profileForm.fullname.trim());
            fd.append('username', profileForm.username.trim());
            fd.append('bio', profileForm.bio.trim());
            if (avatarFile) fd.append('profilePic', avatarFile);

            const res = await apiFetch('/auth/me', { method: 'PUT', body: fd });
            updateUser(res.user);
            setAvatarFile(null);
            toast.success('Profile updated!');
        } catch (err) {
            toast.error(err.message || 'Could not update profile');
        } finally {
            setSavingProfile(false);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (pwForm.newPassword !== pwForm.confirmPassword) {
            toast.error('New passwords do not match.');
            return;
        }
        setSavingPw(true);
        try {
            const res = await apiFetch('/auth/change-password', {
                method: 'POST',
                body: { oldPassword: pwForm.oldPassword, newPassword: pwForm.newPassword }
            });
            if (res.token) setToken(res.token);
            setPwForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
            toast.success('Password changed. Other devices have been signed out.');
        } catch (err) {
            toast.error(err.message || 'Could not change password');
        } finally {
            setSavingPw(false);
        }
    };

    const handleTogglePrivacy = async () => {
        const next = !isPrivate;
        setSavingPrivacy(true);
        try {
            const res = await apiFetch('/users/privacy', {
                method: 'PUT',
                body: { isPrivate: next }
            });
            setIsPrivate(res.isPrivate);
            updateUser({ isPrivate: res.isPrivate });
            toast.success(res.isPrivate ? 'Your account is now private' : 'Your account is now public');
        } catch (err) {
            toast.error(err.message || 'Could not update privacy');
        } finally {
            setSavingPrivacy(false);
        }
    };

    const handleLogoutAll = async () => {
        const ok = await toast.confirm({
            title: 'Sign out of all devices?',
            message: 'All active sessions including this browser will be signed out.',
            confirmLabel: 'Sign out everywhere',
            danger: true
        });
        if (!ok) return;
        logout({ callApi: true, allDevices: true });
        navigate('/get-started');
    };

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
            <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
                <p className="text-sm text-muted">Manage your profile, security, and privacy preferences</p>
            </div>

            <div className="grid md:grid-cols-12 gap-6 items-start">
                {/* Side Menu */}
                <aside className="md:col-span-4 rounded-3xl bg-surface border border-line p-3 space-y-1 card-shadow">
                    <div className="flex md:flex-col gap-1 overflow-x-auto no-scrollbar">
                        {TABS.map((item) => {
                            const Icon = item.icon;
                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => setTab(item.key)}
                                    className={`shrink-0 flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition ${
                                        tab === item.key ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink hover:bg-subtle'
                                    }`}
                                >
                                    <Icon className="w-4 h-4" /> {item.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="hidden md:block pt-2 mt-2 border-t border-line space-y-1">
                        <Link to="/analytics" className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium text-muted hover:text-ink hover:bg-subtle transition">
                            <FiBarChart2 className="w-4 h-4" /> Creator Analytics
                        </Link>
                        <Link to="/history" className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium text-muted hover:text-ink hover:bg-subtle transition">
                            <FiActivity className="w-4 h-4" /> Activity History
                        </Link>
                        <button
                            type="button"
                            onClick={handleLogoutAll}
                            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium text-danger hover:bg-rose-soft/60 transition"
                        >
                            <FiLogOut className="w-4 h-4" /> Sign out all devices
                        </button>
                    </div>
                </aside>

                {/* Active Panel */}
                <section className="md:col-span-8 rounded-3xl bg-surface border border-line p-6 card-shadow">
                    {tab === 'profile' && (
                        <form onSubmit={handleSaveProfile} className="space-y-5">
                            <div className="flex items-center gap-4">
                                <div className="relative">
                                    <Avatar
                                        src={avatarPreview || user?.profilePic}
                                        name={profileForm.fullname || user?.username}
                                        size="xl"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => fileRef.current?.click()}
                                        aria-label="Change avatar"
                                        className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-accent-fill text-white flex items-center justify-center ring-2 ring-surface hover:bg-accent-fill-hover transition"
                                    >
                                        <FiCamera className="w-4 h-4" />
                                    </button>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            setAvatarFile(e.target.files?.[0] || null);
                                            e.target.value = '';
                                        }}
                                    />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-ink">Profile photo</p>
                                    <p className="text-xs text-muted mt-0.5">JPG, PNG, WEBP or GIF up to 5 MB.</p>
                                </div>
                            </div>

                            <div className="grid sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="s-fullname" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                        Full name
                                    </label>
                                    <input
                                        id="s-fullname"
                                        type="text"
                                        maxLength={100}
                                        value={profileForm.fullname}
                                        onChange={(e) => setProfileForm((p) => ({ ...p, fullname: e.target.value }))}
                                        className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="s-username" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                        Username
                                    </label>
                                    <input
                                        id="s-username"
                                        type="text"
                                        maxLength={30}
                                        value={profileForm.username}
                                        onChange={(e) => setProfileForm((p) => ({ ...p, username: e.target.value }))}
                                        className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="s-bio" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                    Bio
                                </label>
                                <textarea
                                    id="s-bio"
                                    rows={4}
                                    maxLength={500}
                                    value={profileForm.bio}
                                    onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                                    placeholder="Tell people a bit about yourself..."
                                    className="w-full px-4 py-3 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent resize-none"
                                />
                            </div>

                            <div className="flex justify-end">
                                <Button type="submit" loading={savingProfile}>Save changes</Button>
                            </div>
                        </form>
                    )}

                    {tab === 'password' && (
                        <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                            <h2 className="text-base font-bold text-ink">Change Password</h2>
                            <p className="text-xs text-muted">
                                Changing your password revokes all other signed-in sessions immediately.
                            </p>
                            <div>
                                <label htmlFor="pw-old" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                    Current password
                                </label>
                                <input
                                    id="pw-old"
                                    type="password"
                                    required
                                    value={pwForm.oldPassword}
                                    onChange={(e) => setPwForm((p) => ({ ...p, oldPassword: e.target.value }))}
                                    className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <div>
                                <label htmlFor="pw-new" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                    New password
                                </label>
                                <input
                                    id="pw-new"
                                    type="password"
                                    required
                                    value={pwForm.newPassword}
                                    onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                                    placeholder="Min 6 chars & 1 number"
                                    className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <div>
                                <label htmlFor="pw-confirm" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                    Confirm new password
                                </label>
                                <input
                                    id="pw-confirm"
                                    type="password"
                                    required
                                    value={pwForm.confirmPassword}
                                    onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                                    className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <Button type="submit" loading={savingPw}>Update Password</Button>
                        </form>
                    )}

                    {tab === 'privacy' && (
                        <div className="space-y-5">
                            <h2 className="text-base font-bold text-ink">Account Privacy</h2>
                            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-subtle/70 border border-line">
                                <div>
                                    <p className="text-sm font-bold text-ink">Private Account</p>
                                    <p className="text-xs text-muted mt-0.5 max-w-md leading-relaxed">
                                        When enabled, only approved followers can view your posts, comments, likes, and connections. New followers must send a request.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={isPrivate}
                                    disabled={savingPrivacy}
                                    onClick={handleTogglePrivacy}
                                    className={`relative w-12 h-7 rounded-full transition shrink-0 ${
                                        isPrivate ? 'bg-accent-fill' : 'bg-line'
                                    }`}
                                >
                                    <span
                                        className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                            isPrivate ? 'translate-x-5' : ''
                                        }`}
                                    />
                                </button>
                            </div>
                        </div>
                    )}

                    {tab === 'activity' && (
                        <div className="space-y-4">
                            <h2 className="text-base font-bold text-ink">Recent Login Activity</h2>
                            {loadingActivity ? (
                                <Spinner size="sm" />
                            ) : activity.length === 0 ? (
                                <p className="text-sm text-muted py-6">No login records yet.</p>
                            ) : (
                                <div className="divide-y divide-line">
                                    {activity.map((item) => (
                                        <div key={item.id} className="flex items-center gap-3 py-3">
                                            <div className="w-10 h-10 rounded-xl bg-subtle text-muted flex items-center justify-center shrink-0">
                                                {item.deviceType === 'Mobile' ? <FiSmartphone className="w-5 h-5" /> : <FiMonitor className="w-5 h-5" />}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-semibold text-ink">{item.deviceType || 'Device'} login</p>
                                                <p className="text-xs text-muted">
                                                    {item.ipAddress ? `IP ${item.ipAddress} · ` : ''}
                                                    {new Date(item.loginTime).toLocaleString()}
                                                </p>
                                            </div>
                                            <span className="text-xs text-muted shrink-0">{formatRelativeTime(item.loginTime)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
