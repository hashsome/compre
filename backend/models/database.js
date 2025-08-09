const sql = require('mssql');
const logger = require('../utils/logger');

// Database configuration
const dbConfig = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_NAME || 'FaceAttendanceDB',
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT === 'true',
    enableArithAbort: true,
    connectionTimeout: 30000,
    requestTimeout: 30000
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

let poolPromise;

// Initialize database connection
async function initializeDatabase() {
  try {
    logger.info('Initializing database connection...');
    
    // Create connection pool
    poolPromise = new sql.ConnectionPool(dbConfig);
    await poolPromise.connect();
    
    logger.info('Database connected successfully');
    
    // Create database if it doesn't exist
    await createDatabaseIfNotExists();
    
    // Create tables if they don't exist
    await createTables();
    
    logger.info('Database initialization completed');
    
  } catch (error) {
    logger.error('Database initialization failed:', error);
    throw error;
  }
}

// Create database if it doesn't exist
async function createDatabaseIfNotExists() {
  try {
    const masterConfig = { ...dbConfig, database: 'master' };
    const masterPool = new sql.ConnectionPool(masterConfig);
    await masterPool.connect();
    
    const checkDbQuery = `
      IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = '${dbConfig.database}')
      BEGIN
        CREATE DATABASE [${dbConfig.database}]
      END
    `;
    
    await masterPool.request().query(checkDbQuery);
    await masterPool.close();
    
    logger.info(`Database ${dbConfig.database} ensured to exist`);
    
  } catch (error) {
    logger.error('Error creating database:', error);
    // Continue if database creation fails (might already exist or permissions)
  }
}

// Create necessary tables
async function createTables() {
  try {
    const pool = await getPool();
    
    // Create Attendance table
    const createAttendanceTable = `
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Attendance' AND xtype='U')
      BEGIN
        CREATE TABLE Attendance (
          Id INT IDENTITY(1,1) PRIMARY KEY,
          EmployeeId NVARCHAR(50) NULL,
          EmployeeName NVARCHAR(100) NULL,
          AttendanceType NVARCHAR(20) NOT NULL CHECK (AttendanceType IN ('CHECK_IN', 'CHECK_OUT')),
          Timestamp DATETIME2 DEFAULT GETDATE(),
          Similarity DECIMAL(5,4) NOT NULL,
          DetectionData NVARCHAR(MAX) NULL,
          IpAddress NVARCHAR(45) NULL,
          UserAgent NVARCHAR(500) NULL,
          CreatedAt DATETIME2 DEFAULT GETDATE(),
          UpdatedAt DATETIME2 DEFAULT GETDATE()
        )
      END
    `;
    
    await pool.request().query(createAttendanceTable);
    
    // Create Employees table for future use
    const createEmployeesTable = `
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Employees' AND xtype='U')
      BEGIN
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
        )
      END
    `;
    
    await pool.request().query(createEmployeesTable);
    
    // Create indexes for better performance
    const createIndexes = `
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Attendance_Timestamp')
      BEGIN
        CREATE INDEX IX_Attendance_Timestamp ON Attendance (Timestamp DESC)
      END
      
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Attendance_EmployeeId')
      BEGIN
        CREATE INDEX IX_Attendance_EmployeeId ON Attendance (EmployeeId)
      END
      
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Attendance_Type')
      BEGIN
        CREATE INDEX IX_Attendance_Type ON Attendance (AttendanceType)
      END
    `;
    
    await pool.request().query(createIndexes);
    
    logger.info('Database tables created successfully');
    
  } catch (error) {
    logger.error('Error creating tables:', error);
    throw error;
  }
}

// Get database connection pool
function getPool() {
  if (!poolPromise) {
    throw new Error('Database not initialized');
  }
  return poolPromise;
}

// Insert attendance record
async function insertAttendanceRecord(data) {
  try {
    const pool = await getPool();
    
    const query = `
      INSERT INTO Attendance (EmployeeId, EmployeeName, AttendanceType, Similarity, DetectionData, IpAddress, UserAgent)
      VALUES (@employeeId, @employeeName, @attendanceType, @similarity, @detectionData, @ipAddress, @userAgent);
      
      SELECT SCOPE_IDENTITY() as Id;
    `;
    
    const request = pool.request();
    request.input('employeeId', sql.NVarChar(50), data.employeeId || null);
    request.input('employeeName', sql.NVarChar(100), data.employeeName || null);
    request.input('attendanceType', sql.NVarChar(20), data.attendanceType);
    request.input('similarity', sql.Decimal(5,4), data.similarity);
    request.input('detectionData', sql.NVarChar(sql.MAX), JSON.stringify(data.detectionData || {}));
    request.input('ipAddress', sql.NVarChar(45), data.ipAddress || null);
    request.input('userAgent', sql.NVarChar(500), data.userAgent || null);
    
    const result = await request.query(query);
    
    logger.info(`Attendance record inserted with ID: ${result.recordset[0].Id}`);
    return result.recordset[0].Id;
    
  } catch (error) {
    logger.error('Error inserting attendance record:', error);
    throw error;
  }
}

// Get attendance records
async function getAttendanceRecords(filters = {}) {
  try {
    const pool = await getPool();
    
    let query = `
      SELECT 
        Id,
        EmployeeId,
        EmployeeName,
        AttendanceType,
        Timestamp,
        Similarity,
        IpAddress,
        CreatedAt
      FROM Attendance
      WHERE 1=1
    `;
    
    const request = pool.request();
    
    // Add filters
    if (filters.employeeId) {
      query += ' AND EmployeeId = @employeeId';
      request.input('employeeId', sql.NVarChar(50), filters.employeeId);
    }
    
    if (filters.startDate) {
      query += ' AND Timestamp >= @startDate';
      request.input('startDate', sql.DateTime2, filters.startDate);
    }
    
    if (filters.endDate) {
      query += ' AND Timestamp <= @endDate';
      request.input('endDate', sql.DateTime2, filters.endDate);
    }
    
    if (filters.attendanceType) {
      query += ' AND AttendanceType = @attendanceType';
      request.input('attendanceType', sql.NVarChar(20), filters.attendanceType);
    }
    
    // Add pagination
    const limit = filters.limit || 50;
    const offset = filters.offset || 0;
    
    query += ` ORDER BY Timestamp DESC OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY`;
    
    const result = await request.query(query);
    return result.recordset;
    
  } catch (error) {
    logger.error('Error fetching attendance records:', error);
    throw error;
  }
}

// Get today's attendance for an employee
async function getTodayAttendance(employeeId) {
  try {
    const pool = await getPool();
    
    const query = `
      SELECT 
        AttendanceType,
        Timestamp,
        Similarity
      FROM Attendance 
      WHERE EmployeeId = @employeeId 
        AND CAST(Timestamp AS DATE) = CAST(GETDATE() AS DATE)
      ORDER BY Timestamp DESC
    `;
    
    const request = pool.request();
    request.input('employeeId', sql.NVarChar(50), employeeId);
    
    const result = await request.query(query);
    return result.recordset;
    
  } catch (error) {
    logger.error('Error fetching today\'s attendance:', error);
    throw error;
  }
}

// Close database connection
async function closeDatabase() {
  try {
    if (poolPromise) {
      await poolPromise.close();
      logger.info('Database connection closed');
    }
  } catch (error) {
    logger.error('Error closing database:', error);
  }
}

module.exports = {
  initializeDatabase,
  getPool,
  insertAttendanceRecord,
  getAttendanceRecords,
  getTodayAttendance,
  closeDatabase
};