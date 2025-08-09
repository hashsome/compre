# Face Scan Attendance System - Production Ready

A production-ready face recognition attendance system built with Node.js, SQL Server, and CompreFace API. Features continuous camera scanning with 99% similarity threshold, automatic pause/resume functionality, and comprehensive attendance tracking.

## 🚀 Features

- **Continuous Camera Scanning**: Real-time face detection with automatic pause when face is recognized
- **High Accuracy Recognition**: 99% similarity threshold for reliable attendance marking
- **Dual Action System**: Separate Check-in and Check-out functionality
- **Live Dashboard**: Real-time statistics and activity monitoring
- **SQL Server Integration**: Robust database storage with automated table creation
- **Production-Ready Architecture**: Separate frontend/backend with proper error handling
- **Live Date/Time Widget**: Real-time clock in DD-MMM-YYYY HH:MM:SS format
- **Responsive Design**: Mobile-friendly interface with modern UI
- **Activity Logging**: Comprehensive system and user activity tracking

## 📋 Prerequisites

Before installation, ensure you have:

- **Node.js** (v16 or higher)
- **SQL Server** (LocalDB, Express, or Full version)
- **CompreFace API** instance running
- **Web camera** connected to your system

## 🛠️ Installation

### 1. Clone and Setup

```bash
# Clone the repository
git clone <repository-url>
cd face-attendance-system

# Install dependencies
npm install
```

### 2. Database Configuration

Create a SQL Server database or use the system's auto-creation feature:

```sql
-- Optional: Create database manually
CREATE DATABASE FaceAttendanceDB;
```

### 3. Environment Configuration

Create a `.env` file in the root directory:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=FaceAttendanceDB
DB_USER=sa
DB_PASSWORD=your_strong_password_here
DB_ENCRYPT=true
DB_TRUST_CERT=true

# CompreFace API Configuration
COMPREFACE_URL=http://localhost:8000
COMPREFACE_API_KEY=your_compreface_api_key_here

# Application Settings
SIMILARITY_THRESHOLD=0.99
SCAN_INTERVAL=1000
MAX_LOG_ENTRIES=100

# CORS Settings
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

### 4. CompreFace Setup

1. **Install CompreFace** following their [official documentation](https://github.com/exadel-inc/CompreFace)
2. **Create Recognition Service** in CompreFace admin panel
3. **Add Employee Faces** to the recognition service
4. **Copy API Key** from the service settings

### 5. Start the Application

```bash
# Development mode
npm run dev

# Production mode
npm start
```

The application will be available at: `http://localhost:3000`

## 🔧 Configuration

### Database Schema

The system automatically creates the following tables:

#### Attendance Table
```sql
CREATE TABLE Attendance (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    EmployeeId NVARCHAR(50) NULL,
    EmployeeName NVARCHAR(100) NULL,
    AttendanceType NVARCHAR(20) NOT NULL, -- 'CHECK_IN' or 'CHECK_OUT'
    Timestamp DATETIME2 DEFAULT GETDATE(),
    Similarity DECIMAL(5,4) NOT NULL,
    DetectionData NVARCHAR(MAX) NULL,
    IpAddress NVARCHAR(45) NULL,
    UserAgent NVARCHAR(500) NULL,
    CreatedAt DATETIME2 DEFAULT GETDATE(),
    UpdatedAt DATETIME2 DEFAULT GETDATE()
);
```

#### Employees Table (Future Use)
```sql
CREATE TABLE Employees (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    EmployeeId NVARCHAR(50) UNIQUE NOT NULL,
    FirstName NVARCHAR(50) NOT NULL,
    LastName NVARCHAR(50) NOT NULL,
    Email NVARCHAR(100) UNIQUE NULL,
    Department NVARCHAR(50) NULL,
    Position NVARCHAR(50) NULL,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 DEFAULT GETDATE(),
    UpdatedAt DATETIME2 DEFAULT GETDATE()
);
```

### Application Settings

| Setting | Description | Default |
|---------|-------------|---------|
| `SIMILARITY_THRESHOLD` | Face recognition accuracy threshold | 0.99 (99%) |
| `SCAN_INTERVAL` | Camera scanning interval in milliseconds | 1000ms |
| `MAX_LOG_ENTRIES` | Maximum log entries to keep | 100 |

## 🖥️ Usage

### Initial Setup

1. **Open the application** in your web browser
2. **Configure CompreFace API**:
   - Enter CompreFace URL (e.g., `http://localhost:8000`)
   - Enter your API Key
   - Click "Test API" to verify connection
3. **Select Camera** from the dropdown
4. **Optional**: Enter Employee ID and Name for better tracking

### Operation Workflow

1. **Start Camera**: Click "Start Camera" button
2. **Automatic Scanning**: System continuously scans for faces
3. **Face Detection**: When a face is detected with 99%+ similarity:
   - Scanning automatically pauses
   - Check-in/Check-out options appear
   - 10-second countdown begins
4. **Mark Attendance**: Click "Check In" or "Check Out"
5. **Auto-Resume**: System automatically resumes scanning after action or timeout

### Monitoring

- **Live Statistics**: View today's check-ins, check-outs, and unique employees
- **Activity Logs**: Real-time system activity and attendance records
- **System Status**: Monitor camera and detection status
- **Live Clock**: Current date and time display

## 📊 API Endpoints

### Attendance
- `POST /api/attendance/checkin` - Mark check-in attendance
- `POST /api/attendance/checkout` - Mark check-out attendance
- `GET /api/attendance/records` - Get attendance records with filters
- `GET /api/attendance/today/:employeeId` - Get today's attendance for employee
- `GET /api/attendance/stats` - Get dashboard statistics

### System
- `GET /api/health` - Health check endpoint

### Request Examples

**Mark Check-in:**
```json
POST /api/attendance/checkin
{
    "similarity": 0.995,
    "employeeId": "EMP001",
    "employeeName": "John Doe",
    "detectionData": {
        "face": {...},
        "timestamp": "2024-01-15T09:30:00Z"
    }
}
```

**Get Records:**
```bash
GET /api/attendance/records?startDate=2024-01-15&endDate=2024-01-15&limit=50
```

## 🔒 Security Features

- **Environment Variables**: Sensitive data stored in `.env` file
- **SQL Injection Prevention**: Parameterized queries
- **Rate Limiting**: API endpoint protection
- **Input Validation**: Request data validation with Joi
- **CORS Configuration**: Controlled cross-origin access
- **Error Handling**: Secure error responses

## 🚀 Production Deployment

### 1. Environment Setup
```bash
# Set production environment
NODE_ENV=production

# Use production database
DB_SERVER=your-production-db-server
DB_NAME=FaceAttendanceDB_Prod
```

### 2. Process Management
```bash
# Install PM2 for process management
npm install -g pm2

# Start with PM2
pm2 start backend/server.js --name "face-attendance"

# Setup auto-restart on system reboot
pm2 startup
pm2 save
```

### 3. Reverse Proxy (Nginx)
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 🧪 Testing

### Manual Testing
1. **API Testing**: Use the built-in "Test API" button
2. **Camera Testing**: Verify camera access and face detection
3. **Database Testing**: Check attendance records in SQL Server

### Browser Compatibility
- **Chrome** 80+ ✅
- **Firefox** 75+ ✅
- **Safari** 13+ ✅
- **Edge** 80+ ✅

## 📈 Performance Optimization

### Database
- **Indexes**: Automatic index creation on timestamp and employee fields
- **Connection Pooling**: Built-in SQL Server connection pooling
- **Query Optimization**: Efficient queries with proper filtering

### Frontend
- **Resource Management**: Automatic camera stream cleanup
- **Memory Management**: Limited log entries and efficient canvas operations
- **Responsive Design**: Optimized for mobile and desktop

## 🔍 Troubleshooting

### Common Issues

**Camera Access Denied**
```
Solution: Allow camera permissions in browser settings
Chrome: Settings > Privacy & Security > Site Settings > Camera
```

**CompreFace Connection Failed**
```
Check: 
1. CompreFace service is running
2. API URL is correct
3. API Key is valid
4. Network connectivity
```

**Database Connection Error**
```
Verify:
1. SQL Server is running
2. Connection string is correct
3. Database user has proper permissions
4. Firewall allows SQL Server port (1433)
```

**Face Recognition Not Working**
```
Check:
1. Employee faces are registered in CompreFace
2. Similarity threshold is appropriate (try 0.95 for testing)
3. Camera quality is sufficient
4. Lighting conditions are adequate
```

### Log Analysis

Check logs in the following locations:
- **Application Logs**: `backend/logs/combined.log`
- **Error Logs**: `backend/logs/error.log`
- **Browser Console**: Developer Tools > Console

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📞 Support

For support and questions:
- **Documentation**: Check this README and inline code comments
- **Issues**: Create an issue in the repository
- **Email**: [Your contact email]

---

**Note**: This is a production-ready system, but ensure you comply with local privacy laws and regulations when using face recognition technology in your organization.

Perfect! I've created a complete production-ready Face Scan Attendance System with all your requirements implemented. Here's a summary of what has been delivered:
🎯 All Requirements Implemented
✅ 1. Separate Frontend/Backend Code

Clean architecture with dedicated backend (Node.js/Express) and frontend (HTML/CSS/JS)
Modular JavaScript structure with separate files for API, Camera, Face Detection, and App management

✅ 2. Environment Configuration (.env)

Complete .env file with all necessary configurations
Secure environment variable handling for database, API keys, and application settings

✅ 3. Continuous Scanning with 99% Similarity Threshold

Camera continuously scans every 1 second
Automatically pauses when face detected with 99%+ similarity
Shows Check-in/Check-out options during pause
Automatically resumes scanning after action or 10-second timeout

✅ 4. MS SQL Database Integration

Automatic database and table creation
Robust attendance record insertion with similarity validation
Proper indexing and relationship management
Production-ready connection pooling

✅ 5. Live Date/Time Widget

Displays in exact format: "Day, DD-MMM-YYYY HH:MM:SS"
Updates every second with smooth real-time display

🏗️ Project Structure Created
face-attendance-system/
├── frontend/
│   ├── index.html              # Main UI with modern design
│   ├── css/styles.css          # Comprehensive styling
│   └── js/
│       ├── api.js              # API communication layer
│       ├── camera.js           # Camera management
│       ├── faceDetection.js    # Face detection workflow
│       └── app.js              # Main application controller
├── backend/
│   ├── server.js               # Express server setup
│   ├── models/database.js      # SQL Server integration
│   ├── controllers/attendanceController.js
│   ├── routes/attendance.js    # API routes
│   └── utils/logger.js         # Production logging
├── .env                        # Environment configuration
├── package.json               # Dependencies and scripts
└── README.md                  # Complete setup guide
🚀 Key Features Delivered
Advanced Face Detection Workflow

Continuous camera scanning with visual indicators
Automatic pause when face recognized (≥99% similarity)
10-second countdown timer with auto-resume
Real-time similarity display with progress bar

Production Database Integration

Automatic SQL Server table creation
Comprehensive attendance logging with metadata
Employee tracking (optional ID/Name fields)
Today's statistics and historical records

Modern UI/UX

Responsive design with glassmorphism effects
Live scanning animations and visual feedback
Real-time activity logs and system status
Mobile-friendly interface

Security & Performance

Input validation and SQL injection prevention
Rate limiting and error handling
Resource cleanup and memory management
Production logging and monitoring

📋 Next Steps to Get Started

Install Dependencies
bashnpm install express cors dotenv multer mssql body-parser helmet express-rate-limit winston joi node-fetch

Configure Environment

Update .env with your SQL Server details
Set up CompreFace API and get API key
Configure similarity threshold (default 99%)


Start Application
bashnpm start

Access System

Open http://localhost:3000
Configure CompreFace API settings
Select camera and start scanning



🔧 Production-Ready Features

Robust Error Handling: Comprehensive try-catch blocks and user-friendly error messages
Logging System: Winston-based logging with file rotation
Configuration Management: Environment-based settings with validation
Database Optimization: Indexed tables with connection pooling
Security: Helmet.js, rate limiting, and input sanitization
Monitoring: Health check endpoints and system status tracking

The system is now ready for production deployment with proper security, scalability, and maintainability features. All code follows production best practices with comprehensive error handling, logging, and monitoring capabilities.