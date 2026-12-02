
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

  // Save Draft: backend fills the original PDF template and stores the completed PDF.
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

  // Preview always uses the latest values and opens the stored completed PDF.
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
  const allFields = sections.flatMap((section) => section.fields);
  const completedFields = allFields.filter(([name]) => String(values[name] ?? '').trim() !== '').length;
  const completion = Math.round((completedFields / allFields.length) * 100);

  return (
    <div className="mt-5 overflow-hidden rounded-2xl border bg-white shadow-xl" style={{ borderColor: '#dce2e9' }}>
      <div className="relative overflow-hidden px-5 py-6 sm:px-8" style={{ background: 'linear-gradient(120deg, #10243a 0%, #1d3a57 72%, #274b68 100%)' }}>
        <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full border opacity-10" style={{ borderColor: '#e0b65f', borderWidth: 28 }} />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ background: 'rgba(224,182,95,.16)', color: '#f0cf88' }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: '#e0b65f' }} />
              Official document workspace
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">BRICKNBATH Agreement</h2>
            <p className="mt-1 text-sm text-slate-300">Complete the project details and generate a neatly formatted agreement PDF.</p>
            <p className="mt-3 text-xs font-medium text-slate-300">Case: {caseData?.caseNumber || caseData?._id}</p>
            {agreementFileUrl && <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: '#a7e2bd' }}>✓ A generated agreement PDF is saved for this case.</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="rounded-xl border border-white/20 p-2.5 text-white transition hover:bg-white/10 disabled:opacity-50" aria-label="Close agreement editor">
            <X size={19} />
          </button>
        </div>
        <div className="relative mt-6 rounded-xl border border-white/10 bg-white/10 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-200">
            <span>Form completion</span><strong className="text-white">{completion}%</strong>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full transition-all" style={{ width: `${completion}%`, background: '#e0b65f' }} />
          </div>
          <p className="mt-2 text-[11px] text-slate-300">{completedFields} of {allFields.length} fields filled</p>
        </div>
      </div>

      <div className="space-y-5 bg-slate-50 p-4 sm:p-7">
        {error && <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"><AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
        {success && <div className="rounded-xl border border-green-200 bg-green-50 p-3.5 text-sm font-medium text-green-800">{success}</div>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['01', 'Customer details'], ['02', 'Quotation & package'], ['03', 'Payment schedule'], ['04', 'Project & scope'],
          ].map(([number, label]) => <div key={number} className="flex items-center gap-3 rounded-xl border bg-white px-3 py-3" style={{ borderColor: '#e1e6ec' }}><span className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold" style={{ background: '#edf1f5', color: '#1c3854' }}>{number}</span><span className="text-xs font-semibold text-slate-600">{label}</span></div>)}
        </div>

        {sections.map((section, index) => (
          <section key={section.title} className="overflow-hidden rounded-2xl border bg-white shadow-sm" style={{ borderColor: '#e0e5eb' }}>
            <div className="flex items-center gap-3 border-b px-4 py-4 sm:px-6" style={{ borderColor: '#e8edf2', background: '#fff' }}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold" style={{ background: '#edf2f6', color: '#193752' }}>{String(index + 1).padStart(2, '0')}</span>
              <div className="min-w-0"><h3 className="text-sm font-bold text-slate-800 sm:text-base">{section.title}</h3><p className="mt-0.5 text-[11px] text-slate-500">Enter accurate details; longer descriptions will wrap in the generated PDF.</p></div>
            </div>
            <div className="grid grid-cols-1 gap-x-5 gap-y-4 p-4 sm:grid-cols-2 sm:p-6">
              {section.fields.map(([name, label, type]) => (
                <div key={name} className={type === 'textarea' ? 'sm:col-span-2' : ''}>
                  <label htmlFor={`agreement-${name}`} className="mb-1.5 block text-xs font-bold tracking-wide text-slate-600">{label}</label>
                  {type === 'textarea' ? (
                    <textarea id={`agreement-${name}`} rows={3} value={getSafeInputValue(values[name], type)} onChange={(e) => updateField(name, e.target.value)} placeholder={`Enter ${label.toLowerCase()}...`} className="w-full resize-y rounded-xl border bg-slate-50 px-3.5 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-100" style={{ borderColor: '#d8e0e8', minHeight: 88 }} />
                  ) : (
                    <input id={`agreement-${name}`} type={type || 'text'} value={getSafeInputValue(values[name], type || 'text')} onChange={(e) => updateField(name, e.target.value)} placeholder={`Enter ${label.toLowerCase()}...`} className="w-full rounded-xl border bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-100" style={{ borderColor: '#d8e0e8', minHeight: 44 }} />
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}

        <div className="sticky bottom-3 z-10 rounded-2xl border bg-white/95 p-3 shadow-lg backdrop-blur sm:p-4" style={{ borderColor: '#dce2e9' }}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="hidden sm:block"><p className="text-xs font-bold text-slate-800">Agreement actions</p><p className="mt-0.5 text-[11px] text-slate-500">Save a draft, review the PDF or submit it to Admin.</p></div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => handleSave(false)} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50" style={{ background: '#193752' }}>{loading === 'save' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}Save Draft</button>
              <button type="button" onClick={handlePreview} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50" style={{ borderColor: '#cbd5df' }}>{loading === 'preview' ? <Loader2 size={16} className="animate-spin" /> : <Eye size={16} />}Preview PDF</button>
              <button type="button" onClick={handleDownload} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50" style={{ borderColor: '#cbd5df' }}>{loading === 'download' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}Download PDF</button>
              <button type="button" onClick={() => handleSave(true)} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50" style={{ background: '#23734b' }}>{loading === 'submit' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}Send to Admin</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
