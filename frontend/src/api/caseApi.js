import api from './axios';

export const createCase = async (formData) => {
  const { data } = await api.post('/cases', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const getCases = async () => {
  const { data } = await api.get('/cases');
  return data;
};

export const getTechnicalPendingCases = async () => {
  const { data } = await api.get('/cases/technical-pending');
  return data;
};

export const getCaseById = async (id) => {
  const { data } = await api.get(`/cases/${id}`);
  return data;
};

export const submitTechnicalReview = async (id, formData) => {
  const { data } = await api.put(`/cases/${id}/technical-review`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const getOperationPendingCases = async () => {
  const { data } = await api.get('/cases/operation-pending');
  return data;
};

export const submitOperationReview = async (id, formData) => {
  const { data } = await api.put(`/cases/${id}/operation-review`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};
export const getAdminPendingCases = async () => {
  const { data } = await api.get('/cases/admin-pending');
  return data;
};

export const getAllCasesForAdmin = async () => {
  const { data } = await api.get('/cases/all');
  return data;
};

export const getCrmUsers = async () => {
  const { data } = await api.get('/cases/crm-users');
  return data;
};
export const getCrmAssignedCases = async () => {
  const { data } = await api.get('/cases/crm-assigned');
  return data;
}
export const adminApproveAndAssign = async (id, payload) => {
  const { data } = await api.put(`/cases/${id}/admin-approve`, payload);
  return data;
};
export const getMyCases = async () => {
  const { data } = await api.get('/cases/my-cases');
  return data;
};

export const markCaseCompleted = async (id) => {
  const { data } = await api.put(`/cases/${id}/complete`);
  return data;
};
export const updateMyStageData = async (id, values) => {
  const { data } = await api.put(`/cases/${id}/edit-my-data`, { data: values });
  return data;
}
export const markCaseViewed = async (id) => {
  const { data } = await api.put(`/cases/${id}/mark-viewed`);
  return data;
};
export const getTechnicalUsers = async () => {
  const { data } = await api.get('/cases/technical-users');
  return data;
};
export const crmSubmitCompletion = async (id, payload) => {
  const { data } = await api.put(`/cases/${id}/crm-complete`, payload);
  return data;
};

export const getAccountsPendingCases = async () => {
  const { data } = await api.get('/cases/accounts-pending');
  return data;
};

export const uploadInvoice = async (id, formData) => {
  const { data } = await api.put(`/cases/${id}/upload-invoice`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};
export const reassignTechnical = async (id, assignedTechnical) => {
  const { data } = await api.put(`/cases/${id}/reassign-technical`, { assignedTechnical });
  return data;
};
export const getMaterialPendingCases = async () => {
  const { data } = await api.get('/cases/material-pending');
  return data;
};

export const submitMaterialReport = async (id, formData) => {
  const { data } = await api.put(`/cases/${id}/material-report`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const getMaterialReports = async () => {
  const { data } = await api.get('/cases/material-reports');
  return data;
};

export const getCaseReportPDF = async (id, reportType) => {
  const { data } = await api.get(`/cases/${id}/report-pdf?reportType=${reportType}`, {
    responseType: 'blob',
  });
  return data;
};

export const getExecutionCases = async () => {
  const { data } = await api.get('/cases/execution-cases');
  return data;
};

export const saveExecutionReport = async (id, report, submit = false) => {
  const { data } = await api.put(`/cases/${id}/execution-report`, { data: report, submit });
  return data;
};


// // BRICKNBATH agreement PDF workflow
// export const saveAgreement = async (id, payload) => {
//   const { data } = await api.put(`/cases/${id}/agreement`, payload);
//   return data;
// };

// export const getAgreementPdf = async (id, download = false) => {
//   const { data } = await api.get(`/cases/${id}/agreement/pdf`, {
//     params: { download: download ? '1' : '0' },
//     responseType: 'blob',
//   });
//   return data;
// };

// export const reviewAgreement = async (id, payload) => {
//   const { data } = await api.put(`/cases/${id}/agreement/review`, payload);
//   return data;
// };

// Save Agreement draft or submit to Admin.
export const saveAgreement = async (id, agreementData, submit = false) => {
  const { data } = await api.put(`/cases/${id}/agreement`, {
    data: agreementData,
    submit,
  });

  return data;
};

// Preview or download original Agreement PDF.
export const getAgreementPdf = async (id, download = false) => {
  const { data } = await api.get(
    `/cases/${id}/agreement/pdf`,
    {
      params: download ? { download: 1 } : {},
      responseType: 'blob',
    }
  );

  return data;
};
export const reviewAgreement = async (id, reviewData) => {
  const { data } = await api.put(`/cases/${id}/agreement/review`, {
    data: reviewData,
  }); 

  return data;
}