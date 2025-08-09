/**
 * Camera Management Module
 * Handles camera access, device enumeration, and stream management
 */

class CameraManager {
    constructor() {
        this.videoElement = null;
        this.canvasElement = null;
        this.ctx = null;
        this.currentStream = null;
        this.availableDevices = [];
        this.selectedDeviceId = null;
        this.isActive = false;
        this.constraints = {
            video: {
                width: { ideal: 1280, max: 1920 },
                height: { ideal: 720, max: 1080 },
                frameRate: { ideal: 30, max: 60 },
                facingMode: 'user'
            },
            audio: false
        };
    }

    /**
     * Initialize camera manager with DOM elements
     */
    initialize(videoElement, canvasElement) {
        this.videoElement = videoElement;
        this.canvasElement = canvasElement;
        this.ctx = canvasElement.getContext('2d');
        
        // Set up video element event listeners
        this.setupVideoEvents();
        
        // Load available cameras
        this.loadAvailableDevices();
    }

    /**
     * Set up video element event listeners
     */
    setupVideoEvents() {
        if (!this.videoElement) return;

        this.videoElement.addEventListener('loadedmetadata', () => {
            this.onVideoReady();
        });

        this.videoElement.addEventListener('error', (error) => {
            console.error('Video element error:', error);
            this.handleCameraError(error);
        });

        this.videoElement.addEventListener('ended', () => {
            console.log('Camera stream ended');
            this.handleStreamEnd();
        });
    }

    /**
     * Handle video ready event
     */
    onVideoReady() {
        // Update canvas size to match video
        this.canvasElement.width = this.videoElement.videoWidth;
        this.canvasElement.height = this.videoElement.videoHeight;
        
        console.log(`Camera ready: ${this.videoElement.videoWidth}x${this.videoElement.videoHeight}`);
        
        // Trigger custom event
        this.dispatchEvent('cameraReady', {
            width: this.videoElement.videoWidth,
            height: this.videoElement.videoHeight
        });
    }

    /**
     * Load available camera devices
     */
    async loadAvailableDevices() {
        try {
            // Request permission first to get device labels
            const tempStream = await navigator.mediaDevices.getUserMedia({ video: true });
            tempStream.getTracks().forEach(track => track.stop());

            // Get all video input devices
            const devices = await navigator.mediaDevices.enumerateDevices();
            this.availableDevices = devices.filter(device => device.kind === 'videoinput');
            
            console.log(`Found ${this.availableDevices.length} camera device(s)`);
            
            // Auto-select first camera if none selected
            if (this.availableDevices.length > 0 && !this.selectedDeviceId) {
                this.selectedDeviceId = this.availableDevices[0].deviceId;
            }

            this.dispatchEvent('devicesLoaded', {
                devices: this.availableDevices,
                selectedId: this.selectedDeviceId
            });

            return this.availableDevices;

        } catch (error) {
            console.error('Error loading camera devices:', error);
            this.handleCameraError(error);
            return [];
        }
    }

    /**
     * Start camera with selected device
     */
    async startCamera(deviceId = null) {
        try {
            // Use provided deviceId or fallback to selected
            const targetDeviceId = deviceId || this.selectedDeviceId;
            
            if (!targetDeviceId) {
                throw new Error('No camera device selected');
            }

            // Stop existing stream
            await this.stopCamera();

            // Update constraints with selected device
            const constraints = {
                ...this.constraints,
                video: {
                    ...this.constraints.video,
                    deviceId: { exact: targetDeviceId }
                }
            };

            console.log('Starting camera with constraints:', constraints);

            // Get media stream
            this.currentStream = await navigator.mediaDevices.getUserMedia(constraints);
            this.videoElement.srcObject = this.currentStream;
            
            this.isActive = true;
            this.selectedDeviceId = targetDeviceId;

            // Wait for video to be ready
            await this.waitForVideoReady();

            this.dispatchEvent('cameraStarted', {
                deviceId: targetDeviceId,
                stream: this.currentStream
            });

            console.log('Camera started successfully');
            return true;

        } catch (error) {
            console.error('Failed to start camera:', error);
            this.handleCameraError(error);
            this.isActive = false;
            throw error;
        }
    }

    /**
     * Stop camera stream
     */
    async stopCamera() {
        try {
            if (this.currentStream) {
                this.currentStream.getTracks().forEach(track => {
                    track.stop();
                    console.log(`Stopped track: ${track.kind}`);
                });
                this.currentStream = null;
            }

            if (this.videoElement) {
                this.videoElement.srcObject = null;
            }

            this.isActive = false;

            this.dispatchEvent('cameraStopped');
            console.log('Camera stopped successfully');

        } catch (error) {
            console.error('Error stopping camera:', error);
            throw error;
        }
    }

    /**
     * Capture current frame as image blob
     */
    async captureFrame(format = 'image/jpeg', quality = 0.8) {
        if (!this.isActive || !this.videoElement.videoWidth || !this.videoElement.videoHeight) {
            throw new Error('Camera not active or ready');
        }

        try {
            // Draw current video frame to canvas
            this.ctx.drawImage(
                this.videoElement, 
                0, 0, 
                this.canvasElement.width, 
                this.canvasElement.height
            );

            // Convert canvas to blob
            return new Promise((resolve, reject) => {
                this.canvasElement.toBlob((blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error('Failed to capture frame'));
                    }
                }, format, quality);
            });

        } catch (error) {
            console.error('Error capturing frame:', error);
            throw error;
        }
    }

    /**
     * Get current camera device info
     */
    getCurrentDeviceInfo() {
        if (!this.selectedDeviceId) return null;

        const device = this.availableDevices.find(d => d.deviceId === this.selectedDeviceId);
        return device ? {
            deviceId: device.deviceId,
            label: device.label,
            groupId: device.groupId
        } : null;
    }

    /**
     * Switch to different camera
     */
    async switchCamera(deviceId) {
        if (deviceId === this.selectedDeviceId) {
            console.log('Already using selected camera');
            return;
        }

        const wasActive = this.isActive;
        
        if (wasActive) {
            await this.stopCamera();
        }

        this.selectedDeviceId = deviceId;

        if (wasActive) {
            await this.startCamera(deviceId);
        }

        this.dispatchEvent('cameraSwitched', {
            deviceId: deviceId,
            wasActive: wasActive
        });
    }

    /**
     * Get camera capabilities
     */
    getCameraCapabilities() {
        if (!this.currentStream) {
            return null;
        }

        const videoTrack = this.currentStream.getVideoTracks()[0];
        if (!videoTrack) {
            return null;
        }

        const capabilities = videoTrack.getCapabilities();
        const settings = videoTrack.getSettings();

        return {
            capabilities,
            settings,
            constraints: videoTrack.getConstraints()
        };
    }

    /**
     * Update camera constraints (resolution, frame rate, etc.)
     */
    async updateConstraints(newConstraints) {
        if (!this.currentStream) {
            // Update stored constraints for next camera start
            this.constraints = { ...this.constraints, ...newConstraints };
            return;
        }

        try {
            const videoTrack = this.currentStream.getVideoTracks()[0];
            if (videoTrack && newConstraints.video) {
                await videoTrack.applyConstraints(newConstraints.video);
                console.log('Camera constraints updated:', newConstraints.video);
            }
        } catch (error) {
            console.error('Failed to update constraints:', error);
            // Fallback: restart camera with new constraints
            this.constraints = { ...this.constraints, ...newConstraints };
            if (this.isActive) {
                await this.startCamera();
            }
        }
    }

    /**
     * Wait for video to be ready
     */
    waitForVideoReady() {
        return new Promise((resolve, reject) => {
            if (this.videoElement.readyState >= 2) {
                resolve();
                return;
            }

            const timeout = setTimeout(() => {
                reject(new Error('Video ready timeout'));
            }, 10000);

            const onReady = () => {
                clearTimeout(timeout);
                this.videoElement.removeEventListener('loadeddata', onReady);
                resolve();
            };

            this.videoElement.addEventListener('loadeddata', onReady);
        });
    }

    /**
     * Handle camera errors
     */
    handleCameraError(error) {
        let errorMessage = 'Unknown camera error';
        let errorType = 'unknown';

        if (error.name) {
            switch (error.name) {
                case 'NotFoundError':
                    errorMessage = 'No camera device found';
                    errorType = 'no_device';
                    break;
                case 'NotAllowedError':
                    errorMessage = 'Camera access denied by user';
                    errorType = 'permission_denied';
                    break;
                case 'NotReadableError':
                    errorMessage = 'Camera is being used by another application';
                    errorType = 'device_busy';
                    break;
                case 'OverconstrainedError':
                    errorMessage = 'Camera does not meet the required constraints';
                    errorType = 'constraints_error';
                    break;
                case 'AbortError':
                    errorMessage = 'Camera access was aborted';
                    errorType = 'aborted';
                    break;
                default:
                    errorMessage = error.message || 'Camera error occurred';
                    errorType = 'generic';
            }
        }

        this.dispatchEvent('cameraError', {
            error: error,
            message: errorMessage,
            type: errorType
        });

        console.error(`Camera Error [${errorType}]:`, errorMessage, error);
    }

    /**
     * Handle stream end
     */
    handleStreamEnd() {
        this.isActive = false;
        this.dispatchEvent('streamEnded');
    }

    /**
     * Get formatted device list for UI
     */
    getFormattedDevices() {
        return this.availableDevices.map((device, index) => {
            let label = device.label || `Camera ${index + 1}`;
            
            // Simplify common camera names
            if (label.toLowerCase().includes('front')) {
                label = '📱 Front Camera';
            } else if (label.toLowerCase().includes('back')) {
                label = '📷 Back Camera';  
            } else if (label.toLowerCase().includes('integrated')) {
                label = '💻 Built-in Camera';
            } else if (label.toLowerCase().includes('usb')) {
                label = '🔌 USB Camera';
            } else {
                // Truncate long device names
                label = label.length > 35 ? label.substring(0, 35) + '...' : label;
            }

            return {
                deviceId: device.deviceId,
                label: label,
                originalLabel: device.label,
                groupId: device.groupId
            };
        });
    }

    /**
     * Check browser support for camera features
     */
    static checkBrowserSupport() {
        const support = {
            mediaDevices: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
            enumerateDevices: !!(navigator.mediaDevices && navigator.mediaDevices.enumerateDevices),
            canvas: !!document.createElement('canvas').getContext,
            webRTC: !!(window.RTCPeerConnection || window.webkitRTCPeerConnection),
        };

        const isSupported = Object.values(support).every(Boolean);
        
        return {
            isSupported,
            features: support,
            userAgent: navigator.userAgent
        };
    }

    /**
     * Dispatch custom event
     */
    dispatchEvent(eventType, data = {}) {
        const event = new CustomEvent(`camera:${eventType}`, {
            detail: data
        });
        window.dispatchEvent(event);
    }

    /**
     * Cleanup resources
     */
    destroy() {
        this.stopCamera();
        
        if (this.videoElement) {
            this.videoElement.removeEventListener('loadedmetadata', this.onVideoReady);
            this.videoElement.removeEventListener('error', this.handleCameraError);
            this.videoElement.removeEventListener('ended', this.handleStreamEnd);
        }
        
        this.availableDevices = [];
        this.selectedDeviceId = null;
        this.isActive = false;
        
        console.log('Camera manager destroyed');
    }
}

// Create global camera manager instance
window.cameraManager = new CameraManager();