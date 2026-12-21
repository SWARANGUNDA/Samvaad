import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ChatList from '../components/ChatList';
import ChatWindow from '../components/ChatWindow';
import CreateGroupModal from '../components/CreateGroupModal';

export default function Messages() {
    const [searchParams] = useSearchParams();
    const initialConversationId = searchParams.get('conversationId');

    const [selectedChat, setSelectedChat] = useState(null);
    const [showNewGroup, setShowNewGroup] = useState(false);

    return (
        <div className="max-w-[1380px] mx-auto h-[calc(100vh-6rem-5rem)] md:h-[calc(100vh-6rem)] rounded-[28px] border-2 border-line bg-surface overflow-hidden card-shadow flex">
            {/* Conversation List */}
            <div className={`${selectedChat ? 'hidden md:block' : 'block'} w-full md:w-80 lg:w-96 shrink-0 h-full`}>
                <ChatList
                    selectedChat={selectedChat}
                    onSelectChat={setSelectedChat}
                    onOpenNewGroup={() => setShowNewGroup(true)}
                    initialConversationId={initialConversationId}
                />
            </div>

            {/* Active Chat Thread */}
            <div className={`${selectedChat ? 'flex' : 'hidden md:flex'} flex-1 h-full min-w-0 flex-col`}>
                <ChatWindow
                    chat={selectedChat}
                    onBack={() => setSelectedChat(null)}
                    onConversationCreated={(convId) => {
                        setSelectedChat((prev) => (prev ? { ...prev, conversationId: convId } : prev));
                    }}
                    onLeftGroup={() => setSelectedChat(null)}
                />
            </div>

            {showNewGroup && (
                <CreateGroupModal
                    onClose={() => setShowNewGroup(false)}
                    onGroupCreated={(group) => {
                        window.dispatchEvent(new CustomEvent('samvaad:chat-refresh'));
                        setSelectedChat({
                            type: 'group',
                            conversationId: group.id,
                            groupName: group.groupName,
                            groupIcon: group.groupIcon
                        });
                    }}
                />
            )}
        </div>
    );
}
