/**
 * Face Detection Module
 * Handles continuous face scanning, detection, and recognition workflow
 */

class FaceDetectionManager {
    constructor() {
        this.isScanning = false;
        this.isProcessing = false;
        this.scanInterval = null;
        this.currentDetection = null;
        this.lastDetectionTime = null;
        this.detectionCount = 0;
        this.similarityThreshold = 0.99;
        this.scanIntervalMs = 1000; // 1 second intervals
        this.pauseDuration = 10000; // 10 seconds pause after detection
        this.countdownInterval = null;
        this.isPaused = false;
        
        // DOM elements
        this.scanningOverlay = null;
        this.detectionOverlay = null;
        this.attendanceActions = null;
        this.countdownTimer = null;
        
        // Statistics
        this.stats = {
            totalScans: 0,
            facesDetected: 0,
            validRecognitions: 0,
            lastReset: new Date()
        };
    }

    /**
     * Initialize face detection manager
     */
    initialize() {
        this.setupDOMElements();
        this.setupEventListeners();
        this.loadSettings();
        console.log('Face Detection Manager initialized');
    }

    /**
     * Setup DOM element references
     */
    setupDOMElements() {
        this.scanningOverlay = document.getElementById('scanningOverlay');
        this.detectionOverlay = document.getElementById('detectionOverlay');
        this.attendanceActions = document.getElementById('attendanceActions');
        this.countdownTimer = document.getElementById('countdownTimer');
        this.similarityPercentage = document.getElementById('similarityPercentage');
        this.similarityFill = document.getElementById('similarityFill');
        this.detectionStatus = document.getElementById('detectionStatus');
        this.countdown = document.getElementById('countdown');
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Listen for camera events
        window.addEventListener('camera:cameraStarted', () => {
            this.startScanning();
        });

        window.addEventListener('camera:cameraStopped', () => {
            this.stopScanning();
        });

        window.addEventListener('camera:cameraError', (event) => {
            this.stopScanning();
            this.handleError('Camera error: ' + event.detail.message);
        });

        // Listen for attendance actions
        document.getElementById('checkInBtn')?.addEventListener('click', () => {
            this.handleAttendanceAction('CHECK_IN');
        });

        document.getElementById('checkOutBtn')?.addEventListener('click', () => {
            this.handleAttendanceAction('CHECK_OUT');
        });
    }

    /**
     * Load settings from localStorage or defaults
     */
    loadSettings() {
        const savedSettings = localStorage.getItem('faceDetectionSettings');
        if (savedSettings) {
            const settings = JSON.parse(savedSettings);
            this.similarityThreshold = settings.similarityThreshold || 0.99;
            this.scanIntervalMs = settings.scanIntervalMs || 1000;
            this.pauseDuration = settings.pauseDuration || 10000;
        }
    }

    /**
     * Save settings to localStorage
     */
    saveSettings() {
        const settings = {
            similarityThreshold: this.similarityThreshold,
            scanIntervalMs: this.scanIntervalMs,
            pauseDuration: this.pauseDuration
        };
        localStorage.setItem('faceDetectionSettings', JSON.stringify(settings));
    }

    /**
     * Start continuous face scanning
     */
    startScanning() {
        if (this.isScanning) {
            console.log('Scanning already active');
            return;
        }

        this.isScanning = true;
        this.isPaused = false;
        this.showScanningOverlay();
        
        // Start scanning interval
        this.scanInterval = setInterval(() => {
            if (!this.isPaused && !this.isProcessing) {
                this.performFaceDetection();
            }
        }, this.scanIntervalMs);

        this.updateUI('scanning');
        this.dispatchEvent('scanningStarted');
        console.log(`Face scanning started (interval: ${this.scanIntervalMs}ms)`);
    }

    /**
     * Stop face scanning
     */
    stopScanning() {
        if (!this.isScanning) {
            return;
        }

        this.isScanning = false;
        this.isPaused = false;
        
        if (this.scanInterval) {
            clearInterval(this.scanInterval);
            this.scanInterval = null;
        }

        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
            this.countdownInterval = null;
        }

        this.hideScanningOverlay();
        this.hideDetectionOverlay();
        this.updateUI('stopped');
        this.dispatchEvent('scanningStopped');
        console.log('Face scanning stopped');
    }

    /**
     * Perform single face detection
     */
    async performFaceDetection() {
        if (this.isProcessing || !window.cameraManager.isActive) {
            return;
        }

        try {
            this.isProcessing = true;
            this.stats.totalScans++;

            // Capture current frame
            const imageBlob = await window.cameraManager.captureFrame();
            
            // Send to CompreFace for recognition
            const result = await window.apiManager.recognizeFace(imageBlob);
            
            this.lastDetectionTime = new Date();
            this.processFaceDetectionResult(result);

        } catch (error) {
            console.error('Face detection failed:', error);
            this.handleDetectionError(error);
        } finally {
            this.isProcessing = false;
        }
    }

    /**
     * Process face detection result from CompreFace
     */
    processFaceDetectionResult(result) {
        if (!result || !result.faces || result.faces.length === 0) {
            // No faces detected
            this.currentDetection = null;
            this.clearFaceBox();
            return;
        }

        this.stats.facesDetected++;
        const face = result.faces[0]; // Use first detected face
        
        // Draw face bounding box
        if (face.boundingBox) {
            this.drawFaceBox(face.boundingBox);
        }

        // Check for recognition match
        let bestMatch = null;
        let maxSimilarity = 0;

        if (face.subjects && face.subjects.length > 0) {
            bestMatch = face.subjects.reduce((best, current) => 
                current.similarity > best.similarity ? current : best
            );
            maxSimilarity = bestMatch.similarity;
        }

        this.currentDetection = {
            face: face,
            bestMatch: bestMatch,
            similarity: maxSimilarity,
            timestamp: new Date()
        };

        // Check if similarity meets threshold
        if (maxSimilarity >= this.similarityThreshold) {
            this.handleValidRecognition(this.currentDetection);
        } else {
            // Face detected but similarity too low
            this.updateDetectionDisplay(maxSimilarity, false);
            this.dispatchEvent('faceDetected', { similarity: maxSimilarity, valid: false });
        }
    }

    /**
     * Handle valid face recognition (similarity >= threshold)
     */
    handleValidRecognition(detection) {
        this.stats.validRecognitions++;
        
        // Pause scanning
        this.pauseScanning();
        
        // Show detection overlay with attendance options
        this.showDetectionOverlay(detection);
        
        // Update UI
        this.updateDetectionDisplay(detection.similarity, true);
        
        this.dispatchEvent('validRecognition', detection);
        console.log(`Valid recognition: ${Math.round(detection.similarity * 100)}% similarity`);
    }

    /**
     * Pause scanning after valid detection
     */
    pauseScanning() {
        this.isPaused = true;
        this.hideScanningOverlay();
        
        // Start countdown timer
        this.startCountdown();
    }

    /**
     * Resume scanning after pause
     */
    resumeScanning() {
        this.isPaused = false;
        this.currentDetection = null;
        
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
            this.countdownInterval = null;
        }
        
        this.hideDetectionOverlay();
        this.showScanningOverlay();
        this.clearFaceBox();
        
        this.dispatchEvent('scanningResumed');
        console.log('Scanning resumed');
    }

    /**
     * Start countdown timer for resuming scan
     */
    startCountdown() {
        let remainingSeconds = Math.floor(this.pauseDuration / 1000);
        
        this.updateCountdown(remainingSeconds);
        this.countdownTimer.style.display = 'block';
        
        this.countdownInterval = setInterval(() => {
            remainingSeconds--;
            
            if (remainingSeconds <= 0) {
                this.resumeScanning();
            } else {
                this.updateCountdown(remainingSeconds);
            }
        }, 1000);
    }

    /**
     * Update countdown display
     */
    updateCountdown(seconds) {
        if (this.countdown) {
            this.countdown.textContent = seconds;
        }
    }

    /**
     * Handle attendance action (Check In/Out)
     */
    async handleAttendanceAction(type) {
        if (!this.currentDetection) {
            this.handleError('No valid face detection for attendance');
            return;
        }

        try {
            // Disable buttons during processing
            this.setAttendanceButtonsEnabled(false);

            // Get employee info from form
            const employeeId = document.getElementById('employeeId')?.value.trim() || null;
            const employeeName = document.getElementById('employeeName')?.value.trim() || null;

            // Prepare attendance data
            const attendanceData = {
                similarity: this.currentDetection.similarity,
                employeeId: employeeId,
                employeeName: employeeName,
                detectionData: {
                    face: this.currentDetection.face,
                    bestMatch: this.currentDetection.bestMatch,
                    timestamp: this.currentDetection.timestamp.toISOString(),
                    detectionCount: this.detectionCount
                }
            };

            // Send to backend
            const result = await window.apiManager.markAttendance(type, attendanceData);
            
            if (result.success) {
                this.handleAttendanceSuccess(type, result);
            } else {
                throw new Error(result.message || 'Attendance marking failed');
            }

        } catch (error) {
            console.error(`${type} failed:`, error);
            this.handleAttendanceError(type, error);
        } finally {
            // Re-enable buttons after a delay
            setTimeout(() => {
                this.setAttendanceButtonsEnabled(true);
            }, 2000);
        }
    }

    /**
     * Handle successful attendance marking
     */
    handleAttendanceSuccess(type, result) {
        const message = `${type.replace('_', ' ')} recorded successfully!`;
        window.app?.showMessage(message, 'success');
        
        // Update stats
        window.app?.updateStats();
        
        // Log activity
        window.app?.addLog(`${type}: ${result.data.employeeName || result.data.employeeId || 'Unknown'} at ${new Date().toLocaleTimeString()}`, 'success');
        
        this.dispatchEvent('attendanceRecorded', { type, result });
        
        // Resume scanning immediately after successful attendance
        this.resumeScanning();
    }

    /**
     * Handle attendance marking error
     */
    handleAttendanceError(type, error) {
        const message = `Failed to record ${type.replace('_', ' ')}: ${error.message}`;
        window.app?.showMessage(message, 'error');
        window.app?.addLog(message, 'error');
        
        this.dispatchEvent('attendanceError', { type, error });
    }

    /**
     * Set attendance buttons enabled/disabled state
     */
    setAttendanceButtonsEnabled(enabled) {
        const checkInBtn = document.getElementById('checkInBtn');
        const checkOutBtn = document.getElementById('checkOutBtn');
        
        if (checkInBtn) checkInBtn.disabled = !enabled;
        if (checkOutBtn) checkOutBtn.disabled = !enabled;
        
        if (enabled) {
            checkInBtn?.querySelector('.btn-text')?.setAttribute('textContent', 'CHECK IN');
            checkOutBtn?.querySelector('.btn-text')?.setAttribute('textContent', 'CHECK OUT');
        } else {
            checkInBtn?.querySelector('.btn-text')?.setAttribute('textContent', 'PROCESSING...');
            checkOutBtn?.querySelector('.btn-text')?.setAttribute('textContent', 'PROCESSING...');
        }
    }

    /**
     * Show scanning overlay
     */
    showScanningOverlay() {
        if (this.scanningOverlay) {
            this.scanningOverlay.style.display = 'flex';
        }
    }

    /**
     * Hide scanning overlay
     */
    hideScanningOverlay() {
        if (this.scanningOverlay) {
            this.scanningOverlay.style.display = 'none';
        }
    }

    /**
     * Show detection overlay with attendance options
     */
    showDetectionOverlay(detection) {
        if (!this.detectionOverlay) return;

        this.detectionOverlay.classList.add('show');
        this.detectionOverlay.style.display = 'flex';
        
        // Show attendance actions
        if (this.attendanceActions) {
            this.attendanceActions.style.display = 'flex';
        }
    }

    /**
     * Hide detection overlay
     */
    hideDetectionOverlay() {
        if (this.detectionOverlay) {
            this.detectionOverlay.classList.remove('show');
            this.detectionOverlay.style.display = 'none';
        }
        
        if (this.attendanceActions) {
            this.attendanceActions.style.display = 'none';
        }
        
        if (this.countdownTimer) {
            this.countdownTimer.style.display = 'none';
        }
    }

    /**
     * Update detection display (similarity bar, percentage)
     */
    updateDetectionDisplay(similarity, isValid) {
        const percentage = Math.round(similarity * 100);
        
        if (this.similarityPercentage) {
            this.similarityPercentage.textContent = `${percentage}%`;
        }
        
        if (this.similarityFill) {
            this.similarityFill.style.width = `${percentage}%`;
        }
        
        if (this.detectionStatus) {
            if (isValid) {
                this.detectionStatus.textContent = 'Face recognized! Please select action.';
                this.detectionStatus.style.color = '#4caf50';
            } else {
                this.detectionStatus.textContent = `Face detected (${percentage}%) - Below threshold`;
                this.detectionStatus.style.color = '#ff9800';
            }
        }
    }

    /**
     * Draw face bounding box on canvas
     */
    drawFaceBox(box) {
        if (!window.cameraManager.ctx || !box) return;

        const ctx = window.cameraManager.ctx;
        const canvas = window.cameraManager.canvasElement;
        
        // Clear previous drawings
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Calculate box dimensions
        const x = box.x_min || box.left || 0;
        const y = box.y_min || box.top || 0;
        const width = (box.x_max || box.right || 0) - x;
        const height = (box.y_max || box.bottom || 0) - y;
        
        // Draw bounding box
        ctx.strokeStyle = this.currentDetection?.similarity >= this.similarityThreshold ? '#4caf50' : '#ff9800';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, width, height);
        
        // Draw corner markers
        const cornerSize = 20;
        ctx.lineWidth = 4;
        
        // Top-left
        ctx.beginPath();
        ctx.moveTo(x, y + cornerSize);
        ctx.lineTo(x, y);
        ctx.lineTo(x + cornerSize, y);
        ctx.stroke();
        
        // Top-right
        ctx.beginPath();
        ctx.moveTo(x + width - cornerSize, y);
        ctx.lineTo(x + width, y);
        ctx.lineTo(x + width, y + cornerSize);
        ctx.stroke();
        
        // Bottom-left
        ctx.beginPath();
        ctx.moveTo(x, y + height - cornerSize);
        ctx.lineTo(x, y + height);
        ctx.lineTo(x + cornerSize, y + height);
        ctx.stroke();
        
        // Bottom-right
        ctx.beginPath();
        ctx.moveTo(x + width - cornerSize, y + height);
        ctx.lineTo(x + width, y + height);
        ctx.lineTo(x + width, y + height - cornerSize);
        ctx.stroke();
    }

    /**
     * Clear face bounding box
     */
    clearFaceBox() {
        if (window.cameraManager.ctx) {
            const canvas = window.cameraManager.canvasElement;
            window.cameraManager.ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    /**
     * Update UI status indicators
     */
    updateUI(status) {
        const statusElements = {
            indicator: document.getElementById('detectionIndicator'),
            text: document.getElementById('detectionStatusText'),
            lastDetection: document.getElementById('lastDetectionTime')
        };

        if (!statusElements.indicator || !statusElements.text) return;

        switch (status) {
            case 'scanning':
                statusElements.indicator.className = 'status-indicator scanning';
                statusElements.text.textContent = 'Scanning for faces...';
                break;
            case 'detected':
                statusElements.indicator.className = 'status-indicator active';
                statusElements.text.textContent = 'Face detected';
                break;
            case 'recognized':
                statusElements.indicator.className = 'status-indicator active';
                statusElements.text.textContent = 'Face recognized';
                break;
            case 'stopped':
                statusElements.indicator.className = 'status-indicator';
                statusElements.text.textContent = 'Detection inactive';
                break;
        }

        if (statusElements.lastDetection && this.lastDetectionTime) {
            statusElements.lastDetection.textContent = this.lastDetectionTime.toLocaleTimeString();
        }
    }

    /**
     * Handle detection errors
     */
    handleDetectionError(error) {
        console.error('Face detection error:', error);
        window.app?.addLog(`Detection error: ${error.message}`, 'error');
        
        this.dispatchEvent('detectionError', { error });
    }

    /**
     * Handle general errors
     */
    handleError(message) {
        console.error('Face Detection Manager Error:', message);
        window.app?.addLog(message, 'error');
        window.app?.showMessage(message, 'error');
    }

    /**
     * Get detection statistics
     */
    getStats() {
        const uptime = new Date() - this.stats.lastReset;
        const scansPerMinute = this.stats.totalScans / (uptime / 60000);
        
        return {
            ...this.stats,
            uptime: uptime,
            scansPerMinute: Math.round(scansPerMinute * 100) / 100,
            detectionRate: this.stats.totalScans > 0 ? 
                Math.round((this.stats.facesDetected / this.stats.totalScans) * 100) : 0,
            recognitionRate: this.stats.facesDetected > 0 ?
                Math.round((this.stats.validRecognitions / this.stats.facesDetected) * 100) : 0
        };
    }

    /**
     * Reset statistics
     */
    resetStats() {
        this.stats = {
            totalScans: 0,
            facesDetected: 0,
            validRecognitions: 0,
            lastReset: new Date()
        };
        
        this.dispatchEvent('statsReset');
        console.log('Detection statistics reset');
    }

    /**
     * Update settings
     */
    updateSettings(newSettings) {
        if (newSettings.similarityThreshold !== undefined) {
            this.similarityThreshold = Math.max(0, Math.min(1, newSettings.similarityThreshold));
        }
        
        if (newSettings.scanIntervalMs !== undefined) {
            this.scanIntervalMs = Math.max(100, newSettings.scanIntervalMs);
            
            // Restart scanning with new interval if active
            if (this.isScanning && this.scanInterval) {
                clearInterval(this.scanInterval);
                this.scanInterval = setInterval(() => {
                    if (!this.isPaused && !this.isProcessing) {
                        this.performFaceDetection();
                    }
                }, this.scanIntervalMs);
            }
        }
        
        if (newSettings.pauseDuration !== undefined) {
            this.pauseDuration = Math.max(1000, newSettings.pauseDuration);
        }
        
        this.saveSettings();
        this.dispatchEvent('settingsUpdated', newSettings);
    }

    /**
     * Dispatch custom event
     */
    dispatchEvent(eventType, data = {}) {
        const event = new CustomEvent(`faceDetection:${eventType}`, {
            detail: data
        });
        window.dispatchEvent(event);
    }

    /**
     * Cleanup and destroy
     */
    destroy() {
        this.stopScanning();
        this.clearFaceBox();
        this.resetStats();
        
        console.log('Face Detection Manager destroyed');
    }
}

// Create global face detection manager instance
window.faceDetectionManager = new FaceDetectionManager();