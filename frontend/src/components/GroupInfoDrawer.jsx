import { useState, useEffect, useRef, useCallback } from 'react';
import { FiUserPlus, FiUserMinus, FiLogOut, FiTrash2, FiCamera, FiCheck } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import AddMemberModal from './AddMemberModal';
import { Spinner } from './ui/Feedback';

export default function GroupInfoDrawer({ conversationId, onClose, onChanged, onLeftOrDeleted }) {
    const { user } = useAuth();
    const toast = useToast();
    const fileRef = useRef(null);

    const [group, setGroup] = useState(null);
    const [nameInput, setNameInput] = useState('');
    const [loading, setLoading] = useState(true);
    const [savingName, setSavingName] = useState(false);
    const [uploadingIcon, setUploadingIcon] = useState(false);
    const [showAdd, setShowAdd] = useState(false);

    const loadGroup = useCallback(async () => {
        setLoading(true);
        try {
            const data = await apiFetch(`/groups/${conversationId}`);
            setGroup(data);
            setNameInput(data.groupName || '');
        } catch (err) {
            toast.error(err.message || 'Could not load group details');
            onClose?.();
        } finally {
            setLoading(false);
        }
    }, [conversationId, onClose, toast]);

    useEffect(() => {
        loadGroup();
    }, [loadGroup]);

    const myMembership = group?.members?.find((m) => m.userId === user?.id);
    const isAdmin = myMembership?.role === 'admin';

    const handleSaveName = async () => {
        if (!nameInput.trim() || nameInput.trim() === group.groupName) return;
        setSavingName(true);
        try {
            const res = await apiFetch(`/groups/${conversationId}`, {
                method: 'PUT',
                body: { groupName: nameInput.trim() }
            });
            setGroup((g) => ({ ...g, groupName: res.conversation.groupName }));
            toast.success('Group name updated');
            onChanged?.();
        } catch (err) {
            toast.error(err.message || 'Could not update name');
        } finally {
            setSavingName(false);
        }
    };

    const handleIconUpload = async (file) => {
        if (!file) return;
        setUploadingIcon(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            const uploadRes = await apiFetch('/chat/upload', { method: 'POST', body: fd });
            const res = await apiFetch(`/groups/${conversationId}`, {
                method: 'PUT',
                body: { groupIcon: uploadRes.url }
            });
            setGroup((g) => ({ ...g, groupIcon: res.conversation.groupIcon }));
            toast.success('Group photo updated');
            onChanged?.();
        } catch (err) {
            toast.error(err.message || 'Could not upload photo');
        } finally {
            setUploadingIcon(false);
        }
    };

    const handleRemoveMember = async (member) => {
        const ok = await toast.confirm({
            title: `Remove @${member.user?.username}?`,
            message: 'They will no longer receive messages in this group.',
            confirmLabel: 'Remove',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/groups/${conversationId}/members/${member.userId}`, { method: 'DELETE' });
            toast.success('Member removed');
            loadGroup();
            onChanged?.();
        } catch (err) {
            toast.error(err.message || 'Could not remove member');
        }
    };

    const handleLeave = async () => {
        const ok = await toast.confirm({
            title: 'Leave group?',
            message: 'You will stop receiving messages from this group.',
            confirmLabel: 'Leave',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/groups/${conversationId}/leave`, { method: 'POST' });
            toast.success('You left the group');
            onLeftOrDeleted?.();
            onClose?.();
        } catch (err) {
            toast.error(err.message || 'Could not leave group');
        }
    };

    const handleDelete = async () => {
        const ok = await toast.confirm({
            title: 'Delete group permanently?',
            message: 'All messages and members in this group will be deleted for everyone.',
            confirmLabel: 'Delete group',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/groups/${conversationId}`, { method: 'DELETE' });
            toast.success('Group deleted');
            onLeftOrDeleted?.();
            onClose?.();
        } catch (err) {
            toast.error(err.message || 'Could not delete group');
        }
    };

    return (
        <Modal open onClose={onClose} title="Group Info" maxWidth="max-w-md">
            {loading || !group ? (
                <Spinner size="sm" />
            ) : (
                <div className="space-y-6">
                    {/* Header / Icon */}
                    <div className="flex flex-col items-center gap-3">
                        <div className="relative">
                            <Avatar src={group.groupIcon} name={group.groupName} size="xl" />
                            {isAdmin && (
                                <>
                                    <button
                                        type="button"
                                        disabled={uploadingIcon}
                                        onClick={() => fileRef.current?.click()}
                                        aria-label="Change group photo"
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
                                            handleIconUpload(e.target.files?.[0]);
                                            e.target.value = '';
                                        }}
                                    />
                                </>
                            )}
                        </div>

                        {isAdmin ? (
                            <div className="flex items-center gap-2 w-full max-w-xs">
                                <input
                                    type="text"
                                    value={nameInput}
                                    onChange={(e) => setNameInput(e.target.value)}
                                    maxLength={100}
                                    className="flex-1 px-3 py-1.5 rounded-xl bg-subtle text-ink text-sm font-semibold text-center outline-none focus:ring-2 focus:ring-accent"
                                />
                                <Button
                                    size="sm"
                                    loading={savingName}
                                    disabled={!nameInput.trim() || nameInput.trim() === group.groupName}
                                    onClick={handleSaveName}
                                    aria-label="Save group name"
                                >
                                    <FiCheck className="w-4 h-4" />
                                </Button>
                            </div>
                        ) : (
                            <h3 className="text-lg font-bold text-ink">{group.groupName}</h3>
                        )}
                        <p className="text-xs text-muted">{group.memberCount} members</p>
                    </div>

                    {/* Members */}
                    <div>
                        <div className="flex items-center justify-between mb-2.5">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">Members</h4>
                            {isAdmin && (
                                <button
                                    type="button"
                                    onClick={() => setShowAdd(true)}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                                >
                                    <FiUserPlus className="w-3.5 h-3.5" /> Add
                                </button>
                            )}
                        </div>

                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                            {group.members.map((m) => (
                                <div key={m.userId} className="flex items-center gap-3 p-2 rounded-2xl bg-subtle/50">
                                    <Avatar src={m.user?.profilePic} name={m.user?.fullname || m.user?.username} size="sm" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-ink truncate">
                                            @{m.user?.username} {m.userId === user?.id && <span className="text-muted font-normal">(You)</span>}
                                        </p>
                                        <p className="text-[11px] font-medium text-muted capitalize">{m.role}</p>
                                    </div>
                                    {isAdmin && m.userId !== user?.id && (
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveMember(m)}
                                            aria-label={`Remove ${m.user?.username}`}
                                            className="p-2 rounded-xl text-muted hover:text-danger hover:bg-rose-soft/60 transition"
                                        >
                                            <FiUserMinus className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Danger actions */}
                    <div className="pt-3 border-t border-line flex flex-col gap-2">
                        <Button variant="outline" onClick={handleLeave} className="w-full">
                            <FiLogOut className="w-4 h-4" /> Leave group
                        </Button>
                        {isAdmin && (
                            <Button variant="danger" onClick={handleDelete} className="w-full">
                                <FiTrash2 className="w-4 h-4" /> Delete group
                            </Button>
                        )}
                    </div>
                </div>
            )}

            {showAdd && group && (
                <AddMemberModal
                    conversationId={conversationId}
                    existingMemberIds={group.members.map((m) => m.userId)}
                    onClose={() => setShowAdd(false)}
                    onAdded={() => {
                        loadGroup();
                        onChanged?.();
                    }}
                />
            )}
        </Modal>
    );
}
