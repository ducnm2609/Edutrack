import type {
  AcademicRank,
  AttendanceSession,
  AttendanceStatus,
  UserRole,
  VnDayOfWeek,
} from '../types/school';

export type Language = 'vi' | 'en';

export const LANGUAGE_STORAGE_KEY = 'edutrack_vn_lang';

export function normalizeLanguage(value: unknown): Language {
  return value === 'en' ? 'en' : 'vi';
}

export function getNextLanguage(current: Language): Language {
  return current === 'vi' ? 'en' : 'vi';
}

export const TRANSLATIONS = {
  vi: {
    // Common & Shell
    'app.loading': 'Đang khởi tạo phiên làm việc EduTrack VN...',
    'lang.switchAria': 'Chuyển đổi ngôn ngữ Tiếng Việt / Tiếng Anh',
    'lang.vi': 'Tiếng Việt',
    'lang.en': 'English',
    'role.admin': 'Quản trị viên',
    'role.teacher': 'GV nước ngoài',
    'role.parent': 'Phụ huynh',
    'shell.portalPrefix': 'Cổng {role}',
    'shell.mainNav': 'Điều hướng chính',
    'shell.mobileNav': 'Điều hướng di động',
    'shell.cloudSynced': 'Firestore',
    'shell.demoMode': 'Tài khoản hệ thống',
    'shell.switchRole': 'Tài khoản',
    'shell.logout': 'Đăng xuất',
    'shell.accountSheetTitle': 'Thông tin tài khoản đăng nhập',
    'shell.closeAccountSheet': 'Đóng cửa sổ tài khoản',
    'shell.closeNotice': 'Đóng thông báo',
    'shell.syncStatusCloud': 'Đang đồng bộ trực tiếp với Firebase Firestore.',
    'shell.syncStatusDemo': 'Đang đăng nhập bằng tài khoản phân quyền máy chủ EduTrack VN.',
    'shell.quickSwitchHeading': 'Phiên đăng nhập hiện tại',
    'shell.currentRoleBadge': 'Đang đăng nhập',
    'shell.logoutToLogin': 'Đăng xuất để đổi tài khoản / cổng',
    'common.close': 'Đóng',
    'common.save': 'Lưu',
    'common.cancel': 'Hủy',
    'common.allSchools': 'Tất cả trường ({count})',
    'common.classPrefix': 'Lớp {name}',
    'common.studentsCount': '{count} học sinh',
    'common.periodsCount': '{count} tiết',
    'common.parentShort': 'PH',
    'common.linkedSchool': 'Trường liên kết',

    // Login Portal
    'login.quickDemo': 'Trải nghiệm nhanh',
    'login.heroEyebrow': 'Chương trình Tiếng Anh Giáo viên Nước ngoài · Năm học 2026–2027',
    'login.heroTitle': 'Quản lý lớp Tiếng Anh giáo viên nước ngoài, điểm danh và đánh giá kỹ năng',
    'login.heroSubtitle':
      'Kết nối đồng bộ giữa Quản trị chương trình, Giáo viên nước ngoài và Phụ huynh tại các trường liên kết trên máy tính và điện thoại.',
    'login.metricSchools': 'Trường liên kết',
    'login.metricStudents': 'Học sinh Tiếng Anh',
    'login.metricPortalsUnit': 'cổng',
    'login.metricPortalsLabel': 'Phân quyền riêng',
    'login.choosePortalTitle': 'Chọn cổng đăng nhập theo vai trò',
    'login.choosePortalSubtitle':
      'Mỗi vai trò có giao diện, dữ liệu và phân quyền bảo mật riêng biệt.',
    'login.chooseRoleAria': 'Chọn vai trò đăng nhập',
    'login.adminHeading': 'Cổng Quản trị Chương trình Tiếng Anh GVNN',
    'login.adminDesc':
      'Quản lý các trường liên kết, phân công giáo viên nước ngoài, sắp xếp thời khóa biểu từng lớp và xuất báo cáo Excel.',
    'login.adminCap1': 'Quản lý trường liên kết, lớp Tiếng Anh và phân công giáo viên nước ngoài',
    'login.adminCap2': 'Sắp xếp thời khóa biểu cố định riêng cho từng lớp (1 tiết hoặc nhiều tiết/buổi)',
    'login.adminCap3': 'Xuất báo cáo giảng dạy Excel (.xlsx) theo từng lớp hoặc nhiều lớp trong khoảng thời gian',
    'login.adminGoogleCta': 'Đăng nhập Google (Quản trị viên)',
    'login.adminDemoCta': 'Vào cổng Quản trị viên (Tài khoản mẫu)',
    'login.teacherHeading': 'Cổng Giáo viên Nước ngoài (Tiếng Anh)',
    'login.teacherDesc':
      'Điểm danh theo lịch học Tiếng Anh, ghi nội dung bài học & nhận xét chung cho lớp, chấm điểm các kỹ năng và xuất Excel.',
    'login.teacherCap1': 'Điểm danh theo buổi học kèm nội dung bài học Tiếng Anh và nhận xét chung cho lớp',
    'login.teacherCap2': 'Đánh giá theo các đầu điểm lớp (Nghe, Nói, Đọc hiểu, Viết, Phát âm) — tự động tính ĐTB',
    'login.teacherCap3': 'Xem Teaching Plan từng buổi, xuất báo cáo Excel (.xlsx) và gửi thông báo tới phụ huynh',
    'login.teacherGoogleCta': 'Đăng nhập Google (GV nước ngoài)',
    'login.teacherDemoCta': 'Vào cổng Giáo viên Nước ngoài (Bản mẫu)',
    'login.parentHeading': 'Cổng Phụ huynh & Theo dõi Học Tiếng Anh',
    'login.parentDesc':
      'Theo dõi lịch học và tình trạng điểm danh các buổi Tiếng Anh với giáo viên nước ngoài, xem bảng điểm của con.',
    'login.parentCap1': 'Xem lịch học cố định, trạng thái điểm danh buổi Tiếng Anh và lời nhắn từ giáo viên',
    'login.parentCap2': 'Gửi đơn xin nghỉ phép trực tuyến đồng bộ thẳng vào sổ điểm danh lớp',
    'login.parentCap3': 'Tra cứu điểm các kỹ năng Tiếng Anh và nhận xét của giáo viên nước ngoài',
    'login.parentGoogleCta': 'Đăng nhập Google (Phụ huynh)',
    'login.parentDemoCta': 'Vào cổng Phụ huynh (Tra cứu học sinh)',
    'login.teacherProfileLabel': 'Chọn hồ sơ giáo viên nước ngoài phụ trách',
    'login.teacherProfileHint':
      'Danh sách trường, lớp và quyền thao tác tự động đồng bộ từ mục Phân quyền GV của Quản trị viên.',
    'login.teacherLocked': 'Tài khoản tạm khóa',
    'login.teacherUnassigned': 'Chưa chỉ định lớp',
    'login.teacherScope': '{schools} trường · Lớp {classes}',
    'login.parentCodeLabel': 'Mã học sinh liên kết (không bắt buộc khi dùng bản mẫu)',
    'login.parentCodePlaceholder': 'Ví dụ: HS2026-001 (Phùng Gia Huy - 10A1)',
    'login.parentCodeHint':
      'Để trống để vào tài khoản mẫu Ông Phùng Văn Hùng (2 con: HS2026-001 & HS2026-007).',
    'login.orCloudDivider': 'hoặc đăng nhập Google (đồng bộ Firestore)',
    'login.connectingGoogle': 'Đang kết nối Google...',
    'login.footerDeviceSupport': 'Hỗ trợ máy tính & điện thoại',
    'login.footerSecurity': 'Xác thực tài khoản & mật khẩu bảo mật',
    'login.usernameLabel': 'Tên tài khoản',
    'login.usernamePlaceholder': 'Nhập tên tài khoản (ví dụ: admin.vn)',
    'login.passwordLabel': 'Mật khẩu',
    'login.passwordPlaceholder': 'Nhập mật khẩu',
    'login.showPassword': 'Hiện mật khẩu',
    'login.hidePassword': 'Ẩn mật khẩu',
    'login.signInAdminCta': 'Đăng nhập Cổng Quản trị viên',
    'login.signInTeacherCta': 'Đăng nhập Cổng GV nước ngoài',
    'login.signInParentCta': 'Đăng nhập Cổng Phụ huynh',
    'login.unifiedTitle': 'Đăng nhập hệ thống',
    'login.unifiedSubtitle':
      'Một cổng đăng nhập duy nhất cho Quản trị viên, Giáo viên nước ngoài và Phụ huynh. Hệ thống tự động mở đúng không gian làm việc theo phân quyền tài khoản.',
    'login.unifiedCta': 'Đăng nhập',
    'login.unifiedGoogleCta': 'Đăng nhập bằng Google',
    'login.unifiedAccountHint':
      'Tài khoản đăng nhập do Quản trị viên cấp phát. Hệ thống tự động nhận diện vai trò sau khi xác thực.',
    'login.signingIn': 'Đang xác thực...',
    'login.portalAccountHint': 'Tài khoản đăng nhập do Quản trị viên tạo và cấp phát trong Cổng Quản trị viên.',
    'login.envAdminHint': 'Quản trị viên môi trường đã sẵn sàng (tài khoản gợi ý: {username}).',
    'login.setupAdminTitle': 'Thiết lập tài khoản Quản trị viên đầu tiên',
    'login.setupAdminDesc':
      'Hệ thống chưa có tài khoản quản trị viên. Tạo tài khoản Quản trị viên đầu tiên để bắt đầu quản lý trường, lớp và cấp tài khoản cho giáo viên, phụ huynh.',
    'login.setupAdminCta': 'Tạo tài khoản Quản trị viên & Đăng nhập',
    'login.setupAdminCreating': 'Đang khởi tạo tài khoản...',
    'account.lastName': 'Họ',
    'account.lastNamePlaceholder': 'Ví dụ: Nguyễn',
    'account.firstName': 'Tên',
    'account.firstNamePlaceholder': 'Ví dụ: Minh Đức',
    'account.phoneOptional': 'Số điện thoại (không bắt buộc)',
    'account.phonePlaceholder': 'Ví dụ: 0912 345 678',
    'account.emailOptional': 'Email (không bắt buộc)',
    'account.emailPlaceholder': 'Ví dụ: ten@edutrack.edu.vn',
    'account.username': 'Tên tài khoản',
    'account.usernamePlaceholder': 'Ví dụ: gv.david hoặc ph.hung',
    'account.usernameHint': 'Từ 3–40 ký tự: chữ thường, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-).',
    'account.password': 'Mật khẩu',
    'account.passwordPlaceholder': 'Ít nhất 6 ký tự',
    'account.roleLabel': 'Cổng đăng nhập (Vai trò)',
    'account.linkTeacherLabel': 'Liên kết hồ sơ Giáo viên nước ngoài (không bắt buộc)',
    'account.linkTeacherAuto': 'Tự động tạo hồ sơ giáo viên mới',
    'account.linkStudentLabel': 'Mã học sinh liên kết (không bắt buộc)',
    'account.linkStudentPlaceholder': 'Ví dụ: HS2026-001',
    'account.optionalShort': 'không bắt buộc',

    // Admin Dashboard
    'admin.nav.overview': 'Tổng quan',
    'admin.nav.overviewShort': 'Tổng quan',
    'admin.nav.schools': 'Trường · Lớp · HS',
    'admin.nav.schoolsShort': 'Trường/Lớp',
    'admin.nav.teacherOps': 'Nghiệp vụ GV',
    'admin.nav.teacherOpsShort': 'Tác vụ GV',
    'admin.nav.gradeCategories': 'Danh mục đầu điểm',
    'admin.nav.gradeCategoriesShort': 'Đầu điểm',
    'admin.nav.teachers': 'Phân quyền GV',
    'admin.nav.teachersShort': 'Phân quyền',
    'admin.nav.accounts': 'Tài khoản đăng nhập',
    'admin.nav.accountsShort': 'Tài khoản',
    'admin.nav.reports': 'Báo cáo',
    'admin.nav.reportsShort': 'Báo cáo',
    'admin.title.overview': 'Tổng quan Chương trình Tiếng Anh GVNN',
    'admin.title.schools': 'Quản lý Trường → Lớp → Học sinh',
    'admin.title.teacherOps': 'Nghiệp vụ Giáo viên (Toàn quyền Quản trị viên)',
    'admin.title.gradeCategories': 'Danh mục Đầu điểm & Cấu hình theo Lớp',
    'admin.title.teachers': 'Phân quyền & Chỉ định Giáo viên Nước ngoài',
    'admin.title.accounts': 'Quản lý Tài khoản Đăng nhập (Chỉ Quản trị viên)',
    'admin.title.reports': 'Báo cáo Chuyên cần & Giảng dạy Tiếng Anh',
    'admin.cta.addSchool': 'Thêm trường học',
    'admin.cta.addClass': 'Thêm lớp học',
    'admin.cta.addStudent': 'Thêm học sinh',
    'admin.cta.addTeacher': 'Thêm GV nước ngoài',
    'admin.cta.createAccount': 'Tạo tài khoản',
    'admin.cta.addCategory': 'Tạo đầu điểm',
    'admin.accounts.heading': 'Danh sách tài khoản đăng nhập hệ thống',
    'admin.accounts.subtitle':
      'Chỉ Quản trị viên được phép tạo, khóa/mở khóa hoặc đặt lại mật khẩu tài khoản đăng nhập cho các cổng Quản trị viên, Giáo viên nước ngoài và Phụ huynh.',
    'admin.accounts.searchPlaceholder': 'Tìm theo họ tên, tên tài khoản, số điện thoại hoặc email...',
    'admin.accounts.filterAll': 'Tất cả ({count})',
    'admin.accounts.totalCount': 'Tổng tài khoản',
    'admin.accounts.activeCount': 'Đang hoạt động',
    'admin.accounts.teacherCount': 'Tài khoản GVNN',
    'admin.accounts.parentCount': 'Tài khoản Phụ huynh',
    'admin.accounts.colFullName': 'Họ và tên',
    'admin.accounts.colUsername': 'Tên tài khoản',
    'admin.accounts.colContact': 'Liên hệ',
    'admin.accounts.colRole': 'Cổng đăng nhập',
    'admin.accounts.colStatus': 'Trạng thái',
    'admin.accounts.colActions': 'Thao tác',
    'admin.accounts.statusActive': 'Hoạt động',
    'admin.accounts.statusInactive': 'Đang khóa',
    'admin.accounts.noContact': 'Chưa cập nhật',
    'admin.accounts.emptyTitle': 'Chưa có tài khoản nào phù hợp',
    'admin.accounts.emptyDesc': 'Nhấn "Tạo tài khoản" để cấp tài khoản đăng nhập mới cho Quản trị viên, Giáo viên nước ngoài hoặc Phụ huynh.',
    'admin.accounts.modalTitle': 'Tạo tài khoản đăng nhập mới',
    'admin.accounts.modalSubtitle': 'Chỉ áp dụng cho cổng Quản trị viên. Mật khẩu được băm bảo mật ngay trên máy chủ.',
    'admin.accounts.submitCreate': 'Tạo tài khoản đăng nhập',
    'admin.accounts.creating': 'Đang tạo tài khoản...',
    'admin.accounts.resetPasswordBtn': 'Đổi mật khẩu',
    'admin.accounts.resetPasswordTitle': 'Đặt lại mật khẩu tài khoản',
    'admin.accounts.newPasswordLabel': 'Mật khẩu mới',
    'admin.accounts.confirmResetBtn': 'Cập nhật mật khẩu',
    'admin.accounts.lockBtn': 'Khóa',
    'admin.accounts.unlockBtn': 'Mở khóa',
    'admin.accounts.deleteBtn': 'Xóa',
    'admin.accounts.deleteConfirm': 'Xác nhận xóa tài khoản @{username}?',
    'admin.accounts.noServerSession':
      'Bạn đang đăng nhập qua Google. Để quản lý và tạo tài khoản mật khẩu trên máy chủ, vui lòng đăng nhập bằng tài khoản Quản trị viên (tên tài khoản & mật khẩu).',
    'admin.cta.exportExcel': 'Xuất Excel bài học',
    'admin.cta.exportCsv': 'Xuất CSV tổng hợp',
    'admin.kpi.schools': 'Trường liên kết',
    'admin.kpi.schoolsSub': '{active} trường đang giảng dạy GVNN',
    'admin.kpi.students': 'Tổng học sinh Tiếng Anh',
    'admin.kpi.studentsSub': 'Đang học tại {count} lớp GVNN',
    'admin.kpi.attendance': 'Chuyên cần hôm nay',
    'admin.kpi.attendanceSub': '{present} có mặt · {late} đi muộn',
    'admin.kpi.absent': 'Vắng hôm nay',
    'admin.kpi.absentSub': '{excused} có phép · {absent} không phép',
    'admin.tab.hierarchy': 'Trường → Lớp → Học sinh',
    'admin.tab.directory': 'Tra cứu toàn bộ học sinh ({count})',
    'admin.scheduleModal.title': 'Thời khóa biểu & Teaching Plan lớp học',
    'admin.scheduleModal.subtitle':
      'Thiết lập khung giờ học và cố định bài học / số trang theo từng buổi để giáo viên tham khảo khi giảng dạy',
    'admin.scheduleModal.tabTimetable': 'Thời khóa biểu hàng tuần',
    'admin.scheduleModal.tabTeachingPlan': 'Teaching Plan theo buổi ({count})',

    // Teacher Workspace
    'teacher.nav.overview': 'Tổng quan lớp',
    'teacher.nav.overviewShort': 'Tổng quan',
    'teacher.nav.attendance': 'Điểm danh nhanh',
    'teacher.nav.attendanceShort': 'Điểm danh',
    'teacher.nav.gradebook': 'Sổ điểm học sinh',
    'teacher.nav.gradebookShort': 'Sổ điểm',
    'teacher.nav.notices': 'Thông báo lớp',
    'teacher.nav.noticesShort': 'Thông báo',
    'teacher.title.overview': 'Tổng quan lớp Tiếng Anh phụ trách',
    'teacher.title.attendance': 'Điểm danh & Nhật ký buổi học Tiếng Anh',
    'teacher.title.gradebook': 'Sổ điểm theo đầu điểm lớp & Nhận xét',
    'teacher.title.notices': 'Thông báo lớp Tiếng Anh tới phụ huynh',
    'teacher.cta.saveAttendance': 'Lưu điểm danh',
    'teacher.cta.saveAttendanceAndLog': 'Lưu điểm danh & nội dung buổi học ({date})',
    'teacher.cta.exportExcel': 'Xuất báo cáo Excel',
    'teacher.cta.exportExcelShort': 'Xuất Excel',
    'teacher.cta.noExportPermission': 'Không có quyền xuất Excel',
    'teacher.cta.markAllPresent': 'Đánh dấu tất cả có mặt',
    'teacher.adminBannerTitle': 'Toàn quyền Quản trị viên · Nghiệp vụ Giáo viên (4/4 quyền)',
    'teacher.adminBannerDesc':
      'Thực hiện điểm danh, ghi nhật ký bài học, chấm điểm theo đầu điểm lớp, đăng thông báo và xuất Excel cho mọi lớp.',
    'teacher.categoriesCount': '{count} đầu điểm',
    'teacher.kpi.classSize': 'Sĩ số lớp {name}',
    'teacher.kpi.classSizeSub': 'Học sinh đang theo học',
    'teacher.kpi.presentToday': 'Có mặt hôm nay',
    'teacher.kpi.rateSub': 'Tỷ lệ {rate}%',
    'teacher.kpi.lateExcused': 'Đi muộn / Có phép',
    'teacher.kpi.lateExcusedSub': '{late} muộn · {excused} có phép',
    'teacher.kpi.absentToday': 'Vắng không phép',
    'teacher.kpi.absentSub': 'Cần liên hệ phụ huynh',
    'teacher.overview.studentListTitle': 'Danh sách học sinh lớp {name}',
    'teacher.overview.openGradebook': 'Mở sổ điểm',
    'teacher.overview.latestNotices': 'Thông báo mới nhất',
    'teacher.overview.composeNotice': 'Soạn thông báo',
    'teacher.att.timetableHeading': 'Thời khóa biểu lớp {name} (do Quản trị viên sắp xếp)',
    'teacher.att.noScheduleWarning':
      'Lớp này chưa có thời khóa biểu cố định. Vui lòng liên hệ Quản trị viên sắp xếp thời khóa biểu trước khi điểm danh.',
    'teacher.att.quickPickLabel': 'Chọn nhanh buổi theo TKB:',
    'teacher.att.noScheduleOption': 'Chưa có thời khóa biểu cho lớp này',
    'teacher.att.todayTag': ' · Hôm nay',
    'teacher.att.onScheduleBadge': 'Đúng TKB',
    'teacher.att.offScheduleWarning':
      'Chưa có lịch học theo TKB — không thể điểm danh ngày ngoài lịch',
    'teacher.att.status.present': 'Có mặt',
    'teacher.att.status.late': 'Muộn',
    'teacher.att.status.excused': 'Có phép',
    'teacher.att.status.absent': 'Vắng KP',
    'teacher.att.counter.present': 'Có mặt',
    'teacher.att.counter.late': 'Đi muộn',
    'teacher.att.counter.excused': 'Có phép',
    'teacher.att.counter.absent': 'Vắng KP',
    'teacher.att.notePlaceholder':
      'Nhập ghi chú (ví dụ: Đến muộn 10 phút do kẹt xe, phụ huynh đã gọi điện...)',
    'teacher.att.lessonSectionTitle': 'Nội dung bài học & Nhận xét chung cho lớp {name}',
    'teacher.att.lessonSectionSub':
      'Dữ liệu buổi học này được lưu cùng điểm danh và dùng để xuất báo cáo Excel',
    'teacher.att.periodsThisSession': 'Số tiết buổi này:',
    'teacher.att.lessonContentLabel': 'Nội dung bài học',
    'teacher.att.lessonContentPlaceholder':
      'Nhập Unit, chủ đề giao tiếp Tiếng Anh, phát âm, từ vựng hoặc hoạt động Speaking/Listening...',
    'teacher.att.generalCommentLabel': 'Nhận xét chung cho lớp',
    'teacher.att.generalCommentPlaceholder':
      'Nhập nhận xét chung: tinh thần phát biểu, tương tác với giáo viên nước ngoài, kỹ năng cần luyện thêm...',

    // Teaching Plan Panel
    'tp.heading': 'Teaching Plan cố định — Lớp {name}',
    'tp.textbook': '· Giáo trình: {book}',
    'tp.subtitle':
      'Tham khảo bài học, số trang buổi này và buổi kế tiếp để chủ động điều chỉnh tốc độ giảng dạy',
    'tp.collapseRoadmap': 'Thu gọn lộ trình',
    'tp.expandRoadmap': 'Xem lộ trình nhiều tuần ({count} buổi)',
    'tp.emptyClass':
      'Lớp {name} chưa có Teaching Plan cố định theo từng buổi. Quản trị viên có thể cấu hình Teaching Plan trong mục Sắp xếp TKB.',
    'tp.selectedSession': 'Buổi đang chọn',
    'tp.objectivesLabel': 'Trọng tâm & tiến độ:',
    'tp.noPlanForDate':
      'Chưa có mục Teaching Plan cố định cho ngày {date}. Bạn có thể tham khảo buổi trước hoặc buổi kế tiếp bên cạnh để cân đối tiến độ dạy.',
    'tp.applyHint': 'Điền nhanh vào ô Nội dung bài học để chỉnh sửa theo thực tế dạy',
    'tp.applyButton': 'Áp dụng vào nội dung bài học',
    'tp.nextSession': 'Buổi kế tiếp',
    'tp.jumpToSession': 'Chuyển sang buổi này',
    'tp.lastSessionNote':
      'Đây là buổi cuối cùng trong lộ trình Teaching Plan đã thiết lập cho lớp.',
    'tp.prevSession': 'Buổi trước',
    'tp.taughtBadge': 'Đã dạy',
    'tp.roadmapTitle': 'Lộ trình Teaching Plan theo từng buổi học ({count} buổi)',
    'tp.roadmapHint': 'Nhấn vào buổi học đúng TKB để chuyển nhanh',
    'tp.colWeekDate': 'Tuần · Ngày học',
    'tp.colLesson': 'Nội dung bài học (Unit)',
    'tp.colPages': 'Số trang',
    'tp.colStatus': 'Trạng thái',
    'tp.statusCurrent': 'Đang chọn',
    'tp.statusLogged': 'Đã ghi nhật ký',
    'tp.statusUpcoming': 'Kế hoạch sắp tới',
    'tp.pickThisSession': 'Chọn buổi này',

    // Parent Portal
    'parent.nav.overview': 'Hồ sơ Tiếng Anh',
    'parent.nav.overviewShort': 'Tổng quan',
    'parent.nav.attendance': 'Lịch sử điểm danh',
    'parent.nav.attendanceShort': 'Điểm danh',
    'parent.nav.grades': 'Bảng điểm lớp',
    'parent.nav.gradesShort': 'Bảng điểm',
    'parent.nav.notices': 'Thông báo lớp',
    'parent.nav.noticesShort': 'Thông báo',
    'parent.title.overview': 'Tổng quan học Tiếng Anh & Chuyên cần',
    'parent.title.attendance': 'Lịch sử điểm danh Tiếng Anh & Xin nghỉ phép',
    'parent.title.grades': 'Bảng điểm Tiếng Anh theo đầu điểm lớp',
    'parent.title.notices': 'Thông báo từ Chương trình & GV nước ngoài',
    'parent.cta.requestAbsence': 'Xin nghỉ phép',
    'parent.kpi.todayStatus': 'Điểm danh hôm nay',
    'parent.kpi.attendanceRate': 'Tỷ lệ chuyên cần',
    'parent.kpi.gpa': 'ĐTB Tiếng Anh ({semester})',
    'parent.kpi.conduct': 'Hạnh kiểm & Xếp loại',
  },
  en: {
    // Common & Shell
    'app.loading': 'Initializing EduTrack VN workspace...',
    'lang.switchAria': 'Switch language between Vietnamese and English',
    'lang.vi': 'Tiếng Việt',
    'lang.en': 'English',
    'role.admin': 'Administrator',
    'role.teacher': 'Foreign Teacher',
    'role.parent': 'Parent',
    'shell.portalPrefix': '{role} Portal',
    'shell.mainNav': 'Main navigation',
    'shell.mobileNav': 'Mobile navigation',
    'shell.cloudSynced': 'Firestore',
    'shell.demoMode': 'Portal Account',
    'shell.switchRole': 'Account',
    'shell.logout': 'Sign out',
    'shell.accountSheetTitle': 'Signed-in Account Details',
    'shell.closeAccountSheet': 'Close account dialog',
    'shell.closeNotice': 'Dismiss notification',
    'shell.syncStatusCloud': 'Synced live with Firebase Firestore.',
    'shell.syncStatusDemo': 'Authenticated via EduTrack VN server-verified account.',
    'shell.quickSwitchHeading': 'Current session',
    'shell.currentRoleBadge': 'Signed in',
    'shell.logoutToLogin': 'Sign out to switch account / portal',
    'common.close': 'Close',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.allSchools': 'All schools ({count})',
    'common.classPrefix': 'Class {name}',
    'common.studentsCount': '{count} students',
    'common.periodsCount': '{count} periods',
    'common.parentShort': 'Parent',
    'common.linkedSchool': 'Partner school',

    // Login Portal
    'login.quickDemo': 'Quick demo',
    'login.heroEyebrow': 'Foreign Teacher English Program · Academic Year 2026–2027',
    'login.heroTitle': 'Manage foreign-teacher English classes, attendance, and skill grades',
    'login.heroSubtitle':
      'Seamlessly connect Program Administrators, Foreign English Teachers, and Parents across partner schools on desktop and mobile.',
    'login.metricSchools': 'Partner schools',
    'login.metricStudents': 'English students',
    'login.metricPortalsUnit': 'portals',
    'login.metricPortalsLabel': 'Role-based access',
    'login.choosePortalTitle': 'Select your role portal',
    'login.choosePortalSubtitle':
      'Each role has its own dedicated workspace, data scope, and security permissions.',
    'login.chooseRoleAria': 'Select sign-in role',
    'login.adminHeading': 'English Program Administration Portal',
    'login.adminDesc':
      'Manage partner schools, assign foreign teachers, configure fixed class timetables, and export Excel reports.',
    'login.adminCap1': 'Manage partner schools, English classes, and foreign teacher assignments',
    'login.adminCap2': 'Configure fixed weekly timetables and per-session Teaching Plans per class',
    'login.adminCap3': 'Import classes/students and export Excel (.xlsx) lesson reports by date range',
    'login.adminGoogleCta': 'Sign in with Google (Admin)',
    'login.adminDemoCta': 'Enter Admin Portal (Demo Account)',
    'login.teacherHeading': 'Foreign English Teacher Portal',
    'login.teacherDesc':
      'Take schedule-locked attendance, log lesson content & class comments, reference fixed Teaching Plans, grade skills, and export Excel.',
    'login.teacherCap1': 'Record session attendance with English lesson content and general class comments',
    'login.teacherCap2': 'Grade class-specific English skills (Listening, Speaking, Reading, Writing) with auto GPA',
    'login.teacherCap3': 'Reference fixed Teaching Plans per session, export Excel (.xlsx), and message parents',
    'login.teacherGoogleCta': 'Sign in with Google (Foreign Teacher)',
    'login.teacherDemoCta': 'Enter Foreign Teacher Portal (Demo)',
    'login.parentHeading': 'Parent Portal & English Progress Tracker',
    'login.parentDesc':
      'Track your child’s foreign-teacher English timetable, attendance history, skill grades, and teacher feedback.',
    'login.parentCap1': 'View fixed class schedules, session attendance status, and teacher updates',
    'login.parentCap2': 'Submit excused absence requests synced directly to the teacher’s roll call',
    'login.parentCap3': 'Check Listening, Speaking, Reading, Writing scores and foreign teacher comments',
    'login.parentGoogleCta': 'Sign in with Google (Parent)',
    'login.parentDemoCta': 'Enter Parent Portal (Student Lookup)',
    'login.teacherProfileLabel': 'Select assigned foreign teacher profile',
    'login.teacherProfileHint':
      'Assigned schools, classes, and permissions sync automatically from Admin Teacher Access settings.',
    'login.teacherLocked': 'Account suspended',
    'login.teacherUnassigned': 'No classes assigned',
    'login.teacherScope': '{schools} schools · Classes {classes}',
    'login.parentCodeLabel': 'Linked student code (optional for demo)',
    'login.parentCodePlaceholder': 'Example: HS2026-001 (Phùng Gia Huy - 10A1)',
    'login.parentCodeHint':
      'Leave blank to open sample parent account Ông Phùng Văn Hùng (2 children: HS2026-001 & HS2026-007).',
    'login.orCloudDivider': 'or sign in with Google (Firestore sync)',
    'login.connectingGoogle': 'Connecting to Google...',
    'login.footerDeviceSupport': 'Desktop & mobile responsive',
    'login.footerSecurity': 'Secured with username & password auth',
    'login.usernameLabel': 'Username',
    'login.usernamePlaceholder': 'Enter username (e.g. admin.vn)',
    'login.passwordLabel': 'Password',
    'login.passwordPlaceholder': 'Enter password',
    'login.showPassword': 'Show password',
    'login.hidePassword': 'Hide password',
    'login.signInAdminCta': 'Sign in to Admin Portal',
    'login.signInTeacherCta': 'Sign in to Foreign Teacher Portal',
    'login.signInParentCta': 'Sign in to Parent Portal',
    'login.unifiedTitle': 'Sign in to EduTrack VN',
    'login.unifiedSubtitle':
      'One unified portal for Administrators, Foreign Teachers, and Parents. You are routed automatically to the right workspace based on your account role.',
    'login.unifiedCta': 'Sign in',
    'login.unifiedGoogleCta': 'Sign in with Google',
    'login.unifiedAccountHint':
      'Login accounts are issued by Administrators. Your role workspace opens automatically upon sign-in.',
    'login.signingIn': 'Authenticating...',
    'login.portalAccountHint': 'Login accounts are created and issued exclusively by Administrators.',
    'login.envAdminHint': 'Environment administrator is active (username hint: {username}).',
    'login.setupAdminTitle': 'Set up initial Administrator account',
    'login.setupAdminDesc':
      'No administrator account has been set up yet. Create the first Administrator account to manage schools, classes, and issue teacher/parent accounts.',
    'login.setupAdminCta': 'Create Admin Account & Sign In',
    'login.setupAdminCreating': 'Creating administrator account...',
    'account.lastName': 'Last name',
    'account.lastNamePlaceholder': 'e.g. Nguyen',
    'account.firstName': 'First name',
    'account.firstNamePlaceholder': 'e.g. Minh Duc',
    'account.phoneOptional': 'Phone number (optional)',
    'account.phonePlaceholder': 'e.g. 0912 345 678',
    'account.emailOptional': 'Email (optional)',
    'account.emailPlaceholder': 'e.g. name@edutrack.edu.vn',
    'account.username': 'Username',
    'account.usernamePlaceholder': 'e.g. teacher.david or parent.hung',
    'account.usernameHint': '3–40 characters: lowercase letters, numbers, dot (.), underscore (_), or hyphen (-).',
    'account.password': 'Password',
    'account.passwordPlaceholder': 'At least 6 characters',
    'account.roleLabel': 'Login Portal (Role)',
    'account.linkTeacherLabel': 'Link Foreign Teacher profile (optional)',
    'account.linkTeacherAuto': 'Automatically create a new teacher profile',
    'account.linkStudentLabel': 'Linked Student Code (optional)',
    'account.linkStudentPlaceholder': 'e.g. HS2026-001',
    'account.optionalShort': 'optional',

    // Admin Dashboard
    'admin.nav.overview': 'Overview',
    'admin.nav.overviewShort': 'Overview',
    'admin.nav.schools': 'Schools · Classes · Roster',
    'admin.nav.schoolsShort': 'Schools',
    'admin.nav.teacherOps': 'Teacher Ops',
    'admin.nav.teacherOpsShort': 'Teacher Ops',
    'admin.nav.gradeCategories': 'Grade Categories',
    'admin.nav.gradeCategoriesShort': 'Grades',
    'admin.nav.teachers': 'Teacher Access',
    'admin.nav.teachersShort': 'Access',
    'admin.nav.accounts': 'User Accounts',
    'admin.nav.accountsShort': 'Accounts',
    'admin.nav.reports': 'Reports',
    'admin.nav.reportsShort': 'Reports',
    'admin.title.overview': 'Foreign-Teacher English Program Overview',
    'admin.title.schools': 'Schools → Classes → Students Management',
    'admin.title.teacherOps': 'Teacher Operations (Full Admin Access)',
    'admin.title.gradeCategories': 'Grade Categories & Per-Class Configuration',
    'admin.title.teachers': 'Foreign Teacher Permissions & Assignments',
    'admin.title.accounts': 'Login Accounts Management (Admin Only)',
    'admin.title.reports': 'English Attendance & Teaching Reports',
    'admin.cta.addSchool': 'Add school',
    'admin.cta.addClass': 'Add class',
    'admin.cta.addStudent': 'Add student',
    'admin.cta.addTeacher': 'Add foreign teacher',
    'admin.cta.createAccount': 'Create account',
    'admin.cta.addCategory': 'New grade item',
    'admin.accounts.heading': 'System Login Accounts',
    'admin.accounts.subtitle':
      'Only Administrators can create, lock/unlock, or reset passwords for Admin, Foreign Teacher, and Parent portal accounts.',
    'admin.accounts.searchPlaceholder': 'Search by full name, username, phone, or email...',
    'admin.accounts.filterAll': 'All ({count})',
    'admin.accounts.totalCount': 'Total accounts',
    'admin.accounts.activeCount': 'Active accounts',
    'admin.accounts.teacherCount': 'Teacher accounts',
    'admin.accounts.parentCount': 'Parent accounts',
    'admin.accounts.colFullName': 'Full name',
    'admin.accounts.colUsername': 'Username',
    'admin.accounts.colContact': 'Contact',
    'admin.accounts.colRole': 'Login portal',
    'admin.accounts.colStatus': 'Status',
    'admin.accounts.colActions': 'Actions',
    'admin.accounts.statusActive': 'Active',
    'admin.accounts.statusInactive': 'Locked',
    'admin.accounts.noContact': 'Not provided',
    'admin.accounts.emptyTitle': 'No matching accounts found',
    'admin.accounts.emptyDesc': 'Click "Create account" to issue a new login account for an Administrator, Foreign Teacher, or Parent.',
    'admin.accounts.modalTitle': 'Create New Login Account',
    'admin.accounts.modalSubtitle': 'Restricted to the Administrator portal. Passwords are securely hashed on the server.',
    'admin.accounts.submitCreate': 'Create login account',
    'admin.accounts.creating': 'Creating account...',
    'admin.accounts.resetPasswordBtn': 'Reset password',
    'admin.accounts.resetPasswordTitle': 'Reset Account Password',
    'admin.accounts.newPasswordLabel': 'New password',
    'admin.accounts.confirmResetBtn': 'Update password',
    'admin.accounts.lockBtn': 'Lock',
    'admin.accounts.unlockBtn': 'Unlock',
    'admin.accounts.deleteBtn': 'Delete',
    'admin.accounts.deleteConfirm': 'Confirm deleting account @{username}?',
    'admin.accounts.noServerSession':
      'You are signed in via Google. To create and manage username/password accounts on the server, please sign in using an Administrator username and password.',
    'admin.cta.exportExcel': 'Export Lesson Excel',
    'admin.cta.exportCsv': 'Export Summary CSV',
    'admin.kpi.schools': 'Partner schools',
    'admin.kpi.schoolsSub': '{active} active English partner schools',
    'admin.kpi.students': 'Total English students',
    'admin.kpi.studentsSub': 'Enrolled across {count} classes',
    'admin.kpi.attendance': 'Today’s attendance',
    'admin.kpi.attendanceSub': '{present} present · {late} late',
    'admin.kpi.absent': 'Absent today',
    'admin.kpi.absentSub': '{excused} excused · {absent} unexcused',
    'admin.tab.hierarchy': 'School → Class → Student',
    'admin.tab.directory': 'All Students Directory ({count})',
    'admin.scheduleModal.title': 'Class Timetable & Teaching Plan',
    'admin.scheduleModal.subtitle':
      'Configure weekly slots and fix per-session lessons & textbook pages for teachers to reference',
    'admin.scheduleModal.tabTimetable': 'Weekly Timetable',
    'admin.scheduleModal.tabTeachingPlan': 'Session Teaching Plan ({count})',

    // Teacher Workspace
    'teacher.nav.overview': 'Class Overview',
    'teacher.nav.overviewShort': 'Overview',
    'teacher.nav.attendance': 'Quick Attendance',
    'teacher.nav.attendanceShort': 'Attendance',
    'teacher.nav.gradebook': 'Student Gradebook',
    'teacher.nav.gradebookShort': 'Grades',
    'teacher.nav.notices': 'Class Notices',
    'teacher.nav.noticesShort': 'Notices',
    'teacher.title.overview': 'Assigned English Class Overview',
    'teacher.title.attendance': 'Attendance & English Session Log',
    'teacher.title.gradebook': 'Class Gradebook & Skill Feedback',
    'teacher.title.notices': 'English Class Notices to Parents',
    'teacher.cta.saveAttendance': 'Save attendance',
    'teacher.cta.saveAttendanceAndLog': 'Save attendance & lesson log ({date})',
    'teacher.cta.exportExcel': 'Export Excel Report',
    'teacher.cta.exportExcelShort': 'Export Excel',
    'teacher.cta.noExportPermission': 'No Excel export permission',
    'teacher.cta.markAllPresent': 'Mark all present',
    'teacher.adminBannerTitle': 'Full Admin Access · Teacher Workspace (4/4 permissions)',
    'teacher.adminBannerDesc':
      'Take attendance, record lesson logs, grade class skills, publish announcements, and export Excel for any class.',
    'teacher.categoriesCount': '{count} grade items',
    'teacher.kpi.classSize': 'Class {name} roster',
    'teacher.kpi.classSizeSub': 'Active enrolled students',
    'teacher.kpi.presentToday': 'Present today',
    'teacher.kpi.rateSub': '{rate}% attendance rate',
    'teacher.kpi.lateExcused': 'Late / Excused',
    'teacher.kpi.lateExcusedSub': '{late} late · {excused} excused',
    'teacher.kpi.absentToday': 'Unexcused absent',
    'teacher.kpi.absentSub': 'Follow up with parents',
    'teacher.overview.studentListTitle': 'Class {name} Student Roster',
    'teacher.overview.openGradebook': 'Open gradebook',
    'teacher.overview.latestNotices': 'Latest announcements',
    'teacher.overview.composeNotice': 'New notice',
    'teacher.att.timetableHeading': 'Class {name} Timetable (Configured by Admin)',
    'teacher.att.noScheduleWarning':
      'This class has no fixed timetable yet. Please contact the Administrator to schedule weekly slots before taking attendance.',
    'teacher.att.quickPickLabel': 'Quick-pick scheduled session:',
    'teacher.att.noScheduleOption': 'No scheduled sessions for this class',
    'teacher.att.todayTag': ' · Today',
    'teacher.att.onScheduleBadge': 'On timetable',
    'teacher.att.offScheduleWarning':
      'No matching timetable slot — attendance is restricted to scheduled dates',
    'teacher.att.status.present': 'Present',
    'teacher.att.status.late': 'Late',
    'teacher.att.status.excused': 'Excused',
    'teacher.att.status.absent': 'Absent',
    'teacher.att.counter.present': 'Present',
    'teacher.att.counter.late': 'Late',
    'teacher.att.counter.excused': 'Excused',
    'teacher.att.counter.absent': 'Absent',
    'teacher.att.notePlaceholder':
      'Add note (e.g., Arrived 10 mins late due to traffic, parent notified...)',
    'teacher.att.lessonSectionTitle': 'Lesson Content & General Class Comment — Class {name}',
    'teacher.att.lessonSectionSub':
      'Saved together with attendance and included in the Excel lesson report',
    'teacher.att.periodsThisSession': 'Periods this session:',
    'teacher.att.lessonContentLabel': 'Lesson content',
    'teacher.att.lessonContentPlaceholder':
      'Enter Unit, English speaking topic, pronunciation focus, vocabulary, or Speaking/Listening activity...',
    'teacher.att.generalCommentLabel': 'General class comment',
    'teacher.att.generalCommentPlaceholder':
      'Enter general class feedback: participation, foreign-teacher interaction, skills to practice...',

    // Teaching Plan Panel
    'tp.heading': 'Fixed Teaching Plan — Class {name}',
    'tp.textbook': '· Textbook: {book}',
    'tp.subtitle':
      'Reference this session’s lesson, textbook pages, and next week’s plan to proactively adjust teaching pace',
    'tp.collapseRoadmap': 'Hide roadmap',
    'tp.expandRoadmap': 'View multi-week roadmap ({count} sessions)',
    'tp.emptyClass':
      'Class {name} has no fixed Teaching Plan yet. Administrators can configure per-session plans inside Timetable settings.',
    'tp.selectedSession': 'Selected session',
    'tp.objectivesLabel': 'Focus & pacing notes:',
    'tp.noPlanForDate':
      'No fixed Teaching Plan is assigned for {date}. Reference the previous or upcoming session beside to balance class pace.',
    'tp.applyHint': 'Prefill Lesson Content and adjust based on actual class progress',
    'tp.applyButton': 'Apply to lesson content',
    'tp.nextSession': 'Next session',
    'tp.jumpToSession': 'Switch to this session',
    'tp.lastSessionNote': 'This is the final session in the configured Teaching Plan.',
    'tp.prevSession': 'Previous session',
    'tp.taughtBadge': 'Logged',
    'tp.roadmapTitle': 'Session-by-session Teaching Plan Roadmap ({count} sessions)',
    'tp.roadmapHint': 'Click any scheduled session to jump directly to it',
    'tp.colWeekDate': 'Week · Date',
    'tp.colLesson': 'Lesson Content (Unit)',
    'tp.colPages': 'Pages',
    'tp.colStatus': 'Status',
    'tp.statusCurrent': 'Selected',
    'tp.statusLogged': 'Logged',
    'tp.statusUpcoming': 'Upcoming',
    'tp.pickThisSession': 'Select session',

    // Parent Portal
    'parent.nav.overview': 'English Profile',
    'parent.nav.overviewShort': 'Overview',
    'parent.nav.attendance': 'Attendance History',
    'parent.nav.attendanceShort': 'Attendance',
    'parent.nav.grades': 'Class Gradebook',
    'parent.nav.gradesShort': 'Grades',
    'parent.nav.notices': 'Class Notices',
    'parent.nav.noticesShort': 'Notices',
    'parent.title.overview': 'English Progress & Attendance Overview',
    'parent.title.attendance': 'English Attendance History & Absence Requests',
    'parent.title.grades': 'English Skill Grades by Class Categories',
    'parent.title.notices': 'Notices from Program & Foreign Teachers',
    'parent.cta.requestAbsence': 'Request absence',
    'parent.kpi.todayStatus': 'Today’s attendance',
    'parent.kpi.attendanceRate': 'Attendance rate',
    'parent.kpi.gpa': 'English GPA ({semester})',
    'parent.kpi.conduct': 'Conduct & Standing',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.vi;

export function translate(
  lang: Language,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const dict = TRANSLATIONS[lang] ?? TRANSLATIONS.vi;
  let template: string = dict[key] ?? TRANSLATIONS.vi[key] ?? key;
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      template = template.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }
  return template;
}

const EN_DAY_LABELS: Record<VnDayOfWeek, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

const EN_DAY_SHORT_LABELS: Record<VnDayOfWeek, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun',
};

const VI_DAY_LABELS: Record<VnDayOfWeek, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  7: 'Chủ nhật',
};

const VI_DAY_SHORT_LABELS: Record<VnDayOfWeek, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

export function getLocalizedDayLabel(day: VnDayOfWeek, lang: Language): string {
  return lang === 'en' ? EN_DAY_LABELS[day] : VI_DAY_LABELS[day];
}

export function getLocalizedShortDayLabel(day: VnDayOfWeek, lang: Language): string {
  return lang === 'en' ? EN_DAY_SHORT_LABELS[day] : VI_DAY_SHORT_LABELS[day];
}

export function getLocalizedSessionLabel(
  session: AttendanceSession,
  lang: Language,
): string {
  if (lang === 'en') {
    return session === 'morning' ? 'Morning' : 'Afternoon';
  }
  return session === 'morning' ? 'Buổi sáng' : 'Buổi chiều';
}

export function getLocalizedAttendanceStatus(
  status: AttendanceStatus,
  lang: Language,
): string {
  if (lang === 'en') {
    switch (status) {
      case 'present':
        return 'Present';
      case 'late':
        return 'Late';
      case 'excused':
        return 'Excused';
      case 'absent':
        return 'Unexcused absent';
    }
  }
  switch (status) {
    case 'present':
      return 'Có mặt';
    case 'late':
      return 'Đi muộn';
    case 'excused':
      return 'Nghỉ có phép';
    case 'absent':
      return 'Vắng không phép';
  }
}

export function getLocalizedRoleLabel(role: UserRole, lang: Language): string {
  return translate(lang, `role.${role}` as TranslationKey);
}

export function getLocalizedAcademicRank(rank: AcademicRank, lang: Language): string {
  if (lang === 'vi') return rank;
  switch (rank) {
    case 'Giỏi':
      return 'Excellent';
    case 'Khá':
      return 'Good';
    case 'Trung bình':
      return 'Average';
    case 'Yếu':
      return 'Needs Support';
  }
}
