const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

module.exports = (db, backupService) => {
  // Create a new backup
  router.post('/backup', async (req, res) => {
    try {
      const { type = 'database' } = req.body;
      let result;

      switch (type) {
        case 'sql':
          result = await backupService.exportToSQL();
          break;
        case 'json':
          result = await backupService.exportToJSON();
          break;
        case 'database':
        default:
          result = await backupService.createFullBackup();
          break;
      }

      res.json({ 
        success: true, 
        backup: result,
        message: `${type} backup created successfully`
      });
    } catch (error) {
      console.error('Backup error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });

  // List all backups
  router.get('/backups', async (req, res) => {
    try {
      const backups = await backupService.listBackups();
      res.json({ 
        success: true, 
        backups,
        count: backups.length
      });
    } catch (error) {
      console.error('List backups error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });

  // Download a backup
  router.get('/download/:filename', async (req, res) => {
    try {
      const { filename } = req.params;
      const filepath = path.join(backupService.backupDir, filename);

      if (!fs.existsSync(filepath)) {
        return res.status(404).json({ 
          success: false, 
          error: 'Backup file not found' 
        });
      }

      res.download(filepath, filename);
    } catch (error) {
      console.error('Download backup error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });

  // Delete a backup
  router.delete('/:filename', async (req, res) => {
    try {
      const { filename } = req.params;
      const result = await backupService.deleteBackup(filename);
      res.json(result);
    } catch (error) {
      console.error('Delete backup error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });

  // Restore from backup
  router.post('/restore/:filename', async (req, res) => {
    try {
      const { filename } = req.params;
      const result = await backupService.restoreFromBackup(filename);
      res.json(result);
    } catch (error) {
      console.error('Restore backup error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });

  // Export specific data
  router.post('/export', async (req, res) => {
    try {
      const { format = 'csv', data = 'loans', filters = {} } = req.body;
      
      let query = '';
      let params = [];

      // Build query based on requested data
      switch (data) {
        case 'loans':
          query = `
            SELECT l.*, u.username as createdByUsername, um.username as modifiedByUsername
            FROM loans l
            LEFT JOIN users u ON l.createdBy = u.id
            LEFT JOIN users um ON l.modifiedBy = um.id
            WHERE 1=1
          `;
          
          // Apply filters
          if (filters.state) {
            query += ' AND l.state = ?';
            params.push(filters.state);
          }
          if (filters.isPaid !== undefined) {
            query += ' AND l.isPaid = ?';
            params.push(filters.isPaid ? 1 : 0);
          }
          if (filters.dateFrom) {
            query += ' AND l.loanDate >= ?';
            params.push(filters.dateFrom);
          }
          if (filters.dateTo) {
            query += ' AND l.loanDate <= ?';
            params.push(filters.dateTo);
          }
          break;

        case 'users':
          if (req.session.userRole !== 'admin') {
            return res.status(403).json({ 
              success: false, 
              error: 'Unauthorized' 
            });
          }
          query = 'SELECT id, username, email, firstName, lastName, role, createdAt, lastLogin FROM users';
          break;

        case 'audit':
          if (req.session.userRole !== 'admin') {
            return res.status(403).json({ 
              success: false, 
              error: 'Unauthorized' 
            });
          }
          query = `
            SELECT al.*, u.username
            FROM audit_logs al
            LEFT JOIN users u ON al.userId = u.id
            ORDER BY al.timestamp DESC
            LIMIT 1000
          `;
          break;

        default:
          return res.status(400).json({ 
            success: false, 
            error: 'Invalid data type' 
          });
      }

      const rows = await db.all(query, params);

      if (format === 'csv') {
        // Convert to CSV
        const csvContent = convertToCSV(rows);
        const filename = `${data}_export_${new Date().toISOString().split('T')[0]}.csv`;
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(csvContent);
      } else if (format === 'json') {
        const filename = `${data}_export_${new Date().toISOString().split('T')[0]}.json`;
        
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.json({
          exportDate: new Date().toISOString(),
          data: data,
          filters: filters,
          count: rows.length,
          rows: rows
        });
      } else {
        res.status(400).json({ 
          success: false, 
          error: 'Invalid format' 
        });
      }
    } catch (error) {
      console.error('Export error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });

  return router;
};

// Helper function to convert data to CSV
function convertToCSV(data) {
  if (!data || data.length === 0) return '';

  const headers = Object.keys(data[0]);
  const csvHeaders = headers.join(',');
  
  const csvRows = data.map(row => {
    return headers.map(header => {
      const value = row[header];
      // Escape quotes and wrap in quotes if contains comma, newline, or quotes
      if (value === null || value === undefined) return '';
      const stringValue = String(value);
      if (stringValue.includes(',') || stringValue.includes('\n') || stringValue.includes('"')) {
        return `"${stringValue.replace(/"/g, '""')}"`;
      }
      return stringValue;
    }).join(',');
  });

  return [csvHeaders, ...csvRows].join('\n');
}