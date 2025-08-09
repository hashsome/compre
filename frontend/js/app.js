/**
 * Main Application Module
 * Coordinates all components and manages application state
 */

class FaceAttendanceApp {
    constructor() {
        this.isInitialized = false;
        this.currentConfig = {
            comprefaceUrl: 'http://localhost:8000',
            comprefaceApiKey: '',
            employeeId: '',
            employeeName: ''
        };
        
        // DOM elements
        this.elements = {};
        
        // Application state
        this.state = {
            cameraActive: false,
            scanningActive: false,
            lastStats: null,
            systemStatus: 'initializing'
        };
        
        // Timers
        this.clockTimer = null;
        this.statsTimer = null;
    }

    /**
     * Initialize the application
     */
    async init() {
        try {
            console.log('Initializing Face Attendance System...');
            
            // Setup DOM elements
            this.setupDOMElements();
            
            // Load saved configuration
            this.loadConfiguration();
            
            // Initialize managers
            await this.initializeManagers();
            
            // Setup event listeners
            this.setupEventListeners();
            
            // Start live clock
            this.startLiveClock();
            
            // Load initial data
            await this.loadInitialData();
            
            // Check browser support
            this.checkBrowserSupport();
            
            this.isInitialized = true;
            this.state.systemStatus = 'ready';
            
            this.addLog('System initialized successfully', 'success');
            this.showMessage('Face Attendance System ready!', 'success');
            
            console.log('Face Attendance System initialized successfully');
            
        } catch (error) {
            console.error('Application initialization failed:', error);
            this.state.systemStatus = 'error';
            this.handleError('System initialization failed', error);
        }
    }

    /**
     * Setup DOM element references
     */
    setupDOMElements() {
        this.elements = {
            // Configuration
            apiUrl: document.getElementById('apiUrl'),
            apiKey: document.getElementById('apiKey'),
            employeeId: document.getElementById('employeeId'),
            employeeName: document.getElementById('employeeName'),
            
            // Camera controls
            cameraSelect: document.getElementById('cameraSelect'),
            startCameraBtn: document.getElementById('startCameraBtn'),
            refreshCamerasBtn: document.getElementById('refreshCamerasBtn'),
            testApiBtn: document.getElementById('testApiBtn'),
            
            // Status displays
            liveDateTime: document.getElementById('liveDateTime'),
            cameraStatus: document.getElementById('cameraStatusText'),
            cameraIndicator: document.getElementById('cameraIndicator'),
            
            // Activity logs
            activityLogs: document.getElementById('activityLogs'),
            clearLogsBtn: document.getElementById('clearLogsBtn'),
            
            // Statistics
            todayCheckIns: document.getElementById('todayCheckIns'),
            todayCheckOuts: document.getElementById('todayCheckOuts'),
            totalAttendance: document.getElementById('totalAttendance'),
            uniqueEmployees: document.getElementById('uniqueEmployees'),
            refreshStatsBtn: document.getElementById('refreshStatsBtn'),
            
            // Loading and messages
            loadingSpinner: document.getElementById('loadingSpinner'),
            messageContainer: document.getElementById('messageContainer')
        };
    }

    /**
     * Load configuration from localStorage
     */
    loadConfiguration() {
        const saved = localStorage.getItem('faceAttendanceConfig');
        if (saved) {
            try {
                const config = JSON.parse(saved);
                this.currentConfig = { ...this.currentConfig, ...config };
                
                // Apply to form elements
                if (this.elements.apiUrl) this.elements.apiUrl.value = this.currentConfig.comprefaceUrl;
                if (this.elements.apiKey) this.elements.apiKey.value = this.currentConfig.comprefaceApiKey;
                if (this.elements.employeeId) this.elements.employeeId.value = this.currentConfig.employeeId;
                if (this.elements.employeeName) this.elements.employeeName.value = this.currentConfig.employeeName;
                
            } catch (error) {
                console.warn('Failed to load saved configuration:', error);
            }
        }
    }

    /**
     * Save current configuration
     */
    saveConfiguration() {
        try {
            this.currentConfig = {
                comprefaceUrl: this.elements.apiUrl?.value || 'http://localhost:8000',
                comprefaceApiKey: this.elements.apiKey?.value || '',
                employeeId: this.elements.employeeId?.value || '',
                employeeName: this.elements.employeeName?.value || ''
            };
            
            localStorage.setItem('faceAttendanceConfig', JSON.stringify(this.currentConfig));
            
        } catch (error) {
            console.warn('Failed to save configuration:', error);
        }
    }

    /**
     * Initialize manager components
     */
    async initializeManagers() {
        // Initialize camera manager
        const video = document.getElementById('video');
        const canvas = document.getElementById('canvas');
        
        if (!video || !canvas) {
            throw new Error('Required video or canvas elements not found');
        }
        
        window.cameraManager.initialize(video, canvas);
        
        // Initialize face detection manager
        window.faceDetectionManager.initialize();
        
        // Load available cameras
        await window.cameraManager.loadAvailableDevices();
        this.updateCameraDropdown();
        
        // Configure API manager
        window.apiManager.setComprefaceConfig(
            this.currentConfig.comprefaceUrl,
            this.currentConfig.comprefaceApiKey
        );
    }

    /**
     * Setup all event listeners
     */
    setupEventListeners() {
        // Camera controls
        this.elements.startCameraBtn?.addEventListener('click', () => this.toggleCamera());
        this.elements.refreshCamerasBtn?.addEventListener('click', () => this.refreshCameras());
        this.elements.testApiBtn?.addEventListener('click', () => this.testAPI());
        
        // Configuration changes
        this.elements.apiUrl?.addEventListener('change', () => this.updateAPIConfig());
        this.elements.apiKey?.addEventListener('change', () => this.updateAPIConfig());
        this.elements.employeeId?.addEventListener('input', () => this.saveConfiguration());
        this.elements.employeeName?.addEventListener('input', () => this.saveConfiguration());
        
        // Camera selection
        this.elements.cameraSelect?.addEventListener('change', (e) => {
            if (e.target.value) {
                window.cameraManager.selectedDeviceId = e.target.value;
                this.addLog(`Camera selected: ${e.target.options[e.target.selectedIndex].text}`, 'info');
            }
        });
        
        // Utility buttons
        this.elements.clearLogsBtn?.addEventListener('click', () => this.clearLogs());
        this.elements.refreshStatsBtn?.addEventListener('click', () => this.updateStats());
        
        // Manager event listeners
        this.setupManagerEventListeners();
        
        // Keyboard shortcuts
        this.setupKeyboardShortcuts();
        
        // Page visibility handling
        document.addEventListener('visibilitychange', ()