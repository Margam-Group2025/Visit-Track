const express = require('express');
const router = express.Router();
const {
  createLead, getMyLeads, getAllLeads, getStoUsers, assignLead, getMyAssignedLeads, updateLead, updateLeadBySto, previewLeadsExcel, bulkImportLeads
} = require('../controllers/leadController');
const { verifyToken, checkRole } = require('../middleware/authMiddleware');
const multer = require('multer');
const uploadLeadSheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const extension = (file.originalname || '').split('.').pop().toLowerCase();
    if (['xlsx', 'csv'].includes(extension)) return cb(null, true);
    cb(new Error('Only .xlsx and .csv files are allowed.'));
  },
});


router.post('/', verifyToken, checkRole('crm'), createLead);
router.post('/bulk-import/preview', verifyToken, checkRole('crm'), uploadLeadSheet.single('file'), previewLeadsExcel);
router.post('/bulk-import', verifyToken, checkRole('crm'), uploadLeadSheet.single('file'), bulkImportLeads);
router.get('/', verifyToken, checkRole('crm'), getMyLeads);
router.get('/all', verifyToken, checkRole('admin'), getAllLeads);
router.get('/sto-users', verifyToken, checkRole('crm'), getStoUsers);
router.get('/assigned-to-me', verifyToken, checkRole('sto'), getMyAssignedLeads);
router.put('/:id/assign', verifyToken, checkRole('crm'), assignLead);
router.put('/:id', verifyToken, checkRole('crm'), updateLead);
router.put('/:id/sto-update', verifyToken, checkRole('sto'), updateLeadBySto);

module.exports = router;