import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui/Feedback';

export default function ProtectedRoute({ children }) {
    const { isAuthenticated, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-canvas">
                <Spinner size="lg" label="Loading Samvaad..." />
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/get-started" state={{ from: location }} replace />;
    }

    return children;
}
