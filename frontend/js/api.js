/**
 * API Module for Face Attendance System
 * Handles all HTTP requests to backend and CompreFace API
 */

class APIManager {
    constructor() {
        this.baseURL = window.location.origin;
        this.comprefaceURL = '';
        this.comprefaceAPIKey = '';
    }

    /**
     * Set CompreFace API configuration
     */
    setComprefaceConfig(url, apiKey) {
        this.comprefaceURL = url;
        this.comprefaceAPIKey = apiKey;
    }

    /**
     * Generic HTTP request method with error handling
     */
    async request(url, options = {}) {
        try {
            const defaultOptions = {
                headers: {
                    'Content-Type': 'application/json',
                },
            };

            const config = {
                ...defaultOptions,
                ...options,
                headers: {
                    ...defaultOptions.headers,
                    ...options.headers,
                },
            };

            const response = await fetch(url, config);
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
            }

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
            
            return await response.text();

        } catch (error) {
            console.error(`API Request Failed (${url}):`, error);
            throw error;
        }
    }

    /**
     * Test CompreFace API connection
     */
    async testComprefaceAPI() {
        if (!this.comprefaceURL || !this.comprefaceAPIKey) {
            throw new Error('CompreFace URL and API Key are required');
        }

        try {
            // Create a small test canvas
            const canvas = document.createElement('canvas');
            canvas.width = 100;
            canvas.height = 100;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, 100, 100);

            // Convert to blob
            const blob = await new Promise(resolve => {
                canvas.toBlob(resolve, 'image/jpeg', 0.8);
            });

            const formData = new FormData();
            formData.append('file', blob, 'test.jpg');

            const response = await fetch(`${this.comprefaceURL}/api/v1/recognition/recognize`, {
                method: 'POST',
                headers: {
                    'x-api-key': this.comprefaceAPIKey
                },
                body: formData
            });

            if (!response.ok) {
                throw new Error(`CompreFace API Error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            return {
                success: true,
                message: 'CompreFace API connection successful',
                data: data
            };

        } catch (error) {
            throw new Error(`CompreFace API Test Failed: ${error.message}`);
        }
    }

    /**
     * Send image to CompreFace for face recognition
     */
    async recognizeFace(imageBlob) {
        if (!this.comprefaceURL || !this.comprefaceAPIKey) {
            throw new Error('CompreFace API not configured');
        }

        try {
            const formData = new FormData();
            formData.append('file', imageBlob, 'frame.jpg');

            const response = await fetch(`${this.comprefaceURL}/api/v1/recognition/recognize`, {
                method: 'POST',
                headers: {
                    'x-api-key': this.comprefaceAPIKey
                },
                body: formData
            });

            if (!response.ok) {
                throw new Error(`CompreFace API Error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            return this.processFaceRecognitionResult(data);

        } catch (error) {
            console.error('Face recognition failed:', error);
            throw error;
        }
    }

    /**
     * Process CompreFace recognition result
     */
    processFaceRecognitionResult(data) {
        const result = {
            facesDetected: data.result ? data.result.length : 0,
            faces: [],
            processingTime: data.plugins_versions || null
        };

        if (data.result && data.result.length > 0) {
            result.faces = data.result.map(face => ({
                boundingBox: face.box || null,
                age: face.age || null,
                gender: face.gender || null,
                mask: face.mask || null,
                subjects: face.subjects ? face.subjects.map(subject => ({
                    subject: subject.subject || null,
                    similarity: subject.similarity || 0
                })) : [],
                bestMatch: face.subjects && face.subjects.length > 0 
                    ? face.subjects.reduce((best, current) => 
                        current.similarity > best.similarity ? current : best
                    ) : null
            }));
        }

        return result;
    }

    /**
     * Mark attendance (Check In)
     */
    async checkIn(data) {
        return await this.request(`${this.baseURL}/api/attendance/checkin`, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Mark attendance (Check Out)
     */
    async checkOut(data) {
        return await this.request(`${this.baseURL}/api/attendance/checkout`, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Get attendance records with filters
     */
    async getAttendanceRecords(filters = {}) {
        const queryParams = new URLSearchParams();
        
        Object.keys(filters).forEach(key => {
            if (filters[key] !== null && filters[key] !== undefined && filters[key] !== '') {
                queryParams.append(key, filters[key]);
            }
        });

        const url = `${this.baseURL}/api/attendance/records${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
        return await this.request(url);
    }

    /**
     * Get today's attendance for specific employee
     */
    async getTodayAttendance(employeeId) {
        if (!employeeId) {
            throw new Error('Employee ID is required');
        }
        
        return await this.request(`${this.baseURL}/api/attendance/today/${encodeURIComponent(employeeId)}`);
    }

    /**
     * Get dashboard statistics
     */
    async getDashboardStats() {
        return await this.request(`${this.baseURL}/api/attendance/stats`);
    }

    /**
     * Health check endpoint
     */
    async healthCheck() {
        return await this.request(`${this.baseURL}/api/health`);
    }

    /**
     * Generic attendance marking method
     */
    async markAttendance(type, data) {
        const attendanceData = {
            similarity: data.similarity,
            employeeId: data.employeeId || null,
            employeeName: data.employeeName || null,
            detectionData: data.detectionData || {}
        };

        if (type === 'CHECK_IN') {
            return await this.checkIn(attendanceData);
        } else if (type === 'CHECK_OUT') {
            return await this.checkOut(attendanceData);
        } else {
            throw new Error('Invalid attendance type. Must be CHECK_IN or CHECK_OUT');
        }
    }

    /**
     * Batch operations for multiple attendance records
     */
    async batchGetRecords(employeeIds, dateRange = {}) {
        const requests = employeeIds.map(employeeId => 
            this.getAttendanceRecords({
                employeeId,
                startDate: dateRange.startDate,
                endDate: dateRange.endDate
            })
        );

        try {
            const results = await Promise.allSettled(requests);
            return results.map((result, index) => ({
                employeeId: employeeIds[index],
                success: result.status === 'fulfilled',
                data: result.status === 'fulfilled' ? result.value : null,
                error: result.status === 'rejected' ? result.reason.message : null
            }));
        } catch (error) {
            console.error('Batch operation failed:', error);
            throw error;
        }
    }

    /**
     * Get system status and configuration
     */
    async getSystemStatus() {
        try {
            const [healthCheck, dashboardStats] = await Promise.allSettled([
                this.healthCheck(),
                this.getDashboardStats()
            ]);

            return {
                backend: {
                    status: healthCheck.status === 'fulfilled' ? 'online' : 'offline',
                    data: healthCheck.status === 'fulfilled' ? healthCheck.value : null,
                    error: healthCheck.status === 'rejected' ? healthCheck.reason.message : null
                },
                dashboard: {
                    status: dashboardStats.status === 'fulfilled' ? 'online' : 'offline', 
                    data: dashboardStats.status === 'fulfilled' ? dashboardStats.value : null,
                    error: dashboardStats.status === 'rejected' ? dashboardStats.reason.message : null
                },
                compreface: {
                    configured: !!(this.comprefaceURL && this.comprefaceAPIKey),
                    url: this.comprefaceURL,
                    status: 'unknown' // Will be tested separately
                }
            };
        } catch (error) {
            console.error('System status check failed:', error);
            throw error;
        }
    }

    /**
     * Validate similarity threshold
     */
    validateSimilarity(similarity, threshold = 0.99) {
        if (typeof similarity !== 'number' || similarity < 0 || similarity > 1) {
            throw new Error('Invalid similarity score. Must be a number between 0 and 1');
        }

        return {
            isValid: similarity >= threshold,
            similarity: similarity,
            threshold: threshold,
            percentage: Math.round(similarity * 100),
            thresholdPercentage: Math.round(threshold * 100)
        };
    }

    /**
     * Format attendance data for display
     */
    formatAttendanceData(records) {
        return records.map(record => ({
            ...record,
            formattedTimestamp: new Date(record.Timestamp).toLocaleString(),
            formattedDate: new Date(record.Timestamp).toLocaleDateString(),
            formattedTime: new Date(record.Timestamp).toLocaleTimeString(),
            similarityPercentage: Math.round(record.Similarity * 100),
            typeDisplay: record.AttendanceType.replace('_', ' ')
        }));
    }
}

// Create global API instance
window.apiManager = new APIManager();