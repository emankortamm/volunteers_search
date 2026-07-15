/*
 * =====================================================
 * غرفة استعلامات متطوعي أسر صناع الحياة
 * ملف الـ JavaScript (Frontend Logic)
 * =====================================================
 *
 * تعليمات الاستخدام:
 * - غيّر قيمة API_URL أدناه بالرابط الذي حصلت عليه من نشر Google Apps Script
 * - عند النشر: Execute as = Me, Who has access = Anyone
 */

// ===== رابط Google Apps Script API =====
// الصق رابط Web App الخاص بك هنا
const API_URL = "https://script.google.com/macros/s/AKfycbypNWh3Qu52nWc0YGk5bJDeAo-AdMDLTgRmC9kP4xDzSrnuWWXl4V88sdVI1GQsNF3z/exec";

// ===== عناصر DOM =====
const nationalIdInput = document.getElementById('nationalIdInput');   // حقل الإدخال
const searchBtn = document.getElementById('searchBtn');               // زرار البحث
const loadingText = document.getElementById('loadingText');           // نص التحميل
const errorBox = document.getElementById('errorBox');                 // صندوق الخطأ
const errorMessage = document.getElementById('errorMessage');        // رسالة الخطأ
const resultCard = document.getElementById('resultCard');             // كارد النتيجة
const showMoreBtn = document.getElementById('showMoreBtn');           // زرار عرض المزيد
const moreSection = document.getElementById('moreSection');           // القسم الإضافي
const themeToggle = document.getElementById('themeToggle');           // زرار تبديل الوضع

// حالة لتتبع ما إذا كان هناك طلب شغال حالياً
let isSearching = false;

// آخر رقم تم البحث عنه (لمنع الطلبات المكررة)
let lastSearchedId = '';

// قائمة الحقول الأساسية التي تظهر في القسم الرئيسي
const mainFields = ['name', 'phone', 'whatsapp', 'age', 'gender', 'nationality', 'studyStatus', 'college', 'year'];

// قائمة الحقول الإضافية التي تظهر في القسم المخفي
const moreFields = ['email', 'isWorking', 'job', 'availableDays', 'availableHours', 'skills', 'volunteerJoinDate', 'currentRole', 'committee'];

// =====================================================
// ===== إدارة الوضع الليلي/النهاري (Dark/Light Mode) =====
// =====================================================

/**
 * تطبيق الوضع المحفوظ من localStorage
 * يستخدم 'dark' أو 'light' أو يعتمد على تفضيلات النظام
 */
function applySavedTheme() {
    var savedTheme = localStorage.getItem('theme');

    if (savedTheme === 'dark') {
        // إذا كان المحفوظ هو الوضع الليلي
        document.body.classList.add('dark-mode');
    } else if (savedTheme === 'light') {
        // إذا كان المحفوظ هو الوضع النهاري
        document.body.classList.remove('dark-mode');
    } else {
        // إذا لم يكن هناك تفضيل محفوظ، نعتمد على تفضيلات النظام
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.body.classList.add('dark-mode');
        } else {
            document.body.classList.remove('dark-mode');
        }
    }
}

/**
 * تبديل الوضع بين الليلي والنهاري
 */
function toggleTheme() {
    var isDark = document.body.classList.contains('dark-mode');

    if (isDark) {
        // التبديل من ليلي إلى نهاري
        document.body.classList.remove('dark-mode');
        localStorage.setItem('theme', 'light');
    } else {
        // التبديل من نهاري إلى ليلي
        document.body.classList.add('dark-mode');
        localStorage.setItem('theme', 'dark');
    }
}

// تطبيق الوضع المحفوظ فور تحميل الصفحة
applySavedTheme();

// ربط زرار التبديل بالدالة
themeToggle.addEventListener('click', function() {
    toggleTheme();
});

// =====================================================
// ===== وظائف البحث (محفوظة كما هي بالضبط) =====
// =====================================================

/**
 * إظهار حالة الخطأ
 * @param {string} message - رسالة الخطأ المراد عرضها
 */
function showError(message) {
    resultCard.style.display = 'none';
    resultCard.classList.remove('shake');
    errorMessage.textContent = message;
    errorBox.style.display = 'flex';
    errorBox.classList.add('shake');
    setTimeout(function() { errorBox.classList.remove('shake'); }, 500);
}

/**
 * إخفاء رسالة الخطأ
 */
function hideError() {
    errorBox.style.display = 'none';
    errorMessage.textContent = '';
}

/**
 * إظهار حالة التحميل مع نص "Loading..."
 */
function showLoading() {
    isSearching = true;
    searchBtn.disabled = true;
    searchBtn.querySelector('.btn-text').style.display = 'none';
    searchBtn.querySelector('.btn-spinner').style.display = 'inline-flex';
    loadingText.style.display = 'flex';
    resultCard.style.display = 'none';
    hideError();
}

/**
 * إخفاء حالة التحميل
 */
function hideLoading() {
    isSearching = false;
    searchBtn.disabled = false;
    searchBtn.querySelector('.btn-text').style.display = 'inline';
    searchBtn.querySelector('.btn-spinner').style.display = 'none';
    loadingText.style.display = 'none';
}

/**
 * تنسيق التاريخ بصيغة DD/MM/YYYY
 * يتعامل مع كائن Date أو نص تاريخ من Google Sheets
 * @param {string} dateStr - قيمة التاريخ الخام
 * @returns {string} - التاريخ بتنسيق DD/MM/YYYY
 */
function formatDate(dateStr) {
    try {
        var d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        var day = String(d.getDate()).padStart(2, '0');
        var month = String(d.getMonth() + 1).padStart(2, '0');
        var year = d.getFullYear();
        return day + '/' + month + '/' + year;
    } catch (e) {
        return dateStr;
    }
}

/**
 * إظهار كارد النتيجة بالبيانات
 * @param {Object} data - كائن البيانات المراد عرضها
 */
function showResult(data) {
    hideError();

    moreSection.style.display = 'none';
    showMoreBtn.classList.remove('active');
    showMoreBtn.querySelector('.show-more-text').textContent = 'عرض المزيد';

    mainFields.forEach(function(field) {
        var row = document.getElementById('row-' + field);
        var valueEl = document.getElementById('value-' + field);
        if (row && valueEl) {
            var value = data[field];
            if (value && value.trim() !== '') {
                if (field === 'age') {
                    valueEl.textContent = value + ' سنة';
                } else {
                    valueEl.textContent = value;
                }
                row.style.display = 'flex';
            } else {
                row.style.display = 'none';
            }
        }
    });

    var addressRow = document.getElementById('row-address');
    var addressValue = document.getElementById('value-address');
    if (addressRow && addressValue) {
        var governorate = data.governorate || '';
        var center = data.center || '';
        var fullAddress = '';
        if (governorate.trim() !== '' && center.trim() !== '') {
            fullAddress = governorate + ' - ' + center;
        } else if (governorate.trim() !== '') {
            fullAddress = governorate;
        } else if (center.trim() !== '') {
            fullAddress = center;
        }
        if (fullAddress !== '') {
            addressValue.textContent = fullAddress;
            addressRow.style.display = 'flex';
        } else {
            addressRow.style.display = 'none';
        }
    }

    moreFields.forEach(function(field) {
        var row = document.getElementById('row-' + field);
        var valueEl = document.getElementById('value-' + field);
        if (row && valueEl) {
            var value = data[field];
            if (value && value.trim() !== '') {
                if (field === 'volunteerJoinDate') {
                    valueEl.textContent = formatDate(value);
                } else {
                    valueEl.textContent = value;
                }
                row.style.display = 'flex';
            } else {
                row.style.display = 'none';
            }
        }
    });

    resultCard.style.display = 'block';
    resultCard.classList.remove('animated');
    resultCard.style.animation = 'none';
    resultCard.offsetHeight;
    resultCard.style.animation = 'slideUp 0.4s ease forwards';
    // إزالة will-change بعد انتهاء الأنيميشن
    setTimeout(function() { resultCard.classList.add('animated'); }, 400);
}

/**
 * الدالة الرئيسية للبحث
 */
async function performSearch() {
    // منع الطلبات المكررة المتزامنة
    if (isSearching) return;

    var nationalId = nationalIdInput.value.trim();

    if (nationalId === '') {
        showError('من فضلك أدخل الرقم القومي أولاً');
        nationalIdInput.focus();
        nationalIdInput.classList.add('shake');
        setTimeout(function() { nationalIdInput.classList.remove('shake'); }, 500);
        return;
    }

    // منع تكرار fetch لنفس الرقم
    if (nationalId === lastSearchedId) return;

    showLoading();
    lastSearchedId = nationalId;

    try {
        var response = await fetch(API_URL + '?nationalId=' + encodeURIComponent(nationalId));

        if (!response.ok) {
            throw new Error('Network response was not ok');
        }

        var result = await response.json();
        hideLoading();

        if (result.found === true && result.data) {
            showResult(result.data);
        } else if (result.found === false && result.error === 'server_error') {
            showError('حدث خطأ في السيرفر، حاول مرة أخرى');
        } else {
            showError('لا توجد بيانات لهذا الرقم');
        }

    } catch (error) {
        hideLoading();
        lastSearchedId = '';
        console.error('Search error:', error);
        showError('حدث خطأ في الاتصال، حاول مرة أخرى');
    }
}

// ===== أحداث المستخدم =====

searchBtn.addEventListener('click', function() {
    performSearch();
});

nationalIdInput.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        performSearch();
    }
});

showMoreBtn.addEventListener('click', function() {
    var isExpanded = moreSection.style.display !== 'none';

    if (isExpanded) {
        moreSection.style.display = 'none';
        showMoreBtn.classList.remove('active');
        showMoreBtn.querySelector('.show-more-text').textContent = 'عرض المزيد';
    } else {
        moreSection.style.display = 'block';
        showMoreBtn.classList.add('active');
        showMoreBtn.querySelector('.show-more-text').textContent = 'إخفاء';
        moreSection.style.animation = 'none';
        moreSection.offsetHeight;
        moreSection.style.animation = 'slideDown 0.3s ease';
    }
});

nationalIdInput.addEventListener('input', function() {
    this.value = this.value.replace(/[^\u0600-\u06FF\u0020\u002D\u002F0-9a-zA-Z]/g, '');
});

window.addEventListener('load', function() {
    nationalIdInput.focus();
});

console.log('غرفة استعلامات متطوعي أسر صناع الحياة - تم تحميل النظام بنجاح');
