import { useState, useRef, useEffect, useCallback } from 'react';
import { FiCamera, FiRefreshCw, FiCheck, FiX } from 'react-icons/fi';
import Modal from './ui/Modal';
import Button from './ui/Button';

export default function CameraModal({ onClose, onCapture }) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);

    const [facingMode, setFacingMode] = useState('user');
    const [capturedDataUrl, setCapturedDataUrl] = useState(null);
    const [capturedFile, setCapturedFile] = useState(null);
    const [error, setError] = useState('');

    const stopStream = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
    }, []);

    useEffect(() => {
        if (capturedDataUrl) return;
        let cancelled = false;

        async function openCamera() {
            stopStream();
            try {
                const mediaStream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
                    audio: false
                });
                if (cancelled) {
                    mediaStream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = mediaStream;
                setError('');
                if (videoRef.current) {
                    videoRef.current.srcObject = mediaStream;
                }
            } catch {
                if (!cancelled) {
                    setError('Could not access your camera. Please grant camera permissions or upload a file instead.');
                }
            }
        }

        openCamera();
        return () => {
            cancelled = true;
            stopStream();
        };
    }, [facingMode, capturedDataUrl, stopStream]);

    const handleCapture = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas) return;
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setCapturedDataUrl(dataUrl);
        canvas.toBlob((blob) => {
            if (blob) {
                setCapturedFile(new File([blob], `samvaad-camera-${Date.now()}.jpg`, { type: 'image/jpeg' }));
            }
        }, 'image/jpeg', 0.9);
        stopStream();
    };

    const handleConfirm = () => {
        if (capturedFile) {
            onCapture?.(capturedFile);
        }
        stopStream();
        onClose?.();
    };

    const handleClose = () => {
        stopStream();
        onClose?.();
    };

    return (
        <Modal open onClose={handleClose} title="Take a Photo" maxWidth="max-w-lg" padding={false}>
            <div className="bg-black relative aspect-[4/3] flex items-center justify-center overflow-hidden">
                {error ? (
                    <p className="text-sm text-white/80 text-center px-6">{error}</p>
                ) : capturedDataUrl ? (
                    <img src={capturedDataUrl} alt="Captured preview" className="w-full h-full object-cover" />
                ) : (
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                )}
                <canvas ref={canvasRef} className="hidden" />
            </div>

            <div className="p-4 flex items-center justify-center gap-3 bg-surface border-t border-line">
                {capturedDataUrl ? (
                    <>
                        <Button variant="secondary" onClick={() => { setCapturedDataUrl(null); setCapturedFile(null); }}>
                            <FiX className="w-4 h-4" /> Retake
                        </Button>
                        <Button onClick={handleConfirm} disabled={!capturedFile}>
                            <FiCheck className="w-4 h-4" /> Use photo
                        </Button>
                    </>
                ) : (
                    <>
                        <Button
                            variant="secondary"
                            onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                            disabled={Boolean(error)}
                        >
                            <FiRefreshCw className="w-4 h-4" /> Flip
                        </Button>
                        <Button onClick={handleCapture} disabled={Boolean(error)}>
                            <FiCamera className="w-4 h-4" /> Capture
                        </Button>
                    </>
                )}
            </div>
        </Modal>
    );
}
