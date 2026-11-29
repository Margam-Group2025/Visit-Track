
import { useState } from 'react';
import { getAgreementPdf } from '../api/caseApi';
import {
  Save,
  Send,
  Eye,
  Download,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';

const sections = [
  {
    title: 'Agreement and Customer Details',
    fields: [
      ['agreement_date', 'Agreement Date', 'date'],
      ['customer_name', 'Customer Name'],
      ['customer_phone', 'Customer Phone'],
      ['project_title', 'Project Title'],
      ['project_description', 'Project Description', 'textarea'],
      ['project_site_address', 'Project Site Address', 'textarea'],
      ['project_area_names', 'Project Area Names'],
      ['sto_name', 'STO Name'],
      ['prepared_by', 'Prepared By'],
      ['agreement_reference_number', 'Agreement Reference Number'],
    ],
  },
  {
    title: 'Quotation and Package',
    fields: [
      ['quotation_number', 'Quotation Number'],
      ['quotation_date', 'Quotation Date', 'date'],
      ['selected_package', 'Selected Package'],
      ['project_scope_summary', 'Project Scope Summary', 'textarea'],
      ['package_inclusions', 'Package Inclusions', 'textarea'],
      ['standard_bathroom_size', 'Standard Bathroom Size'],
      ['minimum_project_days', 'Minimum Project Days', 'number'],
      ['gst_status', 'GST Status'],
    ],
  },
  {
    title: 'Payment Schedule',
    fields: [
      ['total_contract_value', 'Total Contract Value', 'number'],
      ['payment_methods', 'Payment Methods', 'textarea'],
      ['payment_1_percentage', 'Payment 1 Percentage', 'number'],
      ['payment_1_amount', 'Payment 1 Amount', 'number'],
      ['payment_2_percentage', 'Payment 2 Percentage', 'number'],
      ['payment_2_amount', 'Payment 2 Amount', 'number'],
      ['payment_3_percentage', 'Payment 3 Percentage', 'number'],
      ['payment_3_amount', 'Payment 3 Amount', 'number'],
      ['payment_4_percentage', 'Payment 4 Percentage', 'number'],
      ['payment_4_amount', 'Payment 4 Amount', 'number'],
      ['cancellation_request_days', 'Cancellation Request Days', 'number'],
    ],
  },
  {
    title: 'Project Schedule',
    fields: [
      ['project_start_date', 'Project Start Date', 'date'],
      ['target_completion_date', 'Target Completion Date', 'date'],
    ],
  },
  {
    title: 'Measurements and Areas',
    fields: [
      ['area_1_name', 'Area 1 Name'],
      ['area_1_dimensions', 'Area 1 Dimensions'],
      ['area_1_floor_area', 'Area 1 Floor Area'],
      ['area_1_wall_area', 'Area 1 Wall Area'],
      ['area_2_name', 'Area 2 Name'],
      ['area_2_dimensions', 'Area 2 Dimensions'],
      ['area_2_floor_area', 'Area 2 Floor Area'],
      ['area_2_wall_area', 'Area 2 Wall Area'],
      ['additional_area_rows', 'Additional Area Rows', 'textarea'],
      ['additional_dimensions', 'Additional Dimensions', 'textarea'],
      ['additional_floor_area', 'Additional Floor Area'],
      ['additional_wall_area', 'Additional Wall Area'],
      ['measurement_note', 'Measurement Note', 'textarea'],
    ],
  },
  {
    title: 'Agreed Scope and Materials',
    fields: [
      ['scope_demolition_civil', 'Demolition and Civil', 'textarea'],
      ['scope_tiles', 'Tiles', 'textarea'],
      ['scope_waterproofing', 'Waterproofing', 'textarea'],
      ['scope_electrical', 'Electrical', 'textarea'],
      ['scope_plumbing_cp', 'Plumbing and CP', 'textarea'],
      ['scope_accessories_handover', 'Accessories and Handover', 'textarea'],
      ['scope_other_notes', 'Other Notes', 'textarea'],
    ],
  },
  {
    title: 'Commercial Summary',
    fields: [
      ['subtotal_before_discount', 'Subtotal Before Discount', 'number'],
      ['discount_amount', 'Discount Amount', 'number'],
      ['addon_amount', 'Additional Amount', 'number'],
      ['tax_amount_or_inclusive_note', 'Tax Amount / Inclusive Note'],
      ['commercial_notes', 'Commercial Notes', 'textarea'],
    ],
  },
  {
    title: 'Company and Acceptance',
    fields: [
      ['authorized_representative_name', 'Authorized Representative Name'],
    ],
  },
];


// Browser date/number inputs reject arbitrary strings (for example, 'dfgd').
// Keep the saved data intact, but render an empty value when it is invalid for the input type.
const getSafeInputValue = (value, type) => {
  if (value === null || value === undefined) return '';
  const stringValue = String(value);
  if (type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(stringValue)) return '';
    const parsed = new Date(`${stringValue}T00:00:00`);
    return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== stringValue
      ? ''
      : stringValue;
  }
  if (type === 'number') {
    if (stringValue.trim() === '' || !Number.isFinite(Number(stringValue))) return '';
    return stringValue;
  }
  return stringValue;
};

export default function AgreementEditor({
  caseData,
  onSaveAgreement,
  onClose,
}) {
  const [values, setValues] = useState(() => ({
    customer_name: caseData?.leadId?.customerName || caseData?.siteName || '',
    customer_phone: caseData?.leadId?.phone || '',
    project_title: caseData?.siteName || '',
    project_site_address: caseData?.siteAddress || caseData?.leadId?.location || '',
    sto_name: caseData?.stoForm?.submittedBy?.name || '',
    agreement_date: new Date().toISOString().slice(0, 10),
    agreement_reference_number: `AGR-${caseData?.caseNumber || caseData?._id || ''}`,
    ...(caseData?.agreement?.data || {}),
  }));
  const [agreementFileUrl, setAgreementFileUrl] = useState(
    caseData?.agreement?.file?.fileUrl || ''
  );
  const [loading, setLoading] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const updateField = (name, value) => {
    setValues((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const saveCurrentAgreement = async (submit = false) => {
    const response = await onSaveAgreement(
      caseData._id,
      values,
      submit
    );

    const result = response?.data || response;
    const fileUrl =
      result?.agreement?.file?.fileUrl ||
      result?.case?.agreement?.file?.fileUrl;

    if (fileUrl) setAgreementFileUrl(fileUrl);
    return result;
  };

  // Save Draft: backend fills the original DOCX template and stores its PDF.
  const handleSave = async (submit = false) => {
    try {
      setLoading(submit ? 'submit' : 'save');
      setError('');
      setSuccess('');

      const result = await saveCurrentAgreement(submit);

      setSuccess(
        result?.message ||
          (submit
            ? 'The completed PDF has been submitted to Admin.'
            : 'The completed agreement PDF has been generated and saved.')
      );
    } catch (err) {
      console.error('Agreement save error:', err);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to save the agreement PDF.'
      );
    } finally {
      setLoading('');
    }
  };

  // Preview always uses the latest values and opens the stored PDF.
  const handlePreview = async () => {
    const previewWindow = window.open('about:blank', '_blank');

    if (!previewWindow) {
      setError('Please allow pop-ups to preview the agreement PDF.');
      return;
    }

    try {
      setLoading('preview');
      setError('');
      setSuccess('');

      await saveCurrentAgreement(false);
      const pdfBlob = await getAgreementPdf(caseData._id, false);
      const objectUrl = window.URL.createObjectURL(pdfBlob);

      previewWindow.location.href = objectUrl;
      setSuccess('The latest agreement PDF has been opened in a new tab.');

      // Keep the object URL alive long enough for the PDF viewer to load.
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 10 * 60 * 1000);
    } catch (err) {
      previewWindow.close();
      console.error('Agreement preview error:', err);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to preview the agreement PDF.'
      );
    } finally {
      setLoading('');
    }
  };

  // Download first saves/generates the latest PDF, then downloads that exact
  // stored PDF through the authenticated backend endpoint.
  const handleDownload = async () => {
    try {
      setLoading('download');
      setError('');
      setSuccess('');

      await saveCurrentAgreement(false);
      const pdfBlob = await getAgreementPdf(caseData._id, true);
      const objectUrl = window.URL.createObjectURL(pdfBlob);

      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `Agreement-${caseData?.caseNumber || caseData?._id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
      setSuccess('Your completed agreement PDF has been downloaded.');
    } catch (err) {
      console.error('Agreement download error:', err);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to download the agreement PDF.'
      );
    } finally {
      setLoading('');
    }
  };

  const busy = Boolean(loading);

  return (
    <div
      className="mt-5 rounded-xl border p-5 space-y-6"
      style={{
        background: 'var(--card)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">BRICKNBATH Agreement</h2>
          <p className="text-sm opacity-70">
            Case: {caseData?.caseNumber || caseData?._id}
          </p>
          {agreementFileUrl && (
            <p className="text-xs mt-1 text-green-700">
              A generated agreement PDF is saved for this case.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="p-2 rounded-lg disabled:opacity-50"
          aria-label="Close agreement editor"
        >
          <X size={19} />
        </button>
      </div>

      {error && (
        <div
          className="flex items-start gap-2 rounded-lg p-3 text-sm"
          style={{ background: '#fee2e2', color: '#991b1b' }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          className="rounded-lg p-3 text-sm"
          style={{ background: '#dcfce7', color: '#166534' }}
        >
          {success}
        </div>
      )}

      {sections.map((section) => (
        <section key={section.title} className="space-y-4">
          <h3
            className="font-semibold text-base border-b pb-2"
            style={{ borderColor: 'var(--border)' }}
          >
            {section.title}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {section.fields.map(([name, label, type]) => (
              <div
                key={name}
                className={type === 'textarea' ? 'md:col-span-2' : ''}
              >
                <label className="block text-sm font-medium mb-2">
                  {label}
                </label>

                {type === 'textarea' ? (
                  <textarea
                    rows={3}
                    value={getSafeInputValue(values[name], type || 'text')}
                    onChange={(e) => updateField(name, e.target.value)}
                    className="w-full rounded-lg border p-3 text-sm"
                    style={{
                      background: '#fff9c4',
                      borderColor: '#eab308',
                      color: '#222',
                    }}
                  />
                ) : (
                  <input
                    type={type || 'text'}
                    value={getSafeInputValue(values[name], type || 'text')}
                    onChange={(e) => updateField(name, e.target.value)}
                    className="w-full rounded-lg border p-3 text-sm"
                    style={{
                      background: '#fff9c4',
                      borderColor: '#eab308',
                      color: '#222',
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      <div
        className="flex flex-wrap gap-3 border-t pt-5"
        style={{ borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={() => handleSave(false)}
          disabled={busy}
          className="flex items-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm disabled:opacity-50"
          style={{ background: 'var(--accent)', color: '#fff' }}
        >
          {loading === 'save' ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Save size={17} />
          )}
          Save Draft
        </button>

        <button
          type="button"
          onClick={handlePreview}
          disabled={busy}
          className="flex items-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm border disabled:opacity-50"
        >
          {loading === 'preview' ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Eye size={17} />
          )}
          Preview PDF
        </button>

        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className="flex items-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm border disabled:opacity-50"
        >
          {loading === 'download' ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Download size={17} />
          )}
          Download PDF
        </button>

        <button
          type="button"
          onClick={() => handleSave(true)}
          disabled={busy}
          className="flex items-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm disabled:opacity-50"
          style={{ background: '#15803d', color: '#fff' }}
        >
          {loading === 'submit' ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Send size={17} />
          )}
          Send to Admin
        </button>
      </div>
    </div>
  );
}
