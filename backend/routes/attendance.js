const express = require('express');
const router = express.Router();
const { markAttendance, getRecords, getTodayRecords, getDashboardStats } = require('../controllers/attendanceController');
const logger = require('../utils/logger');

// Middleware to log all requests
router.use((req, res, next) => {
  logger.info(`${req.method} ${req.originalUrl} - ${req.ip}`);
  next();
});

// POST /api/attendance/checkin - Mark check in attendance
router.post('/checkin', async (req, res) => {
  req.body.attendanceType = 'CHECK_IN';
  await markAttendance(req, res);
});

// POST /api/attendance/checkout - Mark check out attendance  
router.post('/checkout', async (req, res) => {
  req.body.attendanceType = 'CHECK_OUT';
  await markAttendance(req, res);
});

// GET /api/attendance/records - Get attendance records with filters
router.get('/records', getRecords);

// GET /api/attendance/today/:employeeId - Get today's attendance for specific employee
router.get('/today/:employeeId', getTodayRecords);

// GET /api/attendance/stats - Get dashboard statistics
router.get('/stats', getDashboardStats);

module.exports = router;