
const path = require('path');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const Case = require('../models/case');
const cloudinary = require('../config/cloudinary');

// Original master agreement. Keep this document unchanged.
const TEMPLATE_PATH = path.join(
  __dirname,
  '../templates/Bricknbath_Agreement.pdf'
);

// Required agreement fields.
// Values must be supplied by Operation or prefilled from case records.
const REQUIRED_FIELDS = [
  'agreement_date',
  'customer_name',
  'project_title',
  'project_site_address',
  'total_contract_value',
  'quotation_number',
  'quotation_date',
  'selected_package',
];

const generateAgreementBuffer = (data) => {
  const fs = require('fs');

  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error('Agreement master template was not found');
  }

  const content = fs.readFileSync(TEMPLATE_PATH, 'binary');
  const zip = new PizZip(content);

  // Use double curly braces because the supplied template
  // uses {{field_name}} placeholders.
  const doc = new Docxtemplater(zip, {
    delimiters: {
      start: '{{',
      end: '}}',
    },
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => '',
  });

  doc.render(data);

  return doc.getZip().generate({
    type: 'nodebuffer',
    compression: 'DEFLATE',
  });
};

const uploadAgreement = (buffer, publicId) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'siteflow_agreements',
        public_id: publicId,
        resource_type: 'raw',
        format: 'docx',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });

// Save Agreement draft or submit it to Admin.
const saveAgreement = async (req, res) => {
  try {
    const { data, submit } = req.body;

    const agreementData =
      typeof data === 'string' ? JSON.parse(data) : data;

    if (!agreementData || typeof agreementData !== 'object') {
      return res.status(400).json({
        message: 'Agreement data is required',
      });
    }

    const singleCase = await Case.findById(req.params.id);

    if (!singleCase) {
      return res.status(404).json({
        message: 'Case not found',
      });
    }

    // Validate important fields before submitting.
    if (submit) {
      const missing = REQUIRED_FIELDS.filter(
        (field) => !String(agreementData[field] || '').trim()
      );

      if (missing.length) {
        return res.status(400).json({
          message: 'Please complete all required agreement fields',
          missingFields: missing,
        });
      }
    }

    const buffer = generateAgreementBuffer(agreementData);

    const uploaded = await uploadAgreement(
      buffer,
      `agreement_${singleCase.caseNumber || singleCase._id}_${Date.now()}`
    );

    singleCase.agreement = {
      data: agreementData,
      file: {
        fileName: `BRICKNBATH_Agreement_${singleCase.caseNumber || singleCase._id}.docx`,
        fileUrl: uploaded.secure_url,
      },
      preparedBy: req.user._id,
      savedAt: new Date(),
      submittedAt: submit ? new Date() : singleCase.agreement?.submittedAt,
      approval: {
        approvedBy: null,
        approved: null,
        remarks: '',
        approvedAt: null,
      },
    };

    if (submit) {
      singleCase.activityLog.push({
        by: req.user._id,
        action: 'agreement_submitted',
        message: 'Operation submitted the agreement to Admin for approval',
        at: new Date(),
      });
    }

    await singleCase.save();

    return res.json({
      message: submit
        ? 'Agreement submitted to Admin successfully'
        : 'Agreement draft saved successfully',
      agreement: singleCase.agreement,
    });
  } catch (error) {
    console.error('saveAgreement error:', error);
    return res.status(500).json({
      message: error.message,
    });
  }
};

// Admin approves or rejects the submitted agreement.
const reviewAgreement = async (req, res) => {
  try {
    const { approved, remarks } = req.body;

    if (typeof approved !== 'boolean') {
      return res.status(400).json({
        message: 'Approval decision is required',
      });
    }

    const singleCase = await Case.findById(req.params.id);

    if (!singleCase) {
      return res.status(404).json({
        message: 'Case not found',
      });
    }

    if (!singleCase.agreement?.submittedAt) {
      return res.status(400).json({
        message: 'No submitted agreement found',
      });
    }

    singleCase.agreement.approval = {
      approvedBy: req.user._id,
      approved,
      remarks: remarks || '',
      approvedAt: new Date(),
    };

    singleCase.markModified('agreement');

    singleCase.activityLog.push({
      by: req.user._id,
      action: approved ? 'agreement_approved' : 'agreement_rejected',
      message: approved
        ? 'Admin approved the agreement'
        : 'Admin rejected the agreement',
      at: new Date(),
    });

    await singleCase.save();

    return res.json({
      message: approved
        ? 'Agreement approved successfully'
        : 'Agreement rejected',
      agreement: singleCase.agreement,
    });
  } catch (error) {
    console.error('reviewAgreement error:', error);
    return res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  saveAgreement,
  reviewAgreement,
};
