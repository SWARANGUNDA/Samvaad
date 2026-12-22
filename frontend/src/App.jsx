import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import { MusicProvider } from './context/MusicContext';
import { CallProvider } from './context/CallContext';
import SpotifyPlayerBar from './components/SpotifyPlayerBar';
import CallOverlay from './components/CallOverlay';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { Spinner } from './components/ui/Feedback';

// Lazy-loaded routes for fast initial load & clean code splitting
const GetStarted = lazy(() => import('./pages/GetStarted'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Explore = lazy(() => import('./pages/Explore'));
const FullView = lazy(() => import('./pages/FullView'));
const Parties = lazy(() => import('./pages/Parties'));
const PartyRoom = lazy(() => import('./pages/PartyRoom'));
const Music = lazy(() => import('./pages/Music'));
const Videos = lazy(() => import('./pages/Videos'));
const Browser = lazy(() => import('./pages/Browser'));
const Tweets = lazy(() => import('./pages/Tweets'));
const Messages = lazy(() => import('./pages/Messages'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Create = lazy(() => import('./pages/Create'));
const AIStudio = lazy(() => import('./pages/AIStudio'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));
const History = lazy(() => import('./pages/History'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageFallback() {
    return (
        <div className="min-h-[60vh] flex items-center justify-center">
            <Spinner size="md" label="Loading..." />
        </div>
    );
}

function ProtectedLayout({ children }) {
    return (
        <ProtectedRoute>
            <Layout>{children}</Layout>
        </ProtectedRoute>
    );
}

export default function App() {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <AuthProvider>
                    <ToastProvider>
                        <SocketProvider>
                            <MusicProvider>
                                <CallProvider>
                                    <Router>
                                    <Suspense fallback={<PageFallback />}>
                                        <Routes>
                                            {/* Public Auth & Landing */}
                                            <Route path="/get-started" element={<GetStarted />} />
                                            <Route path="/login" element={<Login />} />
                                            <Route path="/signup" element={<Signup />} />
                                            <Route path="/forgot-password" element={<ForgotPassword />} />
                                            <Route path="/reset-password" element={<ResetPassword />} />

                                            {/* Core App */}
                                            <Route path="/" element={<ProtectedLayout><Explore /></ProtectedLayout>} />
                                            <Route path="/explore" element={<Navigate to="/" replace />} />
                                            <Route path="/reels" element={<ProtectedRoute><FullView mode="reels" /></ProtectedRoute>} />
                                            <Route path="/videos" element={<ProtectedLayout><Videos /></ProtectedLayout>} />
                                            <Route path="/browse" element={<ProtectedLayout><Browser /></ProtectedLayout>} />
                                            <Route path="/music" element={<ProtectedLayout><Music /></ProtectedLayout>} />
                                            <Route path="/tweets" element={<ProtectedLayout><Tweets /></ProtectedLayout>} />
                                            <Route path="/parties" element={<ProtectedLayout><Parties /></ProtectedLayout>} />
                                            <Route path="/parties/:code" element={<ProtectedLayout><PartyRoom /></ProtectedLayout>} />
                                            <Route path="/post/:postId" element={<ProtectedRoute><FullView mode="single" /></ProtectedRoute>} />
                                            <Route path="/messages" element={<ProtectedLayout><Messages /></ProtectedLayout>} />
                                            <Route path="/notifications" element={<ProtectedLayout><Notifications /></ProtectedLayout>} />
                                            <Route path="/create" element={<ProtectedLayout><Create /></ProtectedLayout>} />
                                            <Route path="/ai" element={<ProtectedLayout><AIStudio /></ProtectedLayout>} />
                                            <Route path="/chatbot" element={<ProtectedLayout><AIStudio defaultTab="chat" /></ProtectedLayout>} />
                                            <Route path="/content-ai" element={<ProtectedLayout><AIStudio defaultTab="ideas" /></ProtectedLayout>} />
                                            <Route path="/analytics" element={<ProtectedLayout><Analytics /></ProtectedLayout>} />
                                            <Route path="/profile" element={<ProtectedLayout><Profile /></ProtectedLayout>} />
                                            <Route path="/profile/:userId" element={<ProtectedLayout><Profile /></ProtectedLayout>} />
                                            <Route path="/settings" element={<ProtectedLayout><Settings /></ProtectedLayout>} />
                                            <Route path="/history" element={<ProtectedLayout><History /></ProtectedLayout>} />

                                            {/* 404 */}
                                            <Route path="*" element={<NotFound />} />
                                        </Routes>
                                    </Suspense>
                                        <SpotifyPlayerBar />
                                        <CallOverlay />
                                    </Router>
                                </CallProvider>
                            </MusicProvider>
                        </SocketProvider>
                    </ToastProvider>
                </AuthProvider>
            </ThemeProvider>
        </ErrorBoundary>
    );
}
