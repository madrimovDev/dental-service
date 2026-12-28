export type { ApiClient, ApiClientConfig } from './client.ts';
export { ApiError, createApiClient } from './client.ts';
export type {
  Endpoints,
  LabHubLabRecord,
  LabHubMessageRecord,
  LabHubPriceApprovalRecord,
  LabHubStatusRecord,
  LabOrderFileRecord,
  LabOrderHubFields,
} from './endpoints.ts';
export { createEndpoints } from './endpoints.ts';
// Generated (orval) — appointments
export type {
  CancelAppointmentResult,
  CreateAppointmentResult,
  GetAppointmentResult,
  ListAppointmentsResult,
  ListDoctorsResult,
  UpdateAppointmentResult,
} from './generated/appointments/appointments.ts';
export {
  cancelAppointment,
  createAppointment,
  getAppointment,
  getBookingContext,
  listAppointments,
  listDoctors,
  updateAppointment,
} from './generated/appointments/appointments.ts';
export type { GetRecentActivityResult, ListAuditLogResult } from './generated/audit/audit.ts';
// Generated (orval) — explicit re-export (coexistence: kolliziya nazorati)
export { getRecentActivity, listAuditLog } from './generated/audit/audit.ts';
export { startPhoneVerification } from './generated/auth/auth';
// Generated (orval) — auth
export type {
  BootstrapStatusResult,
  ChangePasswordResult,
  GetMeResult,
  GetWorkspaceBranchesResult,
  ListInvitationsResult,
  LoginResult,
  LogoutResult,
  RefreshResult,
  RegisterTenantResult,
  RegistrationEnabledResult,
  SwitchWorkspaceResult,
} from './generated/auth/auth.ts';
export {
  acceptInvitation,
  bootstrapStatus,
  changePassword,
  declineInvitation,
  getMe,
  getWorkspaceBranches,
  listInvitations,
  login,
  logout,
  refresh,
  registerTenant,
  registrationEnabled,
  switchWorkspace,
} from './generated/auth/auth.ts';
// Generated (orval) — shim'lardan almashtirilgan funksiyalar (v-shims)
export {
  getBackupStatus,
  restoreBackup,
  runBackup,
  updateBackupSettings,
} from './generated/backup/backup.ts';
export {
  confirmBookingRequest,
  declineBookingRequest,
  listBookingRequests,
} from './generated/booking-requests/booking-requests.ts';
export type {
  CreateBranchResult,
  DeleteBranchResult,
  GetBranchResult,
  ListBranchesResult,
  UpdateBranchResult,
} from './generated/branches/branches.ts';
export {
  createBranch,
  deleteBranch,
  getBranch,
  listBranches,
  updateBranch,
} from './generated/branches/branches.ts';
export { listCashierPendingVisits } from './generated/cashier/cashier';
// Generated (orval) — cashier
export type {
  CreateCashierTransactionResult,
  GetCashierDailySummaryResult,
  GetCashierPhotoSettingsResult,
  GetCashierPlanBalanceResult,
  GetCashierTransactionPhotoResult,
  GetCashierTransactionResult,
  ListCashierPatientPlansResult,
  ListCashierTransactionsResult,
  RefundCashierTransactionResult,
} from './generated/cashier/cashier.ts';
export {
  createCashierTransaction,
  getCashierDailySummary,
  getCashierPhotoSettings,
  getCashierPlanBalance,
  getCashierTransaction,
  getCashierTransactionPhoto,
  listCashierPatientPlans,
  listCashierTransactions,
  refundCashierTransaction,
} from './generated/cashier/cashier.ts';
// Generated (orval) — consent
export type {
  CreateConsentTemplateResult,
  GetConsentTemplateResult,
  ListConsentFormsResult,
  ListConsentTemplatesResult,
  SignConsentFormResult,
  UpdateConsentTemplateResult,
} from './generated/consent/consent.ts';
export {
  createConsentTemplate,
  getConsentTemplate,
  listConsentForms,
  listConsentTemplates,
  signConsentForm,
  updateConsentTemplate,
} from './generated/consent/consent.ts';
export { getDoctorPending } from './generated/dashboard/dashboard.ts';
// Generated (orval) — diagnoses
export type { ListDiagnosesResult } from './generated/diagnoses/diagnoses.ts';
export { listDiagnoses } from './generated/diagnoses/diagnoses.ts';
// Generated (orval) — expenses
export type {
  CreateExpenseCategoryResult,
  CreateExpenseResult,
  DeleteExpenseCategoryResult,
  DeleteExpenseResult,
  ExpenseSummaryResult,
  GetExpenseResult,
  ListExpenseCategoriesResult,
  ListExpensesResult,
  UpdateExpenseCategoryResult,
  UpdateExpenseResult,
} from './generated/expenses/expenses.ts';
export {
  createExpense,
  createExpenseCategory,
  deleteExpense,
  deleteExpenseCategory,
  expenseSummary,
  getExpense,
  listExpenseCategories,
  listExpenses,
  updateExpense,
  updateExpenseCategory,
} from './generated/expenses/expenses.ts';
// Generated (orval) — lab-orders
export type {
  CreateLabOrderResult,
  GetLabOrderResult,
  ListLabOrdersResult,
  ListOverdueLabOrdersResult,
  UpdateLabOrderResult,
} from './generated/lab-orders/lab-orders.ts';
export {
  createLabOrder,
  getLabOrder,
  listLabOrders,
  listOverdueLabOrders,
  updateLabOrder,
} from './generated/lab-orders/lab-orders.ts';
// Generated (orval) — license
export type { GetLicenseStatusResult, RecheckLicenseResult } from './generated/license/license.ts';
export { getLicenseStatus, recheckLicense } from './generated/license/license.ts';
export type {
  BackupFile,
  BackupStatus,
  BookingContext,
  BookingRequest,
  BookingRequestList,
  DebtAgingReport,
  DoctorPending,
  ExpiringStockBatch,
  MedicalRecord,
  OwnerTodayReport,
  PatientPhoneCheck,
  PayrollAdjustment,
  PnlReport,
  StockAutoDeduction,
  TenantReadiness,
  WorkspaceBranches,
  WorkspaceBranchesBranchesItem,
} from './generated/model';
// Generated model types — appointments, services, queue, notifications, schedule
// QueueTicketStatus re-exported under both names for backward compatibility
export type {
  AddTreatmentStageBody,
  AllergyEntry,
  Appointment,
  AppointmentStatsReport,
  AppointmentStatus,
  AuditListResponse,
  AuditListResponseMeta,
  AuditLogEntry,
  AuditLogEntryAfter,
  AuditLogEntryBefore,
  Availability,
  AvailabilitySlot,
  Branch,
  BranchAvailability,
  BranchDeleteResult,
  BranchWorkHours,
  BranchWorkHoursAnyOf,
  BranchWorkHoursAnyOfTwo,
  CancelAppointment200,
  CancelAppointmentBody,
  CashierPatientPlan,
  CashierPatientPlanStatus,
  CashierPhoto,
  CashierPhotoSettings,
  CashierPhotoSkippedReason,
  CashierTransaction,
  CashierTransactionPaymentMethod as PaymentMethod,
  CashierTransactionStatus as TransactionStatus,
  CashierTransactionType as TransactionType,
  CheckInCandidate,
  CheckInCandidateStatus,
  ConsentForm,
  ConsentFormType,
  ConsentTemplate,
  ConsentTemplateType,
  CreateAppointment201,
  CreateAppointmentBody,
  CreateBranch201,
  CreateBranchBody,
  CreateBranchBodyWorkHours,
  CreateBranchBodyWorkHoursAnyOf,
  CreateBranchBodyWorkHoursAnyOfTwo,
  CreateConsentTemplate201,
  CreateConsentTemplateBody,
  CreateConsentTemplateBodyType,
  CreateLabOrder201,
  CreateLabOrderBody,
  CreateLabOrderBodyItemsItem,
  CreateLabOrderBodyOrderType,
  CreatePayrollRun201,
  CreatePayrollRunBody,
  CreatePrescription201,
  CreatePrescriptionBody,
  CreatePrescriptionBodyItemsItem,
  CreateQueueTicket201,
  CreateQueueTicketBody,
  CreateRecall,
  CreateRecall201,
  CreateRole201,
  CreateRoleBody,
  CreateService201,
  CreateServiceBody,
  CreateServiceCategory201,
  CreateServiceCategoryBody,
  CreateTimeOff,
  CreateTimeOff201,
  CreateToothChart201,
  CreateToothChartBody,
  CreateToothChartBodyStatesItem,
  CreateToothChartBodyStatesItemState,
  CreateToothChartBodyStatesItemSurface,
  CreateTreatmentPlan201,
  CreateTreatmentPlanBody,
  CreateTreatmentPlanBodyStagesItem,
  CreateVisitNote201,
  CreateVisitNoteBody,
  DailySummary,
  DeleteAssignmentResult,
  DeleteBranch200,
  DeletePrescription200,
  DeleteRole200,
  DeleteService200,
  DeleteServiceCategory200,
  DeleteTimeOff200,
  DeleteUserAssignment200,
  DentalAnalyticsReport,
  Diagnosis,
  DoctorAvailability,
  DoctorListItem,
  DoctorWorkloadRow,
  ErrorResponse,
  ErrorResponseError,
  ErrorResponseErrorDetails,
  Expense,
  ExpenseCategory,
  ExpenseSummary,
  FinalizePayrollRun200,
  GetAppointment200,
  GetAvailability200,
  GetAvailabilityParams,
  GetBranch200,
  GetBranchAvailabilityParams,
  GetCheckInCandidates200,
  GetCheckInCandidatesParams,
  GetConsentTemplate200,
  GetDoctorWorkingHours200,
  GetDoctorWorkingHoursParams,
  GetLabOrder200,
  GetLatestToothChart200,
  GetPayrollRun200,
  GetPrescription200,
  GetQueueToday200,
  GetQueueTodayParams,
  GetRecallSummary200,
  GetRecallSummaryParams,
  GetRole200,
  GetService200,
  GetTenant200,
  IntegrationsTestInput,
  IntegrationsTestResult,
  LabOrder,
  LabOrderItemsItem,
  LabOrderOrderType,
  LabOrderStatus,
  ListAppointments200,
  ListAppointmentsParams,
  ListAuditLog200,
  ListAuditLogParams,
  ListBranches200,
  ListCashierPatientPlans200,
  ListCashierPatientPlansParams,
  ListConsentForms200,
  ListConsentFormsParams,
  ListConsentTemplates200,
  ListConsentTemplatesParams,
  ListConsentTemplatesType,
  ListDiagnoses200,
  ListDiagnosesParams,
  ListDoctors200,
  ListLabOrders200,
  ListLabOrdersParams,
  ListLabOrdersStatus,
  ListNotifications200,
  ListNotificationsParams,
  ListPatientRecalls200,
  ListPayrollRuns200,
  ListPermissions200,
  ListPrescriptions200,
  ListPrescriptionsParams,
  ListRecalls200,
  ListRecallsParams,
  ListRecallsStatus,
  ListRoles200,
  ListServiceCategories200,
  ListServices200,
  ListTimeOff200,
  ListTimeOffParams,
  ListToothCharts200,
  ListTreatmentPlans200,
  ListTreatmentPlansParams,
  ListUserAssignments200,
  ListVisitNotes200,
  ListVisitNotesParams,
  MarkAllNotificationsRead200,
  MarkNotificationRead200,
  MarkRecallContacted,
  MarkRecallContacted200,
  MedicalRecordHistoryEntry,
  NoShowStrike,
  Notification,
  NotificationMarkAllReadResult,
  NotificationMarkReadResult,
  NotificationsFeed,
  NotificationsFeedMeta,
  OneCExportRow,
  Patient,
  PatientDetail as PatientDetailDto,
  PatientEmergencyContact,
  PatientGender as Gender,
  PatientImage,
  PatientListItem,
  PatientNoShowStrikeSummary,
  PatientRelativeView,
  PatientVisit,
  PayrollLine,
  PayrollRun,
  PayrollRunStatus,
  PayrollRunWithLines,
  PayrollRunWithLinesAllOf,
  PermissionDef,
  PlanBalance,
  PlanCompletionReport,
  Prescription,
  PrescriptionDeleteResult,
  PrescriptionItem,
  PutDoctorWorkingHours200,
  PutWorkingHours,
  QueueTicket,
  QueueTicketStatus,
  QueueTicketStatus as QueueStatus,
  RecallDto,
  RecallDtoReason,
  RecallDtoSource,
  RecallSummary,
  RecordCompletedWorkBody,
  RecordCompletedWorkBodyItemsItem,
  ResetPasswordResponse,
  ResetUserPassword200,
  RevenueReport,
  Role,
  RoleDeleteResult,
  RolePermissionsResult,
  RoleWithPermissions,
  Service,
  ServiceCategory,
  ServiceCategoryDeleteResult,
  ServiceDeleteResult,
  ServiceMaterial,
  ServicePrice,
  ServiceWithPrices,
  ServiceWithPricesAllOf,
  SetRolePermissions200,
  SetRolePermissionsBody,
  SetServicePrice201,
  SetServicePriceBody,
  SignConsentForm201,
  SignConsentFormBody,
  SignConsentFormBodyLanguage,
  SignConsentFormBodyType,
  SignTreatmentPlanConsentBody,
  StaffName,
  StaffProfile,
  StaffProfileEmploymentStatus,
  StageBalance,
  StockBatch,
  StockItem,
  StockItemWithLowStock,
  StockMovement,
  StockMovementType,
  Tenant,
  TenantSettings,
  TenantSubscriptionStatus,
  TenantVertical,
  TimeOffDto,
  TimeOffDtoType,
  ToothChart,
  ToothChartWithStates,
  ToothChartWithStatesAllOf,
  ToothStateEntry,
  ToothStateEntryState,
  ToothStateEntrySurface,
  TransferTenantOwnership200,
  TransferTenantOwnershipBody,
  TreatmentCompletedWork,
  TreatmentPlan,
  TreatmentPlanEstimate,
  TreatmentPlanEstimateStage,
  TreatmentPlanEstimateStageAcceptance,
  TreatmentPlanEstimateStageStatus,
  TreatmentPlanStatus,
  TreatmentPlanWithStages,
  TreatmentPlanWithStagesAllOf,
  TreatmentStage,
  TreatmentStageAcceptance,
  TreatmentStageStatus,
  UpdateAppointment200,
  UpdateAppointmentBody,
  UpdateAppointmentBodyStatus,
  UpdateBranch200,
  UpdateBranchBody,
  UpdateBranchBodyWorkHours,
  UpdateBranchBodyWorkHoursAnyOf,
  UpdateBranchBodyWorkHoursAnyOfTwo,
  UpdateConsentTemplate200,
  UpdateConsentTemplateBody,
  UpdateConsentTemplateBodyType,
  UpdateLabOrder200,
  UpdateLabOrderBody,
  UpdateLabOrderBodyItemsItem,
  UpdateLabOrderBodyOrderType,
  UpdateLabOrderBodyStatus,
  UpdatePrescription200,
  UpdatePrescriptionBody,
  UpdatePrescriptionBodyItemsItem,
  UpdateQueueTicketStatus200,
  UpdateQueueTicketStatusBody,
  UpdateQueueTicketStatusBodyStatus,
  UpdateRecall,
  UpdateRecall200,
  UpdateRole200,
  UpdateRoleBody,
  UpdateService200,
  UpdateServiceBody,
  UpdateServiceCategory200,
  UpdateServiceCategoryBody,
  UpdateTenant200,
  UpdateTenantBody,
  UpdateTenantBodyDefaultLanguage,
  UpdateTenantSettings200,
  UpdateTenantSettingsBody,
  UpdateTreatmentPlan200,
  UpdateTreatmentPlanBody,
  UpdateTreatmentPlanBodyStatus,
  UpdateTreatmentStage200,
  UpdateTreatmentStageBody,
  UpdateTreatmentStageBodyAcceptance,
  UpdateTreatmentStageBodyStatus,
  UpdateUserAssignment200,
  UpdateUserAssignmentBody,
  UpdateVisitNote200,
  UpdateVisitNoteBody,
  UpsertUserProfile200,
  UpsertUserProfileBody,
  UpsertUserProfileBodyEmploymentStatus,
  UserAssignment,
  UserAssignmentRow,
  VisitNote,
  VisitNoteTemplate,
  WaiveNoShowStrikeBody,
  WorkingHoursSegment,
  WorkingHoursSegmentDto,
} from './generated/model/index.ts';
// CreateTimeOffType is a runtime const enum (value export for option lists).
// Recall enums are runtime const enums (value export for option/select lists).
export {
  CreateRecallReason,
  CreateTimeOffType,
  RecallDtoStatus,
  UpdateRecallStatus,
} from './generated/model/index.ts';
export type { LicenseStatus } from './generated/model/licenseStatus.ts';
// Generated (orval) — no-show-strikes (CLI-474 L7)
export {
  getPatientNoShowStrikes,
  waiveNoShowStrike,
} from './generated/no-show-strikes/no-show-strikes.ts';
// Generated (orval) — notifications
export type {
  ListNotificationsResult,
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
} from './generated/notifications/notifications.ts';
export {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './generated/notifications/notifications.ts';
// Generated (orval) — patient-images (READ + JSON mutatsiya; upload hand `api.upload()`'da qoladi)
export type {
  DeletePatientImageResult,
  GetPatientImageResult,
  ListPatientImagesResult,
  UpdatePatientImageResult,
} from './generated/patient-images/patient-images.ts';
export {
  deletePatientImage,
  getPatientImage,
  listPatientImages,
  updatePatientImage,
} from './generated/patient-images/patient-images.ts';
export { importPatients } from './generated/patients/patients';
// Generated (orval) — patients
export type {
  AddPatientEmergencyContactResult,
  AddPatientRelativeResult,
  ArchivePatientResult,
  CreatePatientResult,
  GetMedicalRecordHistoryResult,
  GetMedicalRecordResult,
  GetPatientBalanceResult,
  GetPatientResult,
  ListPatientEmergencyContactsResult,
  ListPatientRelativesResult,
  ListPatientsResult,
  ListPatientVisitsResult,
  RemovePatientEmergencyContactResult,
  RemovePatientRelativeResult,
  SetPatientPhotoResult,
  UpdateMedicalRecordResult,
  UpdatePatientResult,
} from './generated/patients/patients.ts';
export {
  addPatientEmergencyContact,
  addPatientRelative,
  archivePatient,
  checkPatientPhone,
  confirmMedicalRecord,
  createPatient,
  getMedicalRecord,
  getMedicalRecordHistory,
  getPatient,
  getPatientBalance,
  listPatientEmergencyContacts,
  listPatientRelatives,
  listPatients,
  listPatientVisits,
  removePatientEmergencyContact,
  removePatientRelative,
  setPatientPhoto,
  unlinkPatientTelegram,
  updateMedicalRecord,
  updatePatient,
} from './generated/patients/patients.ts';
// Generated (orval) — payroll
export type {
  CreatePayrollRunResult,
  FinalizePayrollRunResult,
  GetPayrollRunResult,
  ListPayrollRunsResult,
  ListPayrollStaffNamesResult,
} from './generated/payroll/payroll.ts';
export {
  createPayrollRun,
  finalizePayrollRun,
  getPayrollRun,
  listPayrollRunAdjustments,
  listPayrollRuns,
  listPayrollStaffNames,
} from './generated/payroll/payroll.ts';
// Generated (orval) — permissions
export type { ListPermissionsResult } from './generated/permissions/permissions.ts';
export { listPermissions } from './generated/permissions/permissions.ts';
// Generated (orval) — prescriptions
export type {
  CreatePrescriptionResult,
  DeletePrescriptionResult,
  GetPrescriptionResult,
  ListPrescriptionsResult,
  UpdatePrescriptionResult,
} from './generated/prescriptions/prescriptions.ts';
export {
  createPrescription,
  deletePrescription,
  getPrescription,
  listPrescriptions,
  updatePrescription,
} from './generated/prescriptions/prescriptions.ts';
// Generated (orval) — queue
export type {
  CreateQueueTicketResult,
  GetCheckInCandidatesResult,
  GetQueueTodayResult,
  UpdateQueueTicketStatusResult,
} from './generated/queue/queue.ts';
export {
  callOwnQueueTicket,
  createQueueTicket,
  getCheckInCandidates,
  getQueueToday,
  updateQueueTicketStatus,
} from './generated/queue/queue.ts';
// Generated (orval) — recalls
export type {
  CreateRecallResult,
  GetRecallSummaryResult,
  ListPatientRecallsResult,
  ListRecallsResult,
  MarkRecallContactedResult,
  UpdateRecallResult,
} from './generated/recalls/recalls.ts';
export {
  createRecall,
  getRecallSummary,
  listPatientRecalls,
  listRecalls,
  markRecallContacted,
  updateRecall,
} from './generated/recalls/recalls.ts';
export { getReportBranches } from './generated/reports/reports';
// Generated (orval) — reports
export type {
  GetAppointmentStatsReportResult,
  GetDentalAnalyticsReportResult,
  GetDoctorWorkloadReportResult,
  GetOneCExportResult,
  GetPlanCompletionReportResult,
  GetRevenueReportResult,
} from './generated/reports/reports.ts';
export {
  getAppointmentStatsReport,
  getDebtAgingReport,
  getDentalAnalyticsReport,
  getDoctorWorkloadReport,
  getOneCExport,
  getOwnerTodayReport,
  getPlanCompletionReport,
  getPnlReport,
  getRevenueReport,
} from './generated/reports/reports.ts';
// Generated (orval) — roles
export type {
  CreateRoleResult,
  DeleteRoleResult,
  GetRoleResult,
  ListRolesResult,
  SetRolePermissionsResult,
  UpdateRoleResult,
} from './generated/roles/roles.ts';
export {
  createRole,
  deleteRole,
  getRole,
  listRoles,
  setRolePermissions,
  updateRole,
} from './generated/roles/roles.ts';
// Generated (orval) — schedule (working-hours, time-off, availability)
export type {
  CreateTimeOffResult,
  DeleteTimeOffResult,
  GetAvailabilityResult,
  GetBranchAvailabilityResult,
  GetDoctorWorkingHoursResult,
  ListTimeOffResult,
  PutDoctorWorkingHoursResult,
} from './generated/schedule/schedule.ts';
export {
  createTimeOff,
  deleteTimeOff,
  getAvailability,
  getBranchAvailability,
  getDoctorWorkingHours,
  listTimeOff,
  putDoctorWorkingHours,
} from './generated/schedule/schedule.ts';
// Generated (orval) — service-categories
export type {
  CreateServiceCategoryResult,
  DeleteServiceCategoryResult,
  ListServiceCategoriesResult,
  UpdateServiceCategoryResult,
} from './generated/service-categories/service-categories.ts';
export {
  createServiceCategory,
  deleteServiceCategory,
  listServiceCategories,
  updateServiceCategory,
} from './generated/service-categories/service-categories.ts';
// Generated (orval) — services
export type {
  CreateServiceResult,
  DeleteServiceResult,
  GetServiceResult,
  ListServicesResult,
  SetServicePriceResult,
  UpdateServiceResult,
} from './generated/services/services.ts';
export {
  createService,
  deleteService,
  getService,
  listServices,
  setServicePrice,
  updateService,
} from './generated/services/services.ts';
// Generated (orval) — stock
export type {
  CreateStockBatchResult,
  CreateStockBomResult,
  CreateStockItemResult,
  CreateStockMovementResult,
  GetStockItemResult,
  ListExpiringStockBatchesResult,
  ListStockBatchesResult,
  ListStockBomResult,
  ListStockItemsResult,
  ListStockMovementsResult,
  RemoveStockBomResult,
  UpdateStockItemResult,
} from './generated/stock/stock.ts';
export {
  createStockBatch,
  createStockBom,
  createStockItem,
  createStockMovement,
  getStockItem,
  listExpiringStockBatches,
  listStockAutoDeductionsToday,
  listStockBatches,
  listStockBom,
  listStockItems,
  listStockMovements,
  removeStockBom,
  updateStockItem,
} from './generated/stock/stock.ts';
export type {
  GetTenantResult,
  TransferTenantOwnershipResult,
  UpdateTenantResult,
} from './generated/tenant/tenant.ts';
export {
  getTenant,
  transferTenantOwnership,
  updateTenant,
} from './generated/tenant/tenant.ts';
export type {
  GetTenantSettingsResult,
  GetTenantVerticalResult,
  TestTenantIntegrationResult,
  UpdateTenantSettingsResult,
} from './generated/tenant-settings/tenant-settings.ts';
export {
  getTenantReadiness,
  getTenantSettings,
  getTenantVertical,
  testTenantIntegration,
  updateTenantSettings,
} from './generated/tenant-settings/tenant-settings.ts';
// Generated (orval) — tooth-charts
export type {
  CreateToothChartResult,
  GetLatestToothChartResult,
  ListToothChartsResult,
} from './generated/tooth-charts/tooth-charts.ts';
export {
  createToothChart,
  getLatestToothChart,
  listToothCharts,
} from './generated/tooth-charts/tooth-charts.ts';
// Generated (orval) — treatment-plans
export type {
  AddTreatmentStageResult,
  CreateTreatmentPlanResult,
  GetTreatmentPlanEstimateResult,
  GetTreatmentPlanResult,
  ListTreatmentPlansResult,
  RecordCompletedWorkResult,
  SignTreatmentPlanConsentResult,
  UpdateTreatmentPlanResult,
  UpdateTreatmentStageResult,
} from './generated/treatment-plans/treatment-plans.ts';
export {
  addTreatmentStage,
  createTreatmentPlan,
  getTreatmentPlan,
  getTreatmentPlanEstimate,
  listTreatmentPlans,
  recordCompletedWork,
  signTreatmentPlanConsent,
  updateTreatmentPlan,
  updateTreatmentStage,
} from './generated/treatment-plans/treatment-plans.ts';
export { listGrantableRoles } from './generated/users/users';
// Generated (orval) — users
export type {
  AddUserAssignmentResult,
  DeleteUserAssignmentResult,
  GetUserProfileResult,
  InviteUserResult,
  ListUserAssignmentsResult,
  ResetUserPasswordResult,
  UpdateUserAssignmentResult,
  UpsertUserProfileResult,
} from './generated/users/users.ts';
export {
  addUserAssignment,
  deleteUserAssignment,
  getUserProfile,
  inviteUser,
  listUserAssignments,
  resetUserPassword,
  updateUserAssignment,
  upsertUserProfile,
} from './generated/users/users.ts';
// Generated (orval) — visit-note-templates (UI-D4: shablonlar tanlagichi)
export type { ListVisitNoteTemplatesResult } from './generated/visit-note-templates/visit-note-templates.ts';
export { listVisitNoteTemplates } from './generated/visit-note-templates/visit-note-templates.ts';
// Generated (orval) — visit-notes
export type {
  CreateVisitNoteResult,
  GetVisitNoteResult,
  ListVisitNotesResult,
  UpdateVisitNoteResult,
} from './generated/visit-notes/visit-notes.ts';
export {
  createVisitNote,
  getVisitNote,
  listVisitNotes,
  signVisitNote,
  updateVisitNote,
} from './generated/visit-notes/visit-notes.ts';
export type { CustomInstanceConfig } from './mutator.ts';
export { configureClient, customInstance, fetchBlob, isClientConfigured } from './mutator.ts';
export * from './types-clinical.ts';
export * from './types-m5.ts';
