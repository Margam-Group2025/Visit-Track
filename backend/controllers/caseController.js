const User = require('../models/user');
const Case = require('../models/case');
const Lead = require('../models/lead');
const logActivity = require('../utils/logActivity');
const mailEvents = require('../utils/mailEvents');
const cloudinary = require('../config/cloudinary');
const { generateAgreementPdf } = require('../utils/agreementPdf');
const fs = require('fs');
const path = require('path');

const AGREEMENT_PDF_PATH = path.join(
  __dirname,
  '..',
  'templates',
  'Bricknbath_Agreement.pdf'
);

const createCase = async (req, res) => {
  try {
    const { siteName, siteAddress, data, leadId, assignedTechnical } = req.body;
    const parsedData = typeof data === 'string' ? JSON.parse(data) : data || {};

    if (!assignedTechnical) {
      return res.status(400).json({ message: 'Please select a Technical team member' });
    }
    const techUser = await User.findOne({ _id: assignedTechnical, role: 'technical', isActive: true });
    if (!techUser) {
      return res.status(400).json({ message: 'Selected Technical member not found' });
    }

    const lastCase = await Case.findOne().sort({ createdAt: -1 }).select('caseNumber');
    const lastNum = lastCase ? parseInt(lastCase.caseNumber.split('-').pop(), 10) || 0 : 0;
    const caseNumber = `SV-${new Date().getFullYear()}-${String(lastNum + 1).padStart(4, '0')}`;

    const files = (req.files || []).map((f) => ({ fileName: f.originalname, fileUrl: f.path }));

    const newCase = await Case.create({
      caseNumber,
      siteName,
      siteAddress,
      leadId: leadId || null,
      assignedTechnical: techUser._id,
      status: 'technical_pending',
      stoForm: { submittedBy: req.user._id, data: parsedData, files, submittedAt: new Date() },
      activityLog: [
        {
          action: 'sto_submitted',
          label: `STO submitted site visit report and assigned to ${techUser.name}`,
          by: req.user._id,
          role: 'sto',
          at: new Date(),
        },
      ],
    });

    if (leadId) {
      const lead = await Lead.findByIdAndUpdate(
        leadId,
        { status: 'visited', caseId: newCase._id, visitedAt: new Date() },
        { returnDocument: 'after' }
      );
      if (lead) {
        newCase.leadCode = lead.leadId;
        await newCase.save();
      }
    }
    mailEvents.stoSubmitted({ c: newCase, tech: techUser });
    res.status(201).json(newCase);
  } catch (error) {
    console.error('createCase error:', error);
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases
const getCases = async (req, res) => {
  try {
    const cases = await Case.find().sort({ createdAt: -1 });
    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/technical-pending
const getTechnicalPendingCases = async (req, res) => {
  try {
    const cases = await Case.find({
      status: 'technical_pending',
      $or: [
        { assignedTechnical: req.user._id },
        { assignedTechnical: null },
      ],
    })
      .populate('stoForm.submittedBy', 'name email')
      .populate('assignedTechnical', 'name email')
      .populate(leadPopulate)
      .sort({ createdAt: -1 });

    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/:id
const getCaseById = async (req, res) => {
  try {
    const singleCase = await Case.findById(req.params.id)
      .populate('stoForm.submittedBy', 'name email');

    if (!singleCase) {
      return res.status(404).json({ message: 'Case not found' });
    }

    res.json(singleCase);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/technical-review
const submitTechnicalReview = async (req, res) => {
  try {
    const { data } = req.body;
    const parsedData =
      typeof data === 'string' ? JSON.parse(data) : data;

    const singleCase = await Case.findById(req.params.id);

    if (!singleCase) {
      return res.status(404).json({ message: 'Case not found' });
    }

    // Only assigned Technical member can review
    if (
      singleCase.assignedTechnical &&
      singleCase.assignedTechnical.toString() !==
        req.user._id.toString()
    ) {
      return res.status(403).json({
        message: 'This case is assigned to another Technical member',
      });
    }

    const files = (req.files || []).map((f) => ({
      fileName: f.originalname,
      fileUrl: f.path,
    }));

    singleCase.technicalForm = {
      reviewedBy: req.user._id,
      approved: true,
      data: parsedData,
      files,
      submittedAt: new Date(),
    };

    logActivity(
      singleCase,
      req.user,
      'technical_submitted',
      'Technical review approved and sent to Operation'
    );

    singleCase.status = 'operation_pending';
  
    await singleCase.save();
    mailEvents.technicalApproved({ c: singleCase, tech: req.user });
    res.json(singleCase);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/operation-pending
const getOperationPendingCases = async (req, res) => {
  try {
    const cases = await Case.find({ status: 'operation_pending' })
      .populate('stoForm.submittedBy', 'name email')
      .populate('technicalForm.reviewedBy', 'name email')
      .populate(leadPopulate)
      .sort({ createdAt: -1 });

    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/operation-review
const submitOperationReview = async (req, res) => {
  try {
    const { data } = req.body;
    const parsedData =
      typeof data === 'string' ? JSON.parse(data) : data;

    const singleCase = await Case.findById(req.params.id);

    if (!singleCase) {
      return res.status(404).json({ message: 'Case not found' });
    }

    const quotationFileUpload = req.files?.quotationFile?.[0];

    const generalFiles = (req.files?.files || []).map((f) => ({
      fileName: f.originalname,
      fileUrl: f.path,
    }));

    if (!quotationFileUpload) {
      return res.status(400).json({
        message: 'Quotation file is required',
      });
    }

    singleCase.operationForm = {
      preparedBy: req.user._id,
      data: parsedData,
      quotationFile: {
        fileName: quotationFileUpload.originalname,
        fileUrl: quotationFileUpload.path,
      },
      files: generalFiles,
      submittedAt: new Date(),
    };

    logActivity(
      singleCase,
      req.user,
      'operation_submitted',
      'Operation sent final report and quotation to Admin'
    );

    singleCase.status = 'admin_pending';
    await singleCase.save();
    mailEvents.operationSubmitted({ c: singleCase });
    res.json(singleCase);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/admin-pending
const getAdminPendingCases = async (req, res) => {
  try {
    const cases = await Case.find({
      $or: [
        { status: 'admin_pending' },
        {
          'agreement.submittedAt': { $ne: null },
          'agreement.approval.approved': null,
        },
      ],
    })
      .populate('stoForm.submittedBy', 'name email')
      .populate('technicalForm.reviewedBy', 'name email')
      .populate('operationForm.preparedBy', 'name email')
      .populate('agreement.preparedBy', 'name email')
      .populate('agreement.approval.approvedBy', 'name email')
      .populate('assignedTechnical', 'name email')
      .sort({ updatedAt: -1 });

    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/all
const getAllCasesForAdmin = async (req, res) => {
  try {
    const cases = await Case.find()
      .populate('stoForm.submittedBy', 'name email')
      .populate('technicalForm.reviewedBy', 'name email')
      .populate('operationForm.preparedBy', 'name email')
      .populate('assignedTechnical', 'name email')
      .populate('crmAssignment.assignedTo', 'name email')
      .populate('activityLog.by', 'name')
      .populate('crmCompletion.submittedBy', 'name')
      .populate('accountsInvoice.uploadedBy', 'name')
      .populate('agreement.preparedBy', 'name email')
      .populate('agreement.approval.approvedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/crm-users
const getCrmUsers = async (req, res) => {
  try {
    const crmUsers = await User.find({
      role: 'crm',
      isActive: true,
    }).select('name email');

    res.json(crmUsers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/admin-approve
const adminApproveAndAssign = async (req, res) => {
  try {
    const { remarks, assignedTo, notes } = req.body;

    const singleCase = await Case.findById(req.params.id);

    if (!singleCase) {
      return res.status(404).json({ message: 'Case not found' });
    }

    singleCase.adminApproval = {
      approvedBy: req.user._id,
      approved: true,
      remarks,
      approvedAt: new Date(),
    };

    singleCase.crmAssignment = {
      assignedTo,
      assignedBy: req.user._id,
      assignedAt: new Date(),
      notes,
    };

    logActivity(
      singleCase,
      req.user,
      'admin_approved',
      'Admin approved and assigned to CRM'
    );

    singleCase.status = 'crm_assigned';
    await singleCase.save();
  mailEvents.crmAssigned({ c: singleCase, assignedTo, notes }); 
   res.json(singleCase);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/crm-assigned
const getCrmAssignedCases = async (req, res) => {
  try {
    const cases = await Case.find({
    status: { $in: ['crm_assigned', 'accounts_pending', 'invoiced', 'material_submitted', 'completed', 'material_report_done'] },
      'crmAssignment.assignedTo': req.user._id,
    })
      .populate('stoForm.submittedBy', 'name email')
      .populate('operationForm.preparedBy', 'name email')
      .populate('activityLog.by', 'name')
      .sort({ createdAt: -1 });

    res.json(cases);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/my-cases
const getMyCases = async (req, res) => {
  try {
    const filters = {
      sto: { 'stoForm.submittedBy': req.user._id },
      technical: { 'technicalForm.reviewedBy': req.user._id },
      operation: { 'operationForm.preparedBy': req.user._id },
      crm: { 'crmAssignment.assignedTo': req.user._id },
      accountant: { 'accountsInvoice.uploadedBy': req.user._id },
    };
    const filter = filters[req.user.role];
    if (!filter) return res.status(403).json({ message: 'Not applicable for this role' });

    const cases = await Case.find(filter)
      .populate('stoForm.submittedBy', 'name')
      .populate('technicalForm.reviewedBy', 'name')
      .populate('operationForm.preparedBy', 'name')
      .populate('adminApproval.approvedBy', 'name')
      .populate('crmAssignment.assignedTo', 'name')
      .populate('assignedTechnical', 'name email')
      .populate('activityLog.by', 'name')
      .populate(leadPopulate)
      .sort({ createdAt: -1 });

    res.json(cases);
  } catch (error) {
    console.error('getMyCases error:', error.message);   // 👈 yeh line add hui
    res.status(500).json({ message: error.message });
  }
};
// PUT /api/cases/:id/complete
const markCaseCompleted = async (req, res) => {
  try {
    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });

    if (singleCase.status !== 'material_report_done') {
    return res.status(400).json({ message: 'Material report has not been submitted yet' });
   }
    singleCase.completedAt = new Date();
    logActivity(singleCase, req.user, 'completed', 'Admin marked case as completed');
    singleCase.status = 'completed';
    await singleCase.save();

    mailEvents.caseCompleted({ c: singleCase });
    res.json(singleCase);
  } catch (error) {
    console.error('markCaseCompleted error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/edit-my-data
const updateMyStageData = async (req, res) => {
  try {
    const { data } = req.body;
    const parsedData =
      typeof data === 'string' ? JSON.parse(data) : data;

    const singleCase = await Case.findById(req.params.id);

    if (!singleCase) {
      return res.status(404).json({ message: 'Case not found' });
    }

    const role = req.user.role;

    const formKeyMap = {
      sto: 'stoForm',
      technical: 'technicalForm',
      operation: 'operationForm',
    };

    const ownerFieldMap = {
      sto: 'submittedBy',
      technical: 'reviewedBy',
      operation: 'preparedBy',
    };

    const formKey = formKeyMap[role];
    const ownerField = ownerFieldMap[role];

    if (!formKey) {
      return res.status(403).json({
        message: 'Not applicable for this role',
      });
    }

    const ownerId = singleCase[formKey]?.[ownerField];

    if (
      !ownerId ||
      ownerId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: 'You can only edit your own submission',
      });
    }

    singleCase[formKey].data = {
      ...singleCase[formKey].data,
      ...parsedData,
    };

    logActivity(
      singleCase,
      req.user,
      'edited',
      `${role.toUpperCase()} edited their submitted data`
    );

    await singleCase.save();
    res.json(singleCase);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/mark-viewed
const markCaseViewed = async (req, res) => {
  try {
    if (req.user.role === 'sto') {
      return res.json({ ok: true });
    }

    const singleCase = await Case.findById(req.params.id);

    if (!singleCase) {
      return res.status(404).json({ message: 'Case not found' });
    }

    const action = `${req.user.role}_viewed`;

    const alreadyViewed = singleCase.activityLog.some(
      (l) =>
        l.action === action &&
        l.by?.toString() === req.user._id.toString()
    );

    if (!alreadyViewed) {
      logActivity(
        singleCase,
        req.user,
        action,
        `${req.user.role.toUpperCase()} viewed the report`
      );

      await singleCase.save();
    }

    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/technical-users
const getTechnicalUsers = async (req, res) => {
  try {
    const users = await User.find({
      role: 'technical',
      isActive: true,
    }).select('name email');

    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/crm-complete  (CRM amount submit karke Accounts ko bhejta hai)
const crmSubmitCompletion = async (req, res) => {
  try {
    const { amountReceived, remarks } = req.body;
    const amount = Number(amountReceived);
    if (amountReceived === undefined || amountReceived === '' || Number.isNaN(amount) || amount < 0) {
      return res.status(400).json({ message: 'Please enter a valid amount' });
    }

    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });
    if (singleCase.status !== 'crm_assigned') {
      return res.status(400).json({ message: 'This case is not in the CRM stage' });
    }
    if (singleCase.crmAssignment?.assignedTo?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'This case is assigned to another CRM member' });
    }

    singleCase.crmCompletion = {
      amountReceived: amount,
      remarks,
      submittedBy: req.user._id,
      submittedAt: new Date(),
    };
    singleCase.status = 'accounts_pending';
    logActivity(singleCase, req.user, 'crm_completed', `CRM completed work and submitted amount ₹${amount.toLocaleString('en-IN')}`);
    await singleCase.save();
    mailEvents.crmCompleted({ c: singleCase, amount });
    res.json(singleCase);
  } catch (error) {
    console.error('crmSubmitCompletion error:', error);
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/accounts-pending
const getAccountsPendingCases = async (req, res) => {
  try {
    const cases = await Case.find({ status: 'accounts_pending' })
      .populate('leadId', 'leadId customerName phone email location')
      .populate('crmCompletion.submittedBy', 'name')
      .sort({ 'crmCompletion.submittedAt': -1 });
    res.json(cases);
  } catch (error) {
      console.error('getAccountsPendingCases error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/upload-invoice
const uploadInvoice = async (req, res) => {
  try {
    const { invoiceNumber, remarks } = req.body;
    if (!req.file) return res.status(400).json({ message: 'Invoice file is required' });

    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });
    if (singleCase.status !== 'accounts_pending') {
      return res.status(400).json({ message: 'This case is not waiting for an invoice' });
    }

    singleCase.accountsInvoice = {
      invoiceNumber,
      invoiceFile: { fileName: req.file.originalname, fileUrl: req.file.path },
      remarks,
      uploadedBy: req.user._id,
      uploadedAt: new Date(),
    };
    singleCase.status = 'invoiced';
    logActivity(singleCase, req.user, 'invoice_uploaded', `Accounts uploaded invoice${invoiceNumber ? ` ${invoiceNumber}` : ''}`);
    await singleCase.save();
   mailEvents.invoiceUploaded({ c: singleCase });
    res.json(singleCase);
  } catch (error) {
    console.error('uploadInvoice error:', error);
    res.status(500).json({ message: error.message });
  }
};
// PUT /api/cases/:id/reassign-technical
const reassignTechnical = async (req, res) => {
  try {
    const { assignedTechnical } = req.body;
    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });

    if (singleCase.stoForm?.submittedBy?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only change your own case' });
    }
    if (singleCase.status !== 'technical_pending') {
      return res.status(400).json({ message: 'Technical review is already done, cannot change' });
    }

    const techUser = await User.findOne({ _id: assignedTechnical, role: 'technical', isActive: true });
    if (!techUser) return res.status(400).json({ message: 'Technical member not found' });
    if (singleCase.assignedTechnical?.toString() === techUser._id.toString()) {
      return res.status(400).json({ message: 'Already assigned to this member' });
    }

    singleCase.assignedTechnical = techUser._id;
    logActivity(singleCase, req.user, 'technical_reassigned', `STO assigned case to ${techUser.name}`);
    await singleCase.save();

    const populated = await Case.findById(singleCase._id).populate('assignedTechnical', 'name email');
    mailEvents.technicalReassigned({ c: singleCase, tech: techUser });
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// GET /api/cases/material-pending  (Procurement: execution report mil chuki cases)
const getMaterialPendingCases = async (req, res) => {
  try {
    const cases = await Case.find({ status: 'material_submitted' })
      .populate('leadId', 'leadId customerName phone email location notes')
      .populate('executionReport.preparedBy', 'name')
      .sort({ 'executionReport.submittedAt': -1 });
    res.json(cases);
  } catch (error) {
    console.error('getMaterialPendingCases error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/material-report  (Procurement material report submit)
const submitMaterialReport = async (req, res) => {
  try {
    const { data } = req.body;
    const parsedData = typeof data === 'string' ? JSON.parse(data) : data || {};

    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });
    if (singleCase.status !== 'material_submitted') {
      return res.status(400).json({ message: 'Material report is not pending for this case' });
    }

    const files = (req.files || []).map((f) => ({ fileName: f.originalname, fileUrl: f.path }));

    singleCase.materialReport = {
      data: parsedData,
      files,
      preparedBy: req.user._id,
      submittedAt: new Date(),
    };
    singleCase.status = 'material_report_done';
    logActivity(singleCase, req.user, 'material_report_submitted', 'Procurement submitted the material report');
    await singleCase.save();

    mailEvents.materialReportDone({ c: singleCase });
    res.json(singleCase);
  } catch (error) {
    console.error('submitMaterialReport error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// GET /api/cases/material-reports  (Procurement + Site Supervisor)
const getMaterialReports = async (req, res) => {
  try {
    const cases = await Case.find({
      $or: [
        { 'executionReport.submittedAt': { $ne: null } },
        { 'materialReport.submittedAt': { $ne: null } },
      ],
    })
      .populate('leadId', 'leadId customerName phone email location notes')
      .populate('executionReport.preparedBy', 'name')
      .populate('materialReport.preparedBy', 'name')
      .populate('activityLog.by', 'name')
      .sort({ updatedAt: -1 });
    res.json(cases);
  } catch (error) {
    console.error('getMaterialReports error:', error.message);
    res.status(500).json({ message: error.message });
  }
};
const leadPopulate = {
  path: 'leadId',
  populate: [
    { path: 'createdBy', select: 'name' },
    { path: 'assignmentHistory.sto', select: 'name' },
    { path: 'editHistory.by', select: 'name' },
  ],
};
// GET /api/cases/execution-cases  (Operation: invoice ho chuke cases)
const getExecutionCases = async (req, res) => {
  try {
    const cases = await Case.find({ status: { $in: ['invoiced', 'material_submitted'] } })
      .populate('leadId', 'leadId customerName phone email location')
      .populate('stoForm.submittedBy', 'name')
      .sort({ updatedAt: -1 });
    res.json(cases);
  } catch (error) {
    console.error('getExecutionCases error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// PUT /api/cases/:id/execution-report   body: { data, submit }
const saveExecutionReport = async (req, res) => {
  try {
    const { data, submit } = req.body;
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ message: 'Report data is required' });
    }

    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });

    if (!['invoiced', 'material_submitted'].includes(singleCase.status)) {
      return res.status(400).json({
        message: 'Report can be edited only after the invoice is uploaded and before the case is completed',
      });
    }

    const firstSend = Boolean(submit) && singleCase.status === 'invoiced';
    const previousSentAt = singleCase.executionReport?.submittedAt;

    singleCase.executionReport = {
      data,
      preparedBy: req.user._id,
      savedAt: new Date(),
      submittedAt: firstSend ? new Date() : previousSentAt,
    };
    singleCase.markModified('executionReport.data');

    if (firstSend) {
      singleCase.status = 'material_submitted';
      logActivity(singleCase, req.user, 'execution_submitted', 'Operation submitted the final execution report');
    } else if (singleCase.status === 'material_submitted') {
      logActivity(singleCase, req.user, 'execution_updated', 'Operation updated the execution report');
    }

    await singleCase.save();
    if (firstSend) mailEvents.materialSubmitted({ c: singleCase });

    res.json(singleCase);
  } catch (error) {
    console.error('saveExecutionReport error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// Upload the generated agreement PDF to the existing Cloudinary account.
const uploadAgreementPdf = (pdfBuffer, caseNumber) =>
  new Promise((resolve, reject) => {
    const safeCaseNumber = String(caseNumber || 'case').replace(/[^a-zA-Z0-9_-]/g, '-');
    const publicId = `Agreement-${safeCaseNumber}-${Date.now()}`;
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'siteflow_cases/agreements',
        resource_type: 'raw',
        public_id: publicId,
        format: 'pdf',
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url) return reject(new Error('Cloudinary did not return the PDF URL'));
        resolve(result);
      }
    );
    stream.end(pdfBuffer);
  });


// Save Agreement draft or submit it to Admin.
// The original PDF is served directly from backend/templates.
const saveAgreement = async (req, res) => {
  try {
    const { data, submit } = req.body;
    const parsedData = typeof data === 'string' ? JSON.parse(data) : data;

    if (!parsedData || typeof parsedData !== 'object' || Array.isArray(parsedData)) {
      return res.status(400).json({ message: 'Agreement data is required' });
    }

    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });

    if (!singleCase.accountsInvoice?.uploadedAt || !singleCase.executionReport?.submittedAt) {
      return res.status(400).json({
        message: 'Agreement can be created only after Accounts uploads the invoice and Operation submits the Execution Report.',
      });
    }

    await fs.promises.access(AGREEMENT_PDF_PATH);

    const isSubmit = submit === true || submit === 'true';
    const previousData = singleCase.agreement?.data || {};
    const dataChanged = JSON.stringify(previousData) !== JSON.stringify(parsedData);

    // Generate from the original master PDF on every save so old blank PDFs are replaced.
    const pdfBuffer = await generateAgreementPdf(parsedData);
    if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.length < 1000) {
      throw new Error('Generated agreement PDF is empty or invalid.');
    }

    const uploaded = await uploadAgreementPdf(pdfBuffer, singleCase.caseNumber);

    if (!singleCase.agreement) singleCase.agreement = {};
    singleCase.agreement.data = parsedData;
    singleCase.agreement.file = {
      fileName: `Agreement-${String(singleCase.caseNumber || singleCase._id).replace(/[^a-zA-Z0-9_-]/g, '-')}.pdf`,
      fileUrl: uploaded.secure_url,
      uploadedAt: new Date(),
    };
    singleCase.agreement.preparedBy = req.user._id;
    singleCase.agreement.savedAt = new Date();

    if (isSubmit) {
      singleCase.agreement.submittedAt = new Date();
      singleCase.agreement.approval = {
        approvedBy: null,
        approved: null,
        remarks: '',
        approvedAt: null,
      };
      logActivity(singleCase, req.user, 'agreement_submitted', 'Operation submitted the completed agreement PDF to Admin');
    } else {
      if (dataChanged && singleCase.agreement.submittedAt) {
        singleCase.agreement.submittedAt = null;
        singleCase.agreement.approval = {
          approvedBy: null,
          approved: null,
          remarks: '',
          approvedAt: null,
        };
      }
      logActivity(singleCase, req.user, 'agreement_saved', 'Operation saved the completed agreement PDF draft');
    }

    singleCase.markModified('agreement');
    await singleCase.save();

    return res.json({
      message: isSubmit
        ? 'Completed agreement PDF submitted to Admin successfully.'
        : 'Agreement draft saved successfully.',
      case: singleCase,
      agreement: singleCase.agreement,
    });
  } catch (error) {
    console.error('saveAgreement error:', error);
    return res.status(500).json({ message: error.message || 'Unable to generate or save agreement PDF' });
  }
};

// Preview/download the exact generated PDF stored for this case.
const getAgreementPdf = async (req, res) => {
  try {
    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });

    const fileUrl = singleCase.agreement?.file?.fileUrl;
    if (!fileUrl || fileUrl === 'original-template') {
      return res.status(404).json({ message: 'Please save the agreement to generate its completed PDF first.' });
    }

    const pdfResponse = await fetch(fileUrl);
    if (!pdfResponse.ok) {
      throw new Error(`Unable to retrieve stored agreement PDF (HTTP ${pdfResponse.status}).`);
    }
    const pdfBuffer = Buffer.from(await pdfResponse.arrayBuffer());
    if (!pdfBuffer.length) throw new Error('Stored agreement PDF is empty.');

    const disposition = ['1', 'true'].includes(String(req.query.download)) ? 'attachment' : 'inline';
    const filename = singleCase.agreement.file.fileName || 'Bricknbath_Agreement.pdf';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename.replace(/["\r\n]/g, '')}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(pdfBuffer);
  } catch (error) {
    console.error('getAgreementPdf error:', error);
    return res.status(500).json({ message: error.message || 'Unable to retrieve agreement PDF' });
  }
};


// Admin reviews the exact stored PDF submitted by Operation.
const reviewAgreement = async (req, res) => {
  try {
    const approved = req.body.approved === true || req.body.approved === 'true'
      ? true
      : req.body.approved === false || req.body.approved === 'false'
        ? false
        : null;
    if (approved === null) return res.status(400).json({ message: 'Please provide approved as true or false.' });

    const singleCase = await Case.findById(req.params.id);
    if (!singleCase) return res.status(404).json({ message: 'Case not found' });
    if (!singleCase.agreement?.submittedAt || !singleCase.agreement?.file?.fileUrl) {
      return res.status(400).json({ message: 'There is no submitted agreement PDF to review.' });
    }

    const remarks = String(req.body.remarks || '').trim();
    if (!approved && !remarks) return res.status(400).json({ message: 'Please enter a reason when rejecting the agreement.' });

    singleCase.agreement.approval = {
      approvedBy: req.user._id,
      approved,
      remarks,
      approvedAt: new Date(),
    };
    logActivity(
      singleCase,
      req.user,
      approved ? 'agreement_approved' : 'agreement_rejected',
      approved ? 'Admin approved the submitted agreement PDF' : `Admin rejected the agreement PDF: ${remarks}`
    );
    singleCase.markModified('agreement');
    await singleCase.save();

    return res.json({
      message: approved ? 'Agreement approved successfully.' : 'Agreement rejected.',
      case: singleCase,
      agreement: singleCase.agreement,
    });
  } catch (error) {
    console.error('reviewAgreement error:', error);
    return res.status(500).json({ message: error.message || 'Unable to review agreement' });
  }
};

module.exports = {
  createCase,
  getCases,
  getTechnicalPendingCases,
  getCaseById,
  submitTechnicalReview,
  getOperationPendingCases,
  submitOperationReview,
  getAdminPendingCases,
  getAllCasesForAdmin,
  getCrmUsers,
  adminApproveAndAssign,
  getCrmAssignedCases,
  getMyCases,
  markCaseCompleted,
  updateMyStageData,
  markCaseViewed,
  getTechnicalUsers,
  crmSubmitCompletion,
  getAccountsPendingCases,
  uploadInvoice,
  reassignTechnical,
  leadPopulate,
  getMaterialPendingCases,
  submitMaterialReport,
  getMaterialReports,
  getExecutionCases,
  saveExecutionReport,
  saveAgreement,
  getAgreementPdf,
  reviewAgreement,
};
