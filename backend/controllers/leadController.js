const Lead = require('../models/lead');
const User = require('../models/user');
const mailEvents = require('../utils/mailEvents');
const nextLeadId = require('../utils/nextLeadId');
const ExcelJS = require('exceljs');
const { Readable } = require('stream');
const createLead = async (req, res) => {
  try {
    const { customerName, phone, email, location, notes } = req.body;

    const leadId = await nextLeadId();

    const lead = await Lead.create({
      leadId,
      customerName,
      phone,
      email,
      location,
      notes,
      createdBy: req.user._id,
    });

    res.status(201).json(lead);
  } catch (error) {
    console.error('createLead error:', error.message);
    res.status(500).json({ message: error.message });
  }
};
// GET /api/leads (CRM apne banaye leads dekhe)
const getMyLeads = async (req, res) => {
  try {
    const leads = await Lead.find({ createdBy: req.user._id })
      .populate('assignedTo', 'name email')
      .populate('caseId', 'caseNumber status')
      .populate('assignmentHistory.sto', 'name')
      .sort({ createdAt: -1 });
    res.json(leads);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/leads/all (Admin — sab leads dekhe)
const getAllLeads = async (req, res) => {
  try {
    const leads = await Lead.find()
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('caseId', 'caseNumber status')
      .sort({ createdAt: -1 });
    res.json(leads);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/leads/sto-users (CRM ke liye — assign karne ke liye STO list)
const getStoUsers = async (req, res) => {
  try {
    const stoUsers = await User.find({ role: 'sto', isActive: true }).select('name email');
    res.json(stoUsers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/leads/:id/assign (assign ya reassign)
const assignLead = async (req, res) => {
  try {
    const { assignedTo } = req.body;
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ message: 'Lead not found' });

    if (lead.status === 'visited') {
      return res.status(400).json({ message: 'Site visit is already done, cannot reassign' });
    }
    if (lead.assignedTo && lead.assignedTo.toString() === assignedTo) {
      return res.status(400).json({ message: 'Already assigned to this STO' });
    }

    const sto = await User.findOne({ _id: assignedTo, role: 'sto', isActive: true });
    if (!sto) return res.status(400).json({ message: 'Selected STO not found' });

    lead.assignmentHistory.push({ sto: sto._id, assignedBy: req.user._id, at: new Date() });
    lead.assignedTo = sto._id;
    lead.status = 'assigned';
    lead.assignedAt = new Date();
    lead.viewedAt = null;
    await lead.save();
console.log('assignLead: sending mail to', sto.email);
mailEvents.leadAssigned({ lead, sto, by: req.user });
    res.json(lead);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/leads/assigned-to-me (STO)
const getMyAssignedLeads = async (req, res) => {
  try {
    await Lead.updateMany(
      { assignedTo: req.user._id, status: 'assigned', viewedAt: null },
      { viewedAt: new Date() }
    );

const leads = await Lead.find({ assignedTo: req.user._id, status: 'assigned' })
  .populate('createdBy', 'name')
  .populate('assignmentHistory.sto', 'name')
  .populate('editHistory.by', 'name')
  .sort({ assignedAt: -1 });
    res.json(leads);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/leads/:id (CRM apne lead ki details edit kare)
const updateLead = async (req, res) => {
  try {
    const { customerName, phone, email, location, notes } = req.body;
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ message: 'Lead not found' });

    if (lead.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only edit your own leads' });
    }

    lead.customerName = customerName ?? lead.customerName;
    lead.phone = phone ?? lead.phone;
    lead.email = email ?? lead.email;
    lead.location = location ?? lead.location;
    lead.notes = notes ?? lead.notes;
    await lead.save();

    res.json(lead);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// PUT /api/leads/:id/sto-update
const updateLeadBySto = async (req, res) => {
  try {
    const { customerName, phone, email, location } = req.body;
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ message: 'Lead not found' });

    if (!lead.assignedTo || lead.assignedTo.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'This lead is not assigned to you' });
    }
    if (lead.status === 'visited') {
      return res.status(400).json({ message: 'Visit already submitted, details are locked' });
    }

    const incoming = { customerName, phone, email, location };
    const changes = [];
    Object.entries(incoming).forEach(([key, value]) => {
      if (value !== undefined && String(value) !== String(lead[key] ?? '')) {
        changes.push(`${key}: "${lead[key] ?? ''}" → "${value}"`);
        lead[key] = value;
      }
    });

    if (changes.length > 0) {
      lead.editHistory.push({
        by: req.user._id,
        role: req.user.role,
        changes: changes.join('; '),
        at: new Date(),
      });
      await lead.save();
    }

    const populated = await Lead.findById(lead._id)
      .populate('createdBy', 'name')
      .populate('assignmentHistory.sto', 'name')
      .populate('editHistory.by', 'name');
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// -------------------- EXCEL BULK LEAD IMPORT --------------------
const normalizeHeader = (value) => String(value ?? '')
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

const cellToText = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if (value.text) return String(value.text).trim();
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || '').join('').trim();
    if (value.result !== undefined) return String(value.result).trim();
    if (value.hyperlink) return String(value.text || value.hyperlink).trim();
    if (value instanceof Date) return value.toISOString().slice(0, 10);
  }
  return String(value).trim();
};

const normalizePhone = (value) => String(value || '').replace(/\D/g, '');

const readLeadRowsFromUpload = async (file) => {
  if (!file) {
    const error = new Error('Please select an Excel or CSV file.');
    error.statusCode = 400;
    throw error;
  }

  const extension = (file.originalname || '').split('.').pop().toLowerCase();
  const workbook = new ExcelJS.Workbook();

  if (extension === 'csv') {
    await workbook.csv.read(Readable.from([file.buffer]));
  } else if (extension === 'xlsx') {
    await workbook.xlsx.load(file.buffer);
  } else {
    const error = new Error('Only .xlsx and .csv files are supported.');
    error.statusCode = 400;
    throw error;
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount < 2) {
    const error = new Error('The uploaded file is empty or has no data rows.');
    error.statusCode = 400;
    throw error;
  }

  const headerRow = worksheet.getRow(1);
  const headerMap = {};
  headerRow.eachCell((cell, columnNumber) => {
    const header = normalizeHeader(cellToText(cell.value));
    if (header) headerMap[header] = columnNumber;
  });

  const aliases = {
    customerName: ['customername', 'name', 'customer', 'clientname', 'client'],
    phone: ['phone', 'phonenumber', 'mobile', 'mobilenumber', 'contact', 'contactnumber'],
    email: ['email', 'emailaddress'],
    location: ['location', 'address', 'siteaddress', 'city', 'customeraddress'],
    notes: ['notes', 'note', 'remarks', 'description'],
  };
  const columns = {};
  Object.entries(aliases).forEach(([field, possibleHeaders]) => {
    const matchedHeader = possibleHeaders.find((header) => headerMap[header]);
    if (matchedHeader) columns[field] = headerMap[matchedHeader];
  });

  const missingHeaders = ['customerName', 'phone', 'location'].filter((field) => !columns[field]);
  if (missingHeaders.length) {
    const error = new Error(`Missing required column(s): ${missingHeaders.join(', ')}. Required headers: Customer Name, Phone, Location.`);
    error.statusCode = 400;
    throw error;
  }

  const rows = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const record = {
      rowNumber,
      customerName: cellToText(row.getCell(columns.customerName).value),
      phone: cellToText(row.getCell(columns.phone).value),
      email: columns.email ? cellToText(row.getCell(columns.email).value) : '',
      location: cellToText(row.getCell(columns.location).value),
      notes: columns.notes ? cellToText(row.getCell(columns.notes).value) : '',
    };
    if (Object.values(record).some((value) => String(value ?? '').trim() !== '')) rows.push(record);
  });

  return rows;
};

const classifyLeadRows = async (rows) => {
  // Compare normalized numbers so values such as +91 98765-43210 match 919876543210.
  const existingLeads = await Lead.find({}, { phone: 1 }).lean();
  const existingPhones = new Set(existingLeads.map((lead) => normalizePhone(lead.phone)).filter(Boolean));
  const seenInFile = new Set();

  return rows.map((row) => {
    const phoneDigits = normalizePhone(row.phone);
    let status = 'valid';
    let reason = '';

    if (!row.customerName || !row.phone || !row.location) {
      status = 'invalid';
      reason = 'Customer Name, Phone and Location are required';
    } else if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      status = 'invalid';
      reason = 'Phone number must contain 7 to 15 digits';
    } else if (existingPhones.has(phoneDigits) || seenInFile.has(phoneDigits)) {
      status = 'duplicate';
      reason = 'Phone number already exists';
    }

    if (phoneDigits && status === 'valid') seenInFile.add(phoneDigits);
    return { ...row, status, reason };
  });
};

const getLeadImportSummary = (rows) => ({
  total: rows.length,
  valid: rows.filter((row) => row.status === 'valid').length,
  duplicates: rows.filter((row) => row.status === 'duplicate').length,
  invalid: rows.filter((row) => row.status === 'invalid').length,
});

// POST /api/leads/bulk-import/preview
const previewLeadsExcel = async (req, res) => {
  try {
    const rows = await readLeadRowsFromUpload(req.file);
    const classifiedRows = await classifyLeadRows(rows);
    res.json({ summary: getLeadImportSummary(classifiedRows), rows: classifiedRows });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Unable to preview Excel file.' });
  }
};

// POST /api/leads/bulk-import
const bulkImportLeads = async (req, res) => {
  try {
    const rows = await readLeadRowsFromUpload(req.file);
    const classifiedRows = await classifyLeadRows(rows);
    const created = [];
    const failedRows = [];
    const duplicates = classifiedRows.filter((row) => row.status === 'duplicate');

    for (const row of classifiedRows) {
      if (row.status !== 'valid') {
        if (row.status === 'invalid') failedRows.push({ rowNumber: row.rowNumber, reason: row.reason });
        continue;
      }

      try {
        // Use the SAME Lead ID generator as manual CRM lead creation.
        // This prevents the bulk-import path from using a separate counter
        // sequence and keeps IDs unique/consistent across both workflows.
        const leadId = await nextLeadId();
        const lead = await Lead.create({
          leadId,
          customerName: row.customerName,
          phone: row.phone,
          email: row.email || undefined,
          location: row.location,
          notes: row.notes || undefined,
          createdBy: req.user._id,
          status: 'unassigned',
        });
        created.push({ rowNumber: row.rowNumber, leadId: lead.leadId, customerName: lead.customerName });
      } catch (error) {
        console.error(`bulkImportLeads row ${row.rowNumber} failed:`, error);
        failedRows.push({ rowNumber: row.rowNumber, customerName: row.customerName, phone: row.phone, reason: error.message || 'Failed to create lead' });
      }
    }

    res.status(201).json({
      message: 'Excel import processed.',
      imported: created.length,
      duplicates: duplicates.length,
      failed: failedRows.length,
      created,
      duplicateRows: duplicates.map((row) => ({ rowNumber: row.rowNumber, phone: row.phone, reason: row.reason })),
      failedRows,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Excel import failed.' });
  }
};

module.exports = {
  createLead,
  getMyLeads,
  getAllLeads,
  getStoUsers,
  assignLead,
  getMyAssignedLeads,
  updateLead,
  updateLeadBySto,
  previewLeadsExcel,
  bulkImportLeads,
};
 