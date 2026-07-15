/*
 * =====================================================
 * غرفة استعلامات متطوعي أسر صناع الحياة
 * Google Apps Script - Backend
 * =====================================================
 *
 * طريقة النشر (Deployment Instructions):
 * -------------------------------------------------
 * 1. افتح Google Apps Script من شريط الجوانب في Google Sheets
 *    أو من: https://script.google.com
 * 2. أنشئ مشروع جديد الصق كود هذا الملف في Code.gs
 * 3. اضغط على "Deploy" > "New deployment"
 * 4. اختر النوع: "Web app"
 * 5. في "Execute as": اختر "Me" (حسابك الخاص)
 * 6. في "Who has access": اختر "Anyone" (أي شخص)
 * 7. اضغط "Deploy" وانسخ الرابط النهائي
 * 8. الصق الرابط في ملف script.js المتغير API_URL
 *
 * ملاحظات مهمة:
 * - عند كل تعديل على الكود، أعد النشر via "Manage deployments" > Edit
 * - الشيت يجب أن يكون مفتوح ويحتوي على البيانات المطلوبة
 * - الهيدرز (الصف الأول) يجب أن يحتوي على الأعمدة المطلوبة بالعربي
 */

/**
 * الدالة الرئيسية doGet - تستقبل طلبات GET
 * @param {Object} e - كائن يحتوي على parameters من الرابط
 * @returns {ContentService} - استجابة JSON
 */
function doGet(e) {
  try {
    // استخراج parameter رقم الهوية من الرابط
    var nationalId = (e.parameter.nationalId || "").trim();

    // التحقق من أن الرقم غير فارغ
    if (!nationalId) {
      return ContentService.createTextOutput(
        JSON.stringify({ found: false, error: "missing_national_id" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // فتح الشيت النشط
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();

    // قراءة كل البيانات (بما في ذلك الهيدرز)
    var allData = sheet.getDataRange().getValues();

    // إذا كانت البيانات فارغة أو تحتوي على هيدر فقط
    if (allData.length < 2) {
      return ContentService.createTextOutput(
        JSON.stringify({ found: false })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // الهيدر هو الصف الأول
    var headers = allData[0];

    // بناء قائمة بأسماء الأعمدة المطلوبة إرجاعها (بالعربي)
    var allowedHeaders = [
      "الاسم باللغة العربية (رباعي)",
      "رقم الموبايل",
      "رقم الواتساب",
      "المحافظة",
      "المركز",
      "السن",
      "النوع",
      "الجنسية",
      "الحالة الدراسية",
      "الكلية والتخصص",
      "الفرقة",
      "البريد الالكتروني",
      "هل تعمل ؟",
      "ما هو عملك ؟",
      "عدد الايام المتاح المشاركة بها",
      "عدد الساعات المتاح المشاركة بها",
      "ما هي المهارات او الخبرات التى تمتلكها والتى يمكن ان تفيد فريقنا التطوعى؟",
      "تاريخ تطوعك بصناع الحياة",
      "دورك الحالي في صناع الحياة",
      "اللجنة/ملف"
    ];

    // بناء mapping من الاسم العربي للمفتاح الإنجليزي
    var headerToKey = {
      "الاسم باللغة العربية (رباعي)": "name",
      "رقم الموبايل": "phone",
      "رقم الواتساب": "whatsapp",
      "المحافظة": "governorate",
      "المركز": "center",
      "السن": "age",
      "النوع": "gender",
      "الجنسية": "nationality",
      "الحالة الدراسية": "studyStatus",
      "الكلية والتخصص": "college",
      "الفرقة": "year",
      "البريد الالكتروني": "email",
      "هل تعمل ؟": "isWorking",
      "ما هو عملك ؟": "job",
      "عدد الايام المشاركة بها": "availableDays",
      "عدد الايام المتاح المشاركة بها": "availableDays",
      "عدد الساعات المشاركة بها": "availableHours",
      "عدد الساعات المتاح المشاركة بها": "availableHours",
      "ما هي المهارات او الخبرات التى تمتلكها والتى يمكن ان تفيد فريقنا التطوعى؟": "skills",
      "ما هي المهارات أو الخبرات التى تمتلكها والتى يمكن أن تفيد فريقنا التطوعى؟": "skills",
      "تاريخ تطوعك بصناع الحياة": "volunteerJoinDate",
      "دورك الحالي في صناع الحياة": "currentRole",
      "اللجنة/ملف": "committee"
    };

    // بناء قائمة بأسماء الأعمدة المستبعدة (الحساسة)
    var excludedHeaders = [
      "رقم الهوية الوطنية",
      "رقم البطاقة للمصريين",
      "هل لديك إعاقة؟",
      "نوع الإعاقة",
      "نسبة الإعاقة",
      "هل تحتاج مساندة خاصة؟",
      "صورة كارت الخدمات المتكاملة",
      "صورة البطاقة",
      "الصورة الشخصية",
      "دورك الحالي على مستوى",
      "ما هو دورك؟",
      "اسرية الجامعة",
      "_id",
      "_uuid",
      "_submission_time",
      "_submitted_by",
      "_validation_status"
    ];

    // البحث في جميع الأعمدة التي اسمها "رقم الهوية الوطنية"
    // نبحث بالـ index لأن العمودين بنفس الاسم
    var nationalIdColumnIndices = [];
    for (var h = 0; h < headers.length; h++) {
      var headerStr = String(headers[h]).trim();
      // التحقق من أن العمود يحتوي على "رقم الهوية الوطنية" أو "رقم البطاقة للمصريين"
      if (headerStr === "رقم الهوية الوطنية" || headerStr === "رقم البطاقة للمصريين") {
        nationalIdColumnIndices.push(h);
      }
    }

    // إذا لم نجد أي عمود للرقم القومي
    if (nationalIdColumnIndices.length === 0) {
      return ContentService.createTextOutput(
        JSON.stringify({ found: false, error: "national_id_column_not_found" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // البحث في صفوف البيانات
    var foundRow = null;
    for (var r = 1; r < allData.length; r++) {
      for (var c = 0; c < nationalIdColumnIndices.length; c++) {
        var colIdx = nationalIdColumnIndices[c];
        var cellValue = String(allData[r][colIdx]).trim();

        // المقارنة كنصوص لأن بعض الأرقام قد تكون Scientific notation
        if (cellValue === nationalId) {
          foundRow = allData[r];
          break;
        }
      }
      if (foundRow) break;
    }

    // إذا لم يتم العثور على تطابق
    if (!foundRow) {
      return ContentService.createTextOutput(
        JSON.stringify({ found: false })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // بناء كائن البيانات من الصف المعثور عليه
    var data = {};
    for (var h = 0; h < headers.length; h++) {
      var headerName = String(headers[h]).trim();

      // تخطي الأعمدة المستبعدة (الحساسة)
      var isExcluded = false;
      for (var ex = 0; ex < excludedHeaders.length; ex++) {
        if (headerName.indexOf(excludedHeaders[ex]) !== -1 || excludedHeaders[ex].indexOf(headerName) !== -1) {
          isExcluded = true;
          break;
        }
      }
      if (isExcluded) continue;

      // تخطي الأعمدة غير المطلوبة
      if (!headerToKey[headerName]) continue;

      // إضافة القيمة بالمفتاح الإنجليزي
      var value = foundRow[h];
      // تحويل القيم النصية
      if (value === null || value === undefined) {
        data[headerToKey[headerName]] = "";
      } else {
        data[headerToKey[headerName]] = String(value);
      }
    }

    // إرجاع النتيجة
    return ContentService.createTextOutput(
      JSON.stringify({ found: true, data: data })
    ).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    // معالجة أي خطأ غير متوقع
    return ContentService.createTextOutput(
      JSON.stringify({ found: false, error: "server_error" })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
