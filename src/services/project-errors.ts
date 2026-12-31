const verificationMessages: Record<string, string> = {
  CRITERION_SCORE_REQUIRED: 'Vui lòng nhập điểm cho tất cả tiêu chí.',
  INVALID_CRITERION_SCORE: 'Điểm phải từ 0 đến 100 và có tối đa hai chữ số thập phân.',
  INVALID_CRITERION_REASON: 'Vui lòng nhập nhận xét cho mỗi tiêu chí, tối đa 4.000 ký tự.',
  CONDITION_DECISION_REQUIRED: 'Vui lòng chọn Đạt hoặc Không đạt cho tất cả điều kiện bắt buộc.',
  INVALID_CONDITION_REASON: 'Vui lòng nhập lý do cho mỗi điều kiện bắt buộc, tối đa 4.000 ký tự.',
  REPORT_OUTCOME_MISMATCH: 'Hệ thống tính kết quả dựa trên điểm và các điều kiện bắt buộc. Vui lòng tải lại biểu mẫu.',
  AVAILABILITY_OVERLAP: 'Khoảng thời gian này trùng với lịch rảnh đã đăng ký.',
  AVAILABILITY_IN_USE: 'Khoảng thời gian này đang có ca được giữ, đã xác nhận hoặc đã phân công.',
  INVALID_MEETING_SLOT: 'Ca này không hợp lệ. Vui lòng chọn lại từ danh sách ca hiện có.',
  MEETING_SLOT_UNAVAILABLE: 'Ca này đã hết chỗ hoặc trùng lịch. Vui lòng chọn ca khác.',
};

const messages: Record<string, string> = {
  INVALID_TITLE: 'Tên dự án phải có từ 1 đến 255 ký tự.',
  INVALID_FIELD: 'Lĩnh vực dự án phải có từ 1 đến 255 ký tự.',
  INVALID_DESCRIPTION: 'Mô tả dự án phải có từ 1 đến 2.000 ký tự.',
  INVALID_MEMBER_TARGET: 'Số thành viên dự kiến phải từ 2 đến 10.',
  INVALID_DEADLINE: 'Hạn tuyển thành viên phải là thời điểm trong tương lai.',
  INVALID_EXPECTED_OUTPUT: 'Thời gian hoàn thành dự kiến phải là thời điểm trong tương lai.',
  INVALID_ROLE_REQUIREMENTS_TOTAL: 'Tổng số lượng tuyển phải bằng số thành viên dự kiến trừ đi 1 (người tạo dự án).',
  INVALID_ROLE_NAME: 'Tên vai trò phải có từ 1 đến 100 ký tự.',
  INVALID_ROLE_QUANTITY: 'Số lượng tuyển cho mỗi vai trò phải lớn hơn 0.',
  INVALID_ROLE_REQUIREMENTS: 'Yêu cầu cho vai trò không được để trống.',
  PROFILE_NOT_FOUND: 'Không tìm thấy hồ sơ người dùng.',
  PROJECT_LIMIT_REACHED: 'Bạn đã đạt giới hạn số dự án có thể đồng thời làm trưởng nhóm.',
  PROJECT_VERIFICATION_IN_PROGRESS: 'Dự án đang được thẩm định. Bạn có thể chỉnh sửa sau khi yêu cầu kết thúc.',
  PROJECT_HIDDEN: 'Dự án đã bị ẩn, không thể đăng ký thẩm định.',
  PROJECT_VERSION_NOT_FOUND: 'Phiên bản dự án không có dữ liệu hoặc không còn khả dụng. Vui lòng chọn lại.',
  PROJECT_NOT_ELIGIBLE: 'Chỉ có thể thêm dự án đã hoàn thành mà bạn tạo hoặc đang tham gia.',
  INVALID_PROJECT_REFERENCE: 'Mỗi dự án chỉ được thêm một lần; vui lòng kiểm tra phiên bản đã chọn.',
  PROJECT_NOT_COMPLETED: 'Dự án cần hoàn thành trước khi lưu phiên bản.',
  PROJECT_NOT_FOUND: 'Không tìm thấy dự án.',
  SPECIALIZATION_REQUIRED: 'Vui lòng chọn chuyên ngành cho dự án.',
  INVALID_SPECIALIZATION: 'Vui lòng chọn một chuyên ngành đang hoạt động.',
  SPECIALIZATION_INACTIVE: 'Vui lòng chọn một chuyên ngành đang hoạt động.',
  SPECIALIZATION_LOCKED: 'Không thể đổi chuyên ngành sau khi dự án đã có yêu cầu thẩm định.',
  SPECIALIZATION_CONFLICT: 'Dữ liệu vừa được cập nhật. Vui lòng tải lại và thử lại.',
  CONCURRENT_MODIFICATION: 'Dữ liệu vừa được cập nhật. Vui lòng tải lại và thử lại.',
  PROJECT_CONFLICT: 'Dữ liệu vừa được cập nhật. Vui lòng tải lại và thử lại.',
  MODERATION_IN_PROGRESS: 'Dự án đang được kiểm duyệt. Vui lòng thử lại sau.',
  MODERATION_ALREADY_EXISTS: 'Dự án đã có lần kiểm duyệt đầu tiên.',
  INVALID_RECRUITMENT_STATUS: 'Trạng thái tuyển thành viên không hợp lệ.',
  INVALID_PROJECT_STATUS: 'Trạng thái dự án không hợp lệ.',
  PROJECT_HAS_HISTORY: 'Dự án có lịch sử xác minh, kiểm duyệt hoặc đóng góp nên không thể xóa vĩnh viễn.',
  CANNOT_DELETE_PROJECT: 'Chỉ có thể xóa dự án đã hết hạn và chưa có thành viên.',
  INITIAL_MODERATION_REQUIRED: 'Dự án chưa có lần kiểm duyệt đầu tiên.',
  MODERATION_AWAITING_REVIEW: 'Dự án đang chờ người kiểm duyệt xem xét.',
  INVALID_RESUBMISSION: 'Vui lòng chỉnh sửa nội dung dự án trước khi gửi duyệt lại.',
  MODERATION_NOT_FOUND: 'Dự án chưa có kết quả kiểm duyệt.',
  INVALID_ROLE: 'Vai trò phải có từ 1 đến 150 ký tự.',
  INVITEE_NOT_FOUND: 'Không tìm thấy hồ sơ người được mời.',
  CANNOT_INVITE_SELF: 'Bạn không thể mời chính mình vào dự án.',
  RECRUITMENT_CLOSED: 'Dự án đã ngừng tuyển thành viên.',
  PROJECT_FULL: 'Dự án đã đủ số lượng thành viên.',
  ROLE_NOT_REQUIRED: 'Dự án không tuyển vị trí này.',
  PROJECT_ROLE_FULL: 'Vị trí này đã đủ số lượng thành viên.',
  POSITION_FULL: 'Vị trí này đã đủ thành viên.',
  ALREADY_PROJECT_MEMBER: 'Người dùng đã là thành viên của dự án.',
  INVITATION_EXISTS: 'Người được mời đã có lời mời tham gia dự án đang chờ phản hồi.',
  INVITATION_CONFLICT: 'Dữ liệu đã thay đổi. Vui lòng thử lại.',
  INVITATION_NOT_FOUND: 'Không tìm thấy lời mời tham gia dự án.',
  INVALID_INVITATION_STATE: 'Chỉ có thể xử lý lời mời đang chờ phản hồi.',
  CANNOT_JOIN_OWN_PROJECT: 'Bạn không thể gửi yêu cầu hoặc nhận lời mời tham gia dự án do mình tạo.',
  JOIN_REQUEST_EXISTS: 'Bạn đang có một yêu cầu tham gia chưa được xử lí',
  JOIN_REQUEST_CONFLICT: 'Dữ liệu đã thay đổi. Vui lòng thử lại.',
  JOIN_REQUEST_NOT_FOUND: 'Không tìm thấy yêu cầu tham gia dự án.',
  INVALID_JOIN_REQUEST_STATE: 'Chỉ có thể xử lý yêu cầu tham gia đang chờ duyệt.',
  CANNOT_KICK_CREATOR: 'Không thể loại người tạo dự án khỏi nhóm.',
  CREATOR_CANNOT_LEAVE: 'Người tạo dự án không thể rời dự án.',
  MEMBER_NOT_FOUND: 'Không tìm thấy thành viên dự án.',
  INVALID_MEMBER_STATE: 'Chỉ thành viên đang hoạt động mới có thể rời hoặc bị loại khỏi dự án.',
  MEMBER_CONFLICT: 'Dữ liệu đã thay đổi. Vui lòng thử lại.',
  INVALID_PAGINATION: 'Số trang phải lớn hơn 0 và số mục mỗi trang phải từ 1 đến 100.',
  INVALID_MODERATION_STATE: 'Lần kiểm duyệt này không còn chờ xem xét, đã được xử lý hoặc đã được thay thế.',
  REVIEW_NOTE_REQUIRED: 'Vui lòng nhập ghi chú giải thích lý do từ chối dự án.',
};

/** Only localize project errors; user content and AI moderation reasons are untouched. */
export function localizeProjectError(path: string, method: string, status: number, code: string | undefined, message: string): string {
  const route = path.split('?')[0].replace(/^\/api(?=\/)/, '');
  if (method === 'DELETE' && /^\/(?:project-hubs?|projects)\/[^/]+$/.test(route) &&
      (code === 'PROJECT_HAS_HISTORY' || message.trim() === messages.PROJECT_HAS_HISTORY)) return messages.PROJECT_HAS_HISTORY;
  if (code && Object.hasOwn(verificationMessages, code)) return verificationMessages[code];
  if (route.startsWith('/profile/portfolio/') && code && ['PROJECT_VERSION_NOT_FOUND', 'PROJECT_NOT_ELIGIBLE', 'INVALID_PROJECT_REFERENCE', 'PROJECT_NOT_COMPLETED'].includes(code)) return messages[code];
  if (/^\/(?:verificator\/)?assignments\/[^/]+\/meeting(?:\/|$)/.test(route)) {
    if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (status === 403) return 'Bạn không có quyền tham gia buổi thẩm định này.';
    const meetingMessages: Record<string, string> = {
      PROFILE_NOT_FOUND: 'Không tìm thấy hồ sơ tài khoản.',
      ASSIGNMENT_NOT_FOUND: 'Không tìm thấy phân công. Vui lòng làm mới hồ sơ.',
      ASSIGNMENT_LOCKED: 'Phân công đã hoàn tất, hủy hoặc thay thế. Vui lòng kiểm tra hồ sơ mới nhất.',
      VERIFICATION_LOCKED: 'Hồ sơ không còn chờ thẩm định. Vui lòng xem kết quả hoặc hồ sơ.',
      BOOKING_NOT_CONFIRMED: 'Lịch chưa được xác nhận. Vui lòng kiểm tra hồ sơ và thanh toán.',
      INVALID_VERIFICATION_SCHEDULE: 'Lịch thẩm định không hợp lệ. Vui lòng liên hệ hỗ trợ.',
      MEETING_ROOM_REQUIRED: 'Phòng họp chưa được chuẩn bị. Vui lòng thử lại.',
      INVALID_MEETING_STATE: 'Trạng thái buổi thẩm định đã thay đổi. Vui lòng làm mới.',
      CLOCK_CONFLICT: 'Chưa thể cập nhật thời điểm phiên. Vui lòng thử lại hoặc liên hệ hỗ trợ.',
      MEETING_CONFLICT: 'Phòng họp vừa thay đổi. Vui lòng làm mới trước khi thử lại.',
      JITSI_UNAVAILABLE: 'Jitsi hiện không khả dụng. Vui lòng thử lại hoặc liên hệ thẩm định viên để đổi phòng.',
      GOOGLE_MEET_NOT_CONFIGURED: 'Google Meet chưa được cấu hình.',
      GOOGLE_MEET_UNAVAILABLE: 'Không thể tạo Google Meet. Vui lòng thử lại.',
      INVALID_MEETING_PROVIDER: 'Nền tảng phòng họp không hợp lệ.',
      JITSI_NOT_CONFIGURED: 'Dịch vụ phòng họp chưa sẵn sàng. Vui lòng thử lại sau.',
    };
    return (code && meetingMessages[code]) || (/[À-ỹĐđ]/.test(message) ? message : 'Không thể truy cập phòng họp. Vui lòng thử lại.');
  }
  const assignment = /^\/assignments\/[^/]+$/.test(route);
  if (assignment || /^\/(?:project-hubs?|admin\/projects)(?:\/|$)/.test(route)) {
    if (assignment && (code === 'ASSIGNMENT_NOT_FOUND' || status === 404 && route !== '/assignments/me')) {
      return 'Không tìm thấy lượt phân công này hoặc bạn không còn được phân công thẩm định dự án.';
    }
    if (code === 'UNAUTHORIZED' || status === 401) return 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.';
    if (code === 'FORBIDDEN' || status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    if (code && Object.hasOwn(messages, code)) return messages[code];
    if (status === 404 && /^\/project-hubs?\/(mine|discover)$/.test(route)) return 'Không tìm thấy API danh sách dự án trên máy chủ.';
    if (status === 404 && !assignment) return messages.PROJECT_NOT_FOUND;
    if (status === 409) return messages.PROJECT_CONFLICT;
    if (method === 'GET') return 'Không tải được dữ liệu. Vui lòng thử lại.';
    return /[À-ỹĐđ]/.test(message) ? message : 'Không thể cập nhật dự án. Vui lòng thử lại.';
  }
  if (!/^\/(?:moderator\/)?projects(?:\/|$)/.test(route)) return message;
  if (status === 401) return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.';
  // Support older responses that contain a message without a code.
  if (!code && /^you already have a pending request[.!]?$/i.test(message.trim())) code = 'JOIN_REQUEST_EXISTS';
  if (code === 'PROJECT_LIMIT_REACHED') {
    const limit = message.match(/maximum of (\d+) ongoing projects/i)?.[1];
    return limit ? `Bạn chỉ có thể đồng thời làm trưởng nhóm tối đa ${limit} dự án đang diễn ra.` : messages[code];
  }
  if (code === 'INVALID_ROLE_REQUIREMENTS_TOTAL') {
    const quantity = message.match(/must equal (\d+)/i)?.[1];
    return quantity ? `Tổng số lượng tuyển phải bằng ${quantity} (số thành viên dự kiến trừ đi người tạo dự án).` : messages[code];
  }
  if (code === 'INVALID_STATUS') return route.includes('invitations') ? 'Trạng thái lời mời không hợp lệ.' : 'Trạng thái yêu cầu tham gia không hợp lệ.';
  if (code === 'INVALID_PROJECT_STATE') {
    if (route.endsWith('/moderation') || (route === '/projects' && method === 'POST')) return 'Chỉ có thể gửi duyệt dự án đang chờ duyệt hoặc đã bị từ chối.';
    if (method === 'PUT') return 'Chỉ có thể cập nhật dự án đang chờ duyệt, đã bị từ chối hoặc đang hoạt động và còn tuyển thành viên.';
    if (route.endsWith('/leave') || route.endsWith('/kick')) return 'Chỉ có thể rời hoặc loại thành viên khi dự án đang hoạt động.';
    return route.includes('join-requests') ? 'Dự án phải công khai và đang hoạt động để thực hiện thao tác này.' : 'Dự án phải đang hoạt động để thực hiện thao tác này.';
  }
  if (code === 'FORBIDDEN') {
    if (/only active student accounts/i.test(message)) return 'Chỉ tài khoản sinh viên đang hoạt động mới có thể thực hiện thao tác này. Vui lòng kiểm tra tài khoản của bạn và người được mời hoặc người gửi yêu cầu.';
    if (route.endsWith('/recommended-members')) return 'Chỉ người tạo dự án mới có thể xem đề xuất thành viên.';
    if (route.endsWith('/kick')) return 'Chỉ người tạo dự án mới có thể loại thành viên.';
    if (route.includes('invitations')) return /\/(accept|reject)$/.test(route) ? 'Chỉ người được mời mới có thể chấp nhận hoặc từ chối lời mời này.' : 'Chỉ người tạo dự án mới có thể gửi, xem hoặc hủy lời mời.';
    if (route.includes('join-requests')) return route.endsWith('/cancel') ? 'Bạn chỉ có thể hủy yêu cầu tham gia của mình.' : 'Chỉ người tạo dự án mới có thể xem và xử lý yêu cầu tham gia.';
    return 'Bạn không có quyền thực hiện thao tác này.';
  }
  if (code === 'UNAUTHORIZED') {
    if (method === 'PUT') return 'Chỉ người tạo dự án mới có thể cập nhật dự án.';
    if (method === 'DELETE') return 'Chỉ người tạo dự án mới có thể xóa dự án.';
    return 'Chỉ trưởng nhóm hoặc người tạo dự án mới có thể thực hiện thao tác này.';
  }
  if (code === 'PROFILE_NOT_FOUND' && route.startsWith('/moderator/')) return 'Không tìm thấy hồ sơ người kiểm duyệt.';
  if (code === 'ALREADY_PROJECT_MEMBER') return route.endsWith('/invitations') && method === 'POST' ? 'Người được mời đã là thành viên của dự án.' : 'Bạn đã là thành viên của dự án.';
  if (code && messages[code]) return messages[code];
  // Preserve Vietnamese server messages, but never expose unknown English errors.
  return /[À-ỹĐđ]/.test(message) ? message : 'Không thể thực hiện thao tác với dự án. Vui lòng thử lại.';
}
