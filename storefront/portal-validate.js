export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_EVIDENCE = 8;

export const PLAINTIFF_TYPES = [
  ["person", "شخص"],
  ["company", "شركة"],
  ["agent", "وكيل عن شخص آخر"],
];

export const DEFENDANT_TYPES = [
  ["person", "شخص"],
  ["company", "شركة"],
  ["institution", "مؤسسة"],
];

export const CASE_TYPES = [
  ["criminal", "جنائية"],
  ["civil", "مدنية"],
  ["labor", "عمالية"],
  ["financial", "مالية"],
  ["cheques", "شيكات"],
  ["personal", "أحوال شخصية"],
  ["other", "أخرى"],
];

export const YES_NO = [
  ["yes", "نعم"],
  ["no", "لا"],
];

export const INTAKE_UPDATE = "تم استلام طلب القضية وهو قيد المراجعة لدى المكتب.";
export const INTAKE_NOTICE = "تم تسجيل طلبك. سيراجع المكتب البيانات بسرية ويتواصل معك.";
export const CASE_STATUS = "قيد المراجعة";

const REQUIRED_FIELDS = [
  "fullName",
  "nationalId",
  "phone",
  "email",
  "address",
  "plaintiffType",
  "defendantType",
  "defendantName",
  "caseType",
  "description",
  "incidentDate",
  "incidentPlace",
  "relationship",
  "hasAmount",
  "priorComplaint",
  "hasWitnesses",
  "hasCorrespondence",
  "desiredOutcome",
];

const PLAINTIFF = new Set(PLAINTIFF_TYPES.map(([value]) => value));
const DEFENDANT = new Set(DEFENDANT_TYPES.map(([value]) => value));
const CASES = new Set(CASE_TYPES.map(([value]) => value));
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

export function caseTypeLabel(value) {
  return CASE_TYPES.find(([key]) => key === value)?.[1] || "غير محدد";
}

export function emptyCaseDraft() {
  return {
    fullName: "",
    nationalId: "",
    phone: "",
    email: "",
    address: "",
    plaintiffType: "",
    defendantType: "",
    defendantName: "",
    defendantId: "",
    defendantContact: "",
    caseType: "",
    description: "",
    incidentDate: "",
    incidentPlace: "",
    relationship: "",
    hasAmount: "",
    amount: "",
    priorComplaint: "",
    priorDetails: "",
    hasWitnesses: "",
    witnessDetails: "",
    hasCorrespondence: "",
    correspondenceDetails: "",
    desiredOutcome: "",
  };
}

function foldDigits(value) {
  return String(value ?? "").replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function cleanText(value) {
  return foldDigits(value).replace(/\s+/g, " ").trim();
}

export function normalizeCaseValues(raw) {
  const source = raw || {};
  const amountFlag = source.hasAmount === "yes" || source.hasAmount === "no" ? source.hasAmount : "";
  let amount = foldDigits(source.amount).replace(/٬/g, "").replace(/[،,]/g, ".").trim();
  if (amountFlag !== "yes") amount = "";
  const yesNo = (value) => (value === "yes" || value === "no" ? value : "");
  const priorComplaint = yesNo(source.priorComplaint);
  const hasWitnesses = yesNo(source.hasWitnesses);
  const hasCorrespondence = yesNo(source.hasCorrespondence);
  return {
    fullName: cleanText(source.fullName),
    nationalId: foldDigits(source.nationalId).replace(/\s+/g, "").trim(),
    phone: normalizePhone(source.phone),
    email: cleanText(source.email).toLowerCase(),
    address: cleanText(source.address),
    plaintiffType: PLAINTIFF.has(source.plaintiffType) ? source.plaintiffType : "",
    defendantType: DEFENDANT.has(source.defendantType) ? source.defendantType : "",
    defendantName: cleanText(source.defendantName),
    defendantId: foldDigits(source.defendantId).replace(/\s+/g, "").trim(),
    defendantContact: cleanText(source.defendantContact),
    caseType: CASES.has(source.caseType) ? source.caseType : "",
    description: String(source.description ?? "").trim(),
    incidentDate: String(source.incidentDate ?? "").trim(),
    incidentPlace: cleanText(source.incidentPlace),
    relationship: String(source.relationship ?? "").trim(),
    hasAmount: amountFlag,
    amount,
    priorComplaint,
    priorDetails: priorComplaint === "yes" ? String(source.priorDetails ?? "").trim() : "",
    hasWitnesses,
    witnessDetails: hasWitnesses === "yes" ? String(source.witnessDetails ?? "").trim() : "",
    hasCorrespondence,
    correspondenceDetails: hasCorrespondence === "yes" ? String(source.correspondenceDetails ?? "").trim() : "",
    desiredOutcome: String(source.desiredOutcome ?? "").trim(),
  };
}

export function contentTypeOf(file) {
  if (!file) return "";
  const type = String(file.type || "").toLowerCase();
  if (type === "image/jpg") return "image/jpeg";
  if (ALLOWED_TYPES.has(type)) return type;
  const name = String(file.name || "").toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

export function fileProblem(file) {
  if (!file) return "";
  if (!contentTypeOf(file)) return "صيغة الملف غير مدعومة. المسموح: PDF وJPG وJPEG وPNG.";
  if (!Number.isFinite(file.size) || file.size <= 0) return "الملف فارغ.";
  if (file.size > MAX_FILE_BYTES) return "حجم الملف أكبر من 8 ميغابايت.";
  return "";
}

function normalizePhone(value) {
  const raw = foldDigits(value).trim();
  const digits = raw.replace(/\D/g, "");
  return `${raw.startsWith("+") ? "+" : ""}${digits}`;
}

function optionalId(value, max) {
  if (!value) return "";
  if (value.length < 2 || value.length > max) return "أدخل بيانات كافية أو اترك الحقل فارغاً.";
  return "";
}

function detailProblem(flag, detail) {
  if (flag !== "yes" && flag !== "no") return "يرجى اختيار نعم أو لا.";
  if (flag === "no") return "";
  if (detail.length < 2) return "يرجى ذكر التفاصيل.";
  if (detail.length > 1500) return "النص طويل جداً.";
  return "";
}

export function dateProblem(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "يرجى إدخال تاريخ صحيح.";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return "يرجى إدخال تاريخ صحيح.";
  }
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (date > today) return "لا يمكن أن يكون تاريخ المشكلة في المستقبل.";
  if (year < 1900) return "يرجى إدخال تاريخ صحيح.";
  return "";
}

function identityProblem(values, files) {
  const idOk = /^[0-9A-Za-z]{5,20}$/.test(values.nationalId);
  const front = files?.idFront || null;
  const back = files?.idBack || null;
  if (values.nationalId && !idOk) return "رقم الهوية يجب أن يكون من 5 إلى 20 حرفاً أو رقماً.";
  if (!idOk && !front && !back) return "يرجى إدخال رقم الهوية أو رفع صورة الهوية (الوجه أو الخلف).";
  return "";
}

export function validateCase(raw, files = {}, accountEmail = "") {
  const values = normalizeCaseValues(raw);
  const errors = {};
  const set = (key, message) => {
    if (message) errors[key] = message;
  };

  set("fullName", values.fullName.length < 2 ? "يرجى إدخال الاسم الكامل." : values.fullName.length > 80 ? "الاسم طويل جداً." : "");
  set("nationalId", identityProblem(values, files));
  set("phone", /^\+?[0-9]{8,15}$/.test(values.phone) ? "" : "يرجى إدخال رقم هاتف صحيح.");
  set("email", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email) && values.email.length <= 120 ? "" : "يرجى إدخال بريد إلكتروني صحيح.");
  if (!errors.email && accountEmail && values.email !== String(accountEmail).trim().toLowerCase()) {
    errors.email = "يجب أن يطابق البريد الإلكتروني بريد الحساب الذي سجّلت الدخول به.";
  }
  set("address", values.address.length < 4 ? "يرجى إدخال مكان السكن والعنوان." : values.address.length > 300 ? "العنوان طويل جداً." : "");
  set("plaintiffType", values.plaintiffType ? "" : "يرجى اختيار صفة المدعي.");
  set("defendantType", values.defendantType ? "" : "يرجى اختيار نوع المدعى عليه.");
  set(
    "defendantName",
    values.defendantName.length < 2 ? "يرجى إدخال اسم المدعى عليه." : values.defendantName.length > 120 ? "الاسم طويل جداً." : "",
  );
  set("defendantId", optionalId(values.defendantId, 40));
  set("defendantContact", optionalId(values.defendantContact, 300));
  set("caseType", values.caseType ? "" : "يرجى اختيار نوع القضية.");
  set(
    "description",
    values.description.length < 20 ? "يرجى شرح المشكلة بتفصيل لا يقل عن 20 حرفاً." : values.description.length > 4000 ? "الشرح طويل جداً." : "",
  );
  set("incidentDate", dateProblem(values.incidentDate));
  set(
    "incidentPlace",
    values.incidentPlace.length < 2 ? "يرجى ذكر مكان وقوع المشكلة." : values.incidentPlace.length > 200 ? "المكان طويل جداً." : "",
  );
  set(
    "relationship",
    values.relationship.length < 2 ? "يرجى توضيح طبيعة العلاقة." : values.relationship.length > 1000 ? "النص طويل جداً." : "",
  );
  if (values.hasAmount !== "yes" && values.hasAmount !== "no") {
    errors.hasAmount = "يرجى توضيح إن كانت هناك مبالغ مالية.";
  } else if (values.hasAmount === "yes" && !/^[0-9]{1,12}(\.[0-9]{1,2})?$/.test(values.amount)) {
    errors.amount = "يرجى إدخال المبلغ بالأرقام.";
  }
  const prior = detailProblem(values.priorComplaint, values.priorDetails);
  if (prior) errors[values.priorComplaint === "yes" && values.priorComplaint ? "priorDetails" : "priorComplaint"] = prior;
  if (values.priorComplaint === "yes" && prior) errors.priorDetails = prior;
  const witnesses = detailProblem(values.hasWitnesses, values.witnessDetails);
  if (witnesses) errors[values.hasWitnesses === "yes" ? "witnessDetails" : "hasWitnesses"] = witnesses;
  const correspondence = detailProblem(values.hasCorrespondence, values.correspondenceDetails);
  if (correspondence) {
    errors[values.hasCorrespondence === "yes" ? "correspondenceDetails" : "hasCorrespondence"] = correspondence;
  }
  set(
    "desiredOutcome",
    values.desiredOutcome.length < 5 ? "يرجى ذكر النتيجة القانونية المطلوبة." : values.desiredOutcome.length > 1000 ? "النص طويل جداً." : "",
  );

  set("idFront", fileProblem(files.idFront));
  set("idBack", fileProblem(files.idBack));
  if ((files.evidence || []).length > MAX_EVIDENCE) {
    errors.evidence = "يمكن إرفاق 8 ملفات داعمة كحد أقصى.";
  } else {
    const evidenceError = (files.evidence || []).map(fileProblem).find(Boolean);
    set("evidence", evidenceError || "");
  }

  return errors;
}

export function completion(raw, files = {}) {
  const errors = validateCase(raw, files);
  const extra = Object.keys(errors).filter((key) => !REQUIRED_FIELDS.includes(key)).length;
  const total = REQUIRED_FIELDS.length + extra;
  const done = REQUIRED_FIELDS.filter((key) => !errors[key]).length;
  return {
    done,
    total,
    percent: total ? Math.round((100 * done) / total) : 0,
  };
}

export function safeFileName(name) {
  const base = String(name || "file")
    .split(/[/\\]/)
    .pop();
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return cleaned || "file";
}
