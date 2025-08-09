const { insertAttendanceRecord, getAttendanceRecords, getTodayAttendance } = require('../models/database');
const logger = require('../utils/logger');
const Joi = require('joi');

// Validation schemas
const checkInOutSchema = Joi.object({
  attendanceType: Joi.string().valid('CHECK_IN', 'CHECK_OUT').required(),
  similarity: Joi.number().min(0).max(1).required(),
  employeeId: Joi.string().allow(null, ''),
  employeeName: Joi.string().allow(null, ''),
  detectionData: Joi.object().optional()
});

const getRecordsSchema = Joi.object({
  employeeId: Joi.string().optional(),
  startDate: Joi.date().optional(),
  endDate: Joi.date().optional(),
  attendanceType: Joi.string().valid('CHECK_IN', 'CHECK_OUT').optional(),
  limit: Joi.number().integer().min(1).max(100).default(50),
  offset: Joi.number().integer().min(0).default(0)
});

// Helper function to get client info
function getClientInfo(req) {
  return {
    ipAddress: req.ip || req.connection.remoteAddress || req.socket.remoteAddress,
    userAgent: req.get('User-Agent') || 'Unknown'
  };
}

// Check In/Out Controller
async function markAttendance(req, res) {
  try {
    // Validate request body
    const { error, value } = checkInOutSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid request data',
        errors: error.details.map(detail => detail.message)
      });
    }

    const { attendanceType, similarity, employeeId, employeeName, detectionData } = value;
    const clientInfo = getClientInfo(req);

    // Check if similarity meets threshold
    const threshold = parseFloat(process.env.SIMILARITY_THRESHOLD) || 0.99;
    if (similarity < threshold) {
      return res.status(400).json({
        success: false,
        message: `Face similarity (${(similarity * 100).toFixed(2)}%) below required threshold (${(threshold * 100).toFixed(2)}%)`,
        similarity: similarity,
        threshold: threshold
      });
    }

    // For production, you might want to add additional validation
    // like checking if employee exists, preventing duplicate check-ins, etc.
    
    // Insert attendance record
    const attendanceData = {
      attendanceType,
      similarity,
      employeeId: employeeId || null,
      employeeName: employeeName || null,
      detectionData: detectionData || {},
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent
    };

    const recordId = await insertAttendanceRecord(attendanceData);

    logger.info(`Attendance marked: ${attendanceType} for ${employeeName || employeeId || 'Unknown'} with similarity ${(similarity * 100).toFixed(2)}%`);

    // Get today's attendance for this employee (if employeeId is provided)
    let todayAttendance = [];
    if (employeeId) {
      todayAttendance = await getTodayAttendance(employeeId);
    }

    res.json({
      success: true,
      message: `${attendanceType.replace('_', ' ')} recorded successfully`,
      data: {
        recordId,
        attendanceType,
        timestamp: new Date().toISOString(),
        similarity: similarity,
        employeeId: employeeId,
        employeeName: employeeName,
        todayAttendance: todayAttendance
      }
    });

  } catch (error) {
    logger.error('Error marking attendance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record attendance',
      timestamp: new Date().toISOString()
    });
  }
}

// Get Attendance Records Controller
async function getRecords(req, res) {
  try {
    // Validate query parameters
    const { error, value } = getRecordsSchema.validate(req.query);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid query parameters',
        errors: error.details.map(detail => detail.message)
      });
    }

    const filters = value;

    // Get attendance records
    const records = await getAttendanceRecords(filters);

    logger.info(`Retrieved ${records.length} attendance records`);

    res.json({
      success: true,
      message: 'Attendance records retrieved successfully',
      data: {
        records,
        count: records.length,
        filters: filters
      }
    });

  } catch (error) {
    logger.error('Error retrieving attendance records:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve attendance records',
      timestamp: new Date().toISOString()
    });
  }
}

// Get Today's Attendance Controller
async function getTodayRecords(req, res) {
  try {
    const { employeeId } = req.params;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID is required'
      });
    }

    const todayAttendance = await getTodayAttendance(employeeId);

    res.json({
      success: true,
      message: 'Today\'s attendance retrieved successfully',
      data: {
        employeeId,
        date: new Date().toISOString().split('T')[0],
        attendance: todayAttendance
      }
    });

  } catch (error) {
    logger.error('Error retrieving today\'s attendance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve today\'s attendance',
      timestamp: new Date().toISOString()
    });
  }
}

// Get Dashboard Stats Controller
async function getDashboardStats(req, res) {
  try {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    // Get today's records
    const todayRecords = await getAttendanceRecords({
      startDate: startOfDay,
      endDate: endOfDay,
      limit: 1000 // Get all for stats
    });

    // Calculate stats
    const checkIns = todayRecords.filter(record => record.AttendanceType === 'CHECK_IN').length;
    const checkOuts = todayRecords.filter(record => record.AttendanceType === 'CHECK_OUT').length;
    const totalAttendance = todayRecords.length;
    const uniqueEmployees = new Set(todayRecords.map(record => record.EmployeeId).filter(id => id)).size;

    res.json({
      success: true,
      message: 'Dashboard stats retrieved successfully',
      data: {
        today: {
          date: new Date().toISOString().split('T')[0],
          checkIns,
          checkOuts,
          totalAttendance,
          uniqueEmployees
        },
        recentActivity: todayRecords.slice(0, 10) // Last 10 records
      }
    });

  } catch (error) {
    logger.error('Error retrieving dashboard stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve dashboard stats',
      timestamp: new Date().toISOString()
    });
  }
}

module.exports = {
  markAttendance,
  getRecords,
  getTodayRecords,
  getDashboardStats
};