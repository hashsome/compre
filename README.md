# Face Scan Attendance System - Production Ready

## Project Structure
```
face-attendance-system/
├── frontend/
│   ├── index.html
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   ├── app.js
│   │   ├── camera.js
│   │   ├── faceDetection.js
│   │   └── api.js
│   └── assets/
│       └── (images, icons if needed)
├── backend/
│   ├── server.js
│   ├── routes/
│   │   └── attendance.js
│   ├── controllers/
│   │   └── attendanceController.js
│   ├── models/
│   │   └── database.js
│   ├── middleware/
│   │   └── auth.js
│   └── config/
│       └── database.js
├── .env
├── package.json
└── README.md
```

## Installation Instructions

### Prerequisites
- Node.js (v16 or higher)
- SQL Server instance
- CompreFace API running

### Setup Steps

1. **Clone and Install Dependencies**
```bash
npm install express cors dotenv multer mssql body-parser
```

2. **Environment Configuration**
Create `.env` file with your configuration

3. **Database Setup**
- Ensure SQL Server is running
- Database and table will be created automatically

4. **Start the Application**
```bash
# Development
npm start

# Production
npm run prod
```

### API Endpoints

- `GET /api/health` - Health check
- `POST /api/attendance/checkin` - Check in attendance  
- `POST /api/attendance/checkout` - Check out attendance
- `GET /api/attendance/records` - Get attendance records

### Features Implemented

✅ Separate Frontend and Backend  
✅ Environment configuration (.env)  
✅ Continuous camera scanning with 99% similarity threshold  
✅ Automatic scan pause on face detection  
✅ SQL Server database integration  
✅ Live date/time widget  
✅ Production-ready error handling  
✅ RESTful API design  

### Security Features

- Environment variables for sensitive data
- Input validation and sanitization
- Error handling and logging
- CORS configuration
- SQL injection prevention