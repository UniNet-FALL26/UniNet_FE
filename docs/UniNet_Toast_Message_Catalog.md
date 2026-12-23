# UniNet – Danh mục Toast Message

Rà soát FE tại commit f904e44, ngày 22/12/2026. Danh mục gồm 286 nội dung/mẫu phân biệt theo Type và Message (đã gộp câu trùng). MSG-ID do tài liệu quy ước, không phải ID backend hay ID của toast store.

**Phạm vi:** toast.success, toast.error, ActionFeedback, reportApiFailure, apiRequest / apiMultipartRequest và các ánh xạ lỗi có thể chuyển vào toast. Không tính Alert.alert, thông báo hệ thống, banner, lỗi chỉ ở dưới input hoặc message test giả lập. Các dòng ánh xạ mã lỗi và nhánh dự phòng là khả năng phát sinh theo source, không đồng nghĩa mọi màn hình đang bật toast; những nhánh tắt toast đã xác định hoặc nghiệp vụ cũ được ghi chú. Đây là kiểm tra tĩnh source, không khẳng định mọi nhánh đã chạy thực tế.

**Quy ước:** Nội dung cố định giữ nguyên tiếng Việt, dấu câu; các placeholder trong dấu ngoặc nhọn biểu thị dữ liệu động hoặc chuỗi tổng hợp. Server có thể trả thêm message ngoài danh sách, nên không thể liệt kê hữu hạn tất cả giá trị runtime.

| MSG-ID | Type | Message | Description |
|---|---|---|---|
| MSG-001 | Success | Đã cập nhật và gửi duyệt lại chiến dịch. | Đối tác cập nhật chiến dịch và gửi duyệt lại thành công. (Quảng cáo) |
| MSG-002 | Success | Đã gửi yêu cầu hoàn tiền thành công. | Đối tác gửi yêu cầu hoàn tiền thành công. (Quảng cáo) |
| MSG-003 | Success | Đã cập nhật bài tuyển dụng. | Cập nhật/đăng lại bài tuyển dụng thành công. (Bài tuyển dụng) |
| MSG-004 | Success | Đã đăng bài tuyển dụng. | Đăng bài tuyển dụng mới thành công. (Bài tuyển dụng) |
| MSG-005 | Success | Bài tuyển dụng đã được lưu. Bạn có thể tiếp tục chỉnh sửa tại đây. | Lưu bản nháp thành công. (Bài tuyển dụng) |
| MSG-006 | Success | Hồ sơ đối tác đã được cập nhật. | Cập nhật hồ sơ đối tác thành công. (Hồ sơ cá nhân và đối tác) |
| MSG-007 | Success | Ảnh hồ sơ đối tác đã được lưu. | Lưu ảnh đại diện/ảnh bìa đối tác thành công. (Hồ sơ cá nhân và đối tác) |
| MSG-008 | Success | Đã lưu hồ sơ. | Lưu hồ sơ nghề nghiệp/CV thành công. (Hồ sơ cá nhân và đối tác) / Mutation endpoint /profile hoặc /portfolio thành công. (API chung / api-feedback.ts) |
| MSG-009 | Success | Admin sẽ xem xét hồ sơ xác minh tài khoản đối tác của bạn. | Gửi hồ sơ xác minh đối tác thành công. (Xác minh tài khoản) |
| MSG-010 | Success | Đã sao chép liên kết. | Chia sẻ bài viết trên web bằng clipboard thành công. (Cộng đồng) |
| MSG-011 | Success | Đã gửi báo cáo bình luận. Cảm ơn bạn đã góp phần xây dựng cộng đồng UniNet văn minh và an toàn hơn! | Gửi báo cáo bình luận thành công; success override trong community.service.ts. (Cộng đồng) |
| MSG-012 | Success | Đã cập nhật chuyên ngành dự án. | Cập nhật chuyên ngành dự án thành công. (Dự án và tài khoản) |
| MSG-013 | Success | Đã lưu bản nháp | Lưu bản nháp hồ sơ dự án bên ngoài, chưa xác nhận. (Dự án và tài khoản) |
| MSG-014 | Success | Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới. | Đổi mật khẩu thành công. (Dự án và tài khoản) |
| MSG-015 | Success | Không thể hoàn tất thao tác. Vui lòng kiểm tra thông tin và thử lại. | ActionFeedback có thể dùng fallback cùng type Success nếu message không qua bộ lọc; nhánh phòng vệ, không xác nhận xuất hiện với message success cố định hiện có. |
| MSG-016 | Success | {message từ API} | Nếu response.message thỏa readableApiMessage và success toast được bật. (API chung / api-feedback.ts) |
| MSG-017 | Success | Đăng nhập thành công. | Có trong hàm apiSuccessMessage; login và Google hiện truyền feedback.success=false nên không phát qua các lời gọi đăng nhập hiện tại. (API chung / api-feedback.ts) |
| MSG-018 | Success | Đăng ký tài khoản thành công. | Đăng ký sinh viên/đối tác thành công, fallback nếu API không có message phù hợp. (API chung / api-feedback.ts) |
| MSG-019 | Success | Đã cập nhật hồ sơ đối tác. | Mutation endpoint /profile/partner thành công. (API chung / api-feedback.ts) |
| MSG-020 | Success | Đã cập nhật cách hiển thị hồ sơ. | Mutation endpoint /profile/...display thành công. (API chung / api-feedback.ts) |
| MSG-021 | Success | Đã cập nhật lượt thích. | Mutation endpoint /react hoặc /favorite thành công nếu không tắt feedback. (API chung / api-feedback.ts) |
| MSG-022 | Success | Đã cập nhật bài viết đã lưu. | Mutation endpoint /bookmark thành công nếu không tắt feedback. (API chung / api-feedback.ts) |
| MSG-023 | Success | Đã đánh dấu tất cả thông báo là đã đọc. | Có trong hàm apiSuccessMessage; notifications.service hiện truyền feedback:false nên không phát qua readAll hiện tại. (API chung / api-feedback.ts) |
| MSG-024 | Success | Đã đánh dấu thông báo là đã đọc. | Có trong hàm apiSuccessMessage; notifications.service hiện truyền feedback:false nên không phát qua read hiện tại. (API chung / api-feedback.ts) |
| MSG-025 | Success | Đã {action} {subject} thành công. | Fallback mutation: DELETE = xóa, POST = gửi, phương thức khác = cập nhật; subject theo endpoint. (API chung / api-feedback.ts) |
| MSG-026 | Error | Tiêu đề chiến dịch không được để trống. | Tiêu đề chiến dịch trống khi kiểm tra form (lỗi đầu tiên). (Quảng cáo) |
| MSG-027 | Error | Tiêu đề không được vượt quá 255 ký tự. | Tiêu đề chiến dịch vượt giới hạn. (Quảng cáo) |
| MSG-028 | Error | Nội dung chi tiết không được để trống. | Nội dung chiến dịch trống khi kiểm tra form (lỗi đầu tiên). (Quảng cáo) |
| MSG-029 | Error | URL đích không được để trống. | Chưa nhập URL đích. (Quảng cáo) |
| MSG-030 | Error | URL đích phải bắt đầu bằng http:// hoặc https:// | URL đích sai giao thức hoặc không hợp lệ. (Quảng cáo) |
| MSG-031 | Error | Chưa tải được tệp. Vui lòng thử lại. | Lỗi chọn tệp khi tạo/chỉnh sửa chiến dịch; fallback nếu không có Error.message. (Quảng cáo) / Fallback lỗi đính kèm tệp trong composer. (Cộng đồng) |
| MSG-032 | Error | Bạn chưa thay đổi thông tin nào của chiến dịch. | Gửi chỉnh sửa khi chưa thay đổi dữ liệu. (Quảng cáo) |
| MSG-033 | Error | Vui lòng nhập đầy đủ tiêu đề, nội dung và URL đích. | Thiếu trường bắt buộc khi cập nhật chiến dịch. (Quảng cáo) |
| MSG-034 | Error | Không thể cập nhật chiến dịch. Vui lòng thử lại. | Lỗi cục bộ khi cập nhật chiến dịch; fallback reportApiFailure. (Quảng cáo) |
| MSG-035 | Error | Vui lòng nhập lý do yêu cầu hoàn tiền. | Lý do hoàn tiền trống. (Quảng cáo) |
| MSG-036 | Error | Không thể gửi yêu cầu hoàn tiền. | Fallback khi gửi hoàn tiền thất bại. (Quảng cáo) |
| MSG-037 | Error | {cleanMessage} | Lỗi hoàn tiền: ưu tiên message từ payload, lỗi đã parse JSON hoặc cause.message. (Quảng cáo) |
| MSG-038 | Error | Vui lòng nhập đầy đủ tiêu đề và nội dung. | Chưa nhập tiêu đề/nội dung khi sang bước tiếp theo. (Quảng cáo) |
| MSG-039 | Error | Không thể tạo chiến dịch nháp. | Không tạo được bản nháp chiến dịch. (Quảng cáo) |
| MSG-040 | Error | Không thể lưu thông tin chiến dịch. | Fallback lỗi cục bộ khi lưu chiến dịch. (Quảng cáo) |
| MSG-041 | Error | Vui lòng chọn gói quảng cáo và đồng ý điều khoản. | Chưa chọn gói hoặc chưa chấp thuận điều khoản. (Quảng cáo) |
| MSG-042 | Error | Không tạo được link thanh toán. Vui lòng thanh toán lại trong danh sách chiến dịch. | Khởi tạo thanh toán nhưng không có link. (Quảng cáo) |
| MSG-043 | Error | Không thể xử lý yêu cầu. Vui lòng thử lại. | Fallback lỗi cục bộ khi xử lý yêu cầu thanh toán. (Quảng cáo) |
| MSG-044 | Error | Không nhận được đường dẫn thanh toán. | Mở lại thanh toán mà không nhận được URL. (Quảng cáo) |
| MSG-045 | Error | Khởi tạo thanh toán thất bại. | Fallback lỗi cục bộ khi khởi tạo thanh toán. (Quảng cáo) |
| MSG-046 | Error | Ban quản trị đang duyệt thủ công. Bạn có thể yêu cầu hoàn tiền nếu bị từ chối hoặc sau {unlockTimeText}. | Yêu cầu hoàn tiền trước thời điểm được phép; thời gian được chèn động. (Quảng cáo) |
| MSG-047 | Error | Tên kỹ năng cần có tối đa 100 ký tự. | Tên kỹ năng vượt giới hạn hoặc không hợp lệ. (Bài tuyển dụng) |
| MSG-048 | Error | {publishError} Nội dung đã được lưu thành bản nháp để bạn tiếp tục chỉnh sửa. | Đăng thất bại nhưng đã tự động lưu bản nháp. (Bài tuyển dụng) |
| MSG-049 | Error | {cause.message hoặc Vui lòng thử lại.} Nội dung vẫn còn trên màn hình. | Lưu nháp thất bại; dữ liệu vẫn được giữ. (Bài tuyển dụng) |
| MSG-050 | Error | {reason} Nội dung vẫn còn trên màn hình. | Không lưu được bản nháp; giữ dữ liệu. (Bài tuyển dụng) |
| MSG-051 | Error | {reason} Không lưu được bản nháp tự động: {draftCause.message hoặc Vui lòng thử lại.} Nội dung vẫn còn trên màn hình. | Đăng bài thất bại và không thể tự động lưu nháp. (Bài tuyển dụng) |
| MSG-052 | Error | {Danh sách lỗi nhập liệu, phân cách bằng xuống dòng} | Khi lưu/đăng bài có nhiều lỗi, các lỗi trong validateFields được ghép thành một toast. (Bài tuyển dụng) / Cập nhật hồ sơ đối tác không hợp lệ, ghép Object.values(errors). (Hồ sơ cá nhân và đối tác) |
| MSG-053 | Error | Vui lòng thử lại. | Fallback hồ sơ đối tác khi không lưu/chọn được ảnh hoặc không gửi được hồ sơ xác minh. (Hồ sơ cá nhân và đối tác) |
| MSG-054 | Error | Không mở được thư viện ảnh. | Fallback khi mở thư viện ảnh thất bại. (Hồ sơ cá nhân và đối tác) |
| MSG-055 | Error | Chưa lưu được hồ sơ. Vui lòng thử lại. | Fallback khi lưu hồ sơ nghề nghiệp thất bại. (Hồ sơ cá nhân và đối tác) |
| MSG-056 | Error | Không mở được liên kết. Vui lòng thử lại. | Không mở được liên kết trong hồ sơ thẩm định viên. (Hồ sơ cá nhân và đối tác) |
| MSG-057 | Error | Không mở được liên kết. | Không mở được liên kết trong hồ sơ đối tác. (Hồ sơ cá nhân và đối tác) |
| MSG-058 | Error | Liên kết không hợp lệ. | URL hồ sơ đối tác không hợp lệ hoặc không phải HTTP(S). (Hồ sơ cá nhân và đối tác) |
| MSG-059 | Error | Không thể lưu ảnh lúc này. Vui lòng thử lại. | Lưu ảnh đối tác khi thiếu trạng thái hoặc đang lưu. (Hồ sơ cá nhân và đối tác) |
| MSG-060 | Error | Không chọn được ảnh. Vui lòng thử lại. | Fallback lỗi chọn ảnh đối tác. (Hồ sơ cá nhân và đối tác) |
| MSG-061 | Error | Không lưu được ảnh. Vui lòng thử lại. | Fallback lỗi lưu ảnh đối tác. (Hồ sơ cá nhân và đối tác) |
| MSG-062 | Error | Chưa tách được nền. Vui lòng thử lại. | Fallback khi xử lý ảnh chân dung. (Hồ sơ cá nhân và đối tác) |
| MSG-063 | Error | Không tải được ảnh. Vui lòng thử lại. | Fallback khi tải ảnh hồ sơ. (Hồ sơ cá nhân và đối tác) |
| MSG-064 | Error | Không tải được ảnh lên Cloudinary. Vui lòng thử lại. | Fallback lỗi xác nhận ảnh chân dung đã tách nền. (Hồ sơ cá nhân và đối tác) |
| MSG-065 | Error | Mã số thuế tối đa 50 ký tự. | Mã số thuế đối tác vượt giới hạn. (Xác minh tài khoản) |
| MSG-066 | Error | Tên người đại diện tối đa 255 ký tự. | Tên người đại diện đối tác vượt giới hạn. (Xác minh tài khoản) |
| MSG-067 | Error | Thêm ít nhất một tài liệu xác minh. | Chưa có tài liệu xác minh đối tác. (Xác minh tài khoản) |
| MSG-068 | Error | Có {số tài liệu} tài liệu cần kiểm tra. Lỗi được ghi bên dưới từng tài liệu. | Tài liệu xác minh đối tác không hợp lệ. (Xác minh tài khoản) |
| MSG-069 | Error | Vui lòng chọn lại tài liệu. | Không có File hợp lệ khi gửi xác minh đối tác. (Xác minh tài khoản) |
| MSG-070 | Error | Chưa gửi được yêu cầu xác minh. Vui lòng thử lại. | Fallback khi gửi xác minh sinh viên thất bại. (Xác minh tài khoản) |
| MSG-071 | Error | Vui lòng chọn lại giấy tờ xác minh. | Không có tệp thật khi gửi xác minh sinh viên trên web. (Xác minh tài khoản) |
| MSG-072 | Error | Chưa nhận được trạng thái xác minh hợp lệ. Vui lòng thử lại. | Response sau khi gửi xác minh sinh viên không đúng cấu trúc. (Xác minh tài khoản) |
| MSG-073 | Error | Không mở được bài viết. | Fallback lỗi mở bài viết. (Cộng đồng) |
| MSG-074 | Error | Không thể xóa bài viết. | Fallback lỗi xóa bài viết. (Cộng đồng) |
| MSG-075 | Error | Không thể thực hiện lưu bài viết. | Fallback lỗi lưu bài viết tại bảng tin. (Cộng đồng) |
| MSG-076 | Error | Không thể gửi báo cáo bài viết. | Fallback lỗi báo cáo bài viết. (Cộng đồng) |
| MSG-077 | Error | Không thể thực hiện thích bài viết. | Fallback lỗi thích bài viết ở bảng tin. (Cộng đồng) |
| MSG-078 | Error | Không thể mở hồ sơ. | Fallback lỗi mở hồ sơ tác giả. (Cộng đồng) |
| MSG-079 | Error | Không thể thích bài viết. | Fallback lỗi thích bài viết trên trang hồ sơ cộng đồng. (Cộng đồng) |
| MSG-080 | Error | Không thể lưu bài viết. | Fallback lỗi lưu bài viết trên trang hồ sơ cộng đồng. (Cộng đồng) |
| MSG-081 | Error | Không thể cập nhật lượt thích. | Fallback lỗi cập nhật lượt thích trên hồ sơ đối tác. (Cộng đồng) |
| MSG-082 | Error | Không thể cập nhật trạng thái lưu bài viết. | Fallback lỗi lưu/bỏ lưu bài viết trên hồ sơ đối tác. (Cộng đồng) |
| MSG-083 | Error | Chưa đăng được bài. Vui lòng thử lại. | Fallback lỗi đăng bài. (Cộng đồng) |
| MSG-084 | Error | Không thể chọn ảnh. Vui lòng thử lại. | Fallback lỗi chọn ảnh khi cập nhật bài viết. (Cộng đồng) |
| MSG-085 | Error | Bài viết phải có nội dung hoặc ít nhất một hình ảnh. | Cập nhật bài viết với nội dung và ảnh đều trống. (Cộng đồng) |
| MSG-086 | Error | Không thể cập nhật bài viết. Vui lòng thử lại. | Fallback lỗi sửa bài viết. (Cộng đồng) |
| MSG-087 | Error | Chưa chia sẻ được liên kết. | Fallback lỗi chia sẻ liên kết (không tính người dùng hủy). (Cộng đồng) |
| MSG-088 | Error | Chưa đánh dấu được thông báo. Vui lòng thử lại. | Fallback lỗi đánh dấu thông báo đã đọc; hoàn tác optimistic update. (Thông báo và công việc) |
| MSG-089 | Error | Không nhận được tệp tải lên hợp lệ. Vui lòng thử lại. | Upload tài liệu báo cáo công việc trả dữ liệu thiếu hoặc sai. (Thông báo và công việc) |
| MSG-090 | Error | {cause.message} | Toast nhận trực tiếp lỗi runtime hoặc API từ quảng cáo, tải ảnh, hồ sơ, xác minh, cộng đồng, thông báo; tùy caller có lọc readableApiMessage hoặc không. (Hàm dùng chung) |
| MSG-091 | Error | Không thể hoàn tất thao tác. Vui lòng kiểm tra thông tin và thử lại. | ActionFeedback thay thế chuỗi không qua bộ lọc readableApiMessage (type theo caller; thông thường Error). (Hàm dùng chung) |
| MSG-092 | Error | Vui lòng nhập tiêu đề bài đăng. | Bài tuyển dụng: trường title không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-093 | Error | Tiêu đề không được dài quá 255 ký tự. | Bài tuyển dụng: trường title không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-094 | Error | Vui lòng nhập địa điểm làm việc. | Bài tuyển dụng: trường location không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-095 | Error | Địa điểm không được dài quá 255 ký tự. | Bài tuyển dụng: trường location không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-096 | Error | Vui lòng nhập nội dung mô tả. | Bài tuyển dụng: trường description không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-097 | Error | Mô tả không được dài quá 20.000 ký tự. | Bài tuyển dụng: trường description không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-098 | Error | Vui lòng chọn hình thức làm việc. | Bài tuyển dụng: trường workMode không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-099 | Error | Vui lòng chọn loại công việc. | Bài tuyển dụng: trường employmentType không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-100 | Error | Vui lòng nhập lĩnh vực công việc. | Bài tuyển dụng: trường jobField không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-101 | Error | Lĩnh vực công việc không được dài quá 150 ký tự. | Bài tuyển dụng: trường jobField không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-102 | Error | Vui lòng chọn hạn ứng tuyển hợp lệ. | Bài tuyển dụng: trường deadline không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-103 | Error | Chọn đủ ngày và giờ bắt đầu nhận hồ sơ. | Bài tuyển dụng: trường startAt không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-104 | Error | Vui lòng chọn ngày giờ bắt đầu cách hiện tại ít nhất 5 phút. | Bài tuyển dụng: trường startAt không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-105 | Error | Hạn ứng tuyển phải sau ngày bắt đầu nhận hồ sơ. | Bài tuyển dụng: trường deadline không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-106 | Error | Lương tối thiểu phải từ 1.000.000 VND/tháng. | Bài tuyển dụng: trường salary không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-107 | Error | Lương tối đa phải từ 1.000.000 VND/tháng. | Bài tuyển dụng: trường salaryMax không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-108 | Error | Lương tối thiểu vượt giới hạn hỗ trợ. | Bài tuyển dụng: trường salary không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-109 | Error | Lương tối đa vượt giới hạn hỗ trợ. | Bài tuyển dụng: trường salaryMax không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-110 | Error | Lương tối thiểu phải nhỏ hơn hoặc bằng lương tối đa. | Bài tuyển dụng: trường salary không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-111 | Error | Tối đa 50 dòng yêu cầu, mỗi dòng không quá 2.000 ký tự. | Bài tuyển dụng: trường requirements không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-112 | Error | Nhóm lĩnh vực dự án tối đa 50 mục, mỗi mục không quá 255 ký tự. | Bài tuyển dụng: trường projectAreas không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-113 | Error | Mỗi bài tuyển dụng có tối đa 100 kỹ năng. | Bài tuyển dụng: trường skills không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). / Khi thêm kỹ năng vượt giới hạn 100 mục, formNotice cũng phát toast riêng (src/app/(company)/create.tsx). |
| MSG-114 | Error | Mỗi bài tuyển dụng có tối đa 30 quyền lợi. | Bài tuyển dụng: trường benefits không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-115 | Error | Mỗi quyền lợi cần có tiêu đề (tối đa 255 ký tự) và mô tả (tối đa 2.000 ký tự). | Bài tuyển dụng: trường benefits không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/create.tsx). |
| MSG-116 | Error | Vui lòng nhập tên tổ chức. | Hồ sơ đối tác: trường companyName không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-117 | Error | Tên tổ chức không được dài quá 255 ký tự. | Hồ sơ đối tác: trường companyName không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-118 | Error | Lĩnh vực không được dài quá 150 ký tự. | Hồ sơ đối tác: trường industry không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-119 | Error | Email liên hệ không được dài quá 255 ký tự. | Hồ sơ đối tác: trường contactEmail không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-120 | Error | Email liên hệ không đúng định dạng. | Hồ sơ đối tác: trường contactEmail không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). / API chung: ánh xạ mã INVALID_PORTFOLIO_EMAIL; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-121 | Error | Số điện thoại không được dài quá 30 ký tự. | Hồ sơ đối tác: trường phone không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-122 | Error | Số điện thoại chỉ gồm chữ số và ký hiệu + ( ) . -, dài từ 7 đến 15 chữ số. | Hồ sơ đối tác: trường phone không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-123 | Error | Địa chỉ không được dài quá 2.000 ký tự. | Hồ sơ đối tác: trường address không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-124 | Error | Tối đa 10 liên kết website. | Hồ sơ đối tác: trường websites không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-125 | Error | Mỗi liên kết website tối đa 2.048 ký tự. | Hồ sơ đối tác: trường websites không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-126 | Error | Mỗi liên kết phải là URL http hoặc https hợp lệ. | Hồ sơ đối tác: trường websites không hợp lệ; có thể được ghép chung với các lỗi khác trong toast (src/app/(company)/profile.tsx). |
| MSG-127 | Error | Vui lòng cho phép truy cập thư viện ảnh để chọn ảnh. | Chọn ảnh hồ sơ/quảng cáo/cộng đồng: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/utils/profile-image-picker.ts). / Kiểm tra tệp ảnh trước khi upload: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/utils/image-picker.ts). |
| MSG-128 | Error | Vui lòng chọn ảnh có dung lượng tối đa 5 MB. | Kiểm tra tệp ảnh trước khi upload: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/utils/image-picker.ts). |
| MSG-129 | Error | Vui lòng chọn ảnh JPG, PNG hoặc WebP. | Kiểm tra tệp ảnh trước khi upload: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/utils/image-picker.ts). |
| MSG-130 | Error | Chưa nhận được ảnh tải lên hợp lệ. Vui lòng thử lại. | Upload ảnh hồ sơ: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/image.service.ts). |
| MSG-131 | Error | Chưa nhận được ảnh tách nền hợp lệ. Vui lòng thử lại. | Tách nền hoặc lưu ảnh đã xử lý: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/background-removal.service.ts). |
| MSG-132 | Error | Chưa nhận được ảnh Cloudinary hợp lệ. Vui lòng thử lại. | Tách nền hoặc lưu ảnh đã xử lý: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/background-removal.service.ts). |
| MSG-133 | Error | Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại. | API client / quản lý phiên: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/api.ts). / API chung: ánh xạ mã REFRESH_TOKEN_EXPIRED; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). / Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:78); chỉ hiển thị nếu feedback được bật. / HTTP 401 ngoài /auth/login, nếu không có message/code cụ thể. (API chung / api-feedback.ts) |
| MSG-134 | Error | Phiên đăng nhập đã thay đổi. Vui lòng thử lại. | API client / quản lý phiên: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/api.ts). |
| MSG-135 | Error | Dịch vụ chưa được cấu hình. Vui lòng thử lại sau. | API client / quản lý phiên: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/api.ts). |
| MSG-136 | Error | Không thể kết nối. Vui lòng kiểm tra mạng và thử lại. | API client / quản lý phiên: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/api.ts). |
| MSG-137 | Error | Phản hồi làm mới phiên không hợp lệ. Vui lòng thử lại. | API client / quản lý phiên: lỗi được truyền tới toast nếu feedback đang bật hoặc caller chuyển lỗi vào ActionFeedback (src/services/api.ts). |
| MSG-138 | Error | Nhập họ và tên đúng theo giấy tờ (2–255 ký tự). | Xác minh sinh viên: kiểm tra lại dữ liệu ở service khi submit; lỗi thông thường trước submit hiển thị inline, chỉ có toast nếu lỗi được ném khi gửi. |
| MSG-139 | Error | Nhập tên trường đại học / cao đẳng (2–255 ký tự). | Xác minh sinh viên: kiểm tra lại dữ liệu ở service khi submit; lỗi thông thường trước submit hiển thị inline, chỉ có toast nếu lỗi được ném khi gửi. |
| MSG-140 | Error | Mã số sinh viên gồm 3–50 chữ, số hoặc các ký tự . _ / -. | Xác minh sinh viên: kiểm tra lại dữ liệu ở service khi submit; lỗi thông thường trước submit hiển thị inline, chỉ có toast nếu lỗi được ném khi gửi. |
| MSG-141 | Error | Chọn tệp không rỗng, dung lượng tối đa 5 MB. | Xác minh sinh viên: kiểm tra lại dữ liệu ở service khi submit; lỗi thông thường trước submit hiển thị inline, chỉ có toast nếu lỗi được ném khi gửi. |
| MSG-142 | Error | Chỉ hỗ trợ giấy tờ JPG, PNG hoặc PDF. | Xác minh sinh viên: kiểm tra lại dữ liệu ở service khi submit; lỗi thông thường trước submit hiển thị inline, chỉ có toast nếu lỗi được ném khi gửi. |
| MSG-143 | Error | Mật khẩu hiện tại không chính xác. | API chung: ánh xạ mã INVALID_CURRENT_PASSWORD; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-144 | Error | Mật khẩu phải có từ 8 đến 1024 ký tự, gồm ít nhất một chữ cái và một chữ số. | API chung: ánh xạ mã INVALID_PASSWORD; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-145 | Error | Mật khẩu nhập lại không khớp. | API chung: ánh xạ mã PASSWORD_MISMATCH; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-146 | Error | Tài khoản này không thể đổi mật khẩu UniNet. | API chung: ánh xạ mã LOCAL_PASSWORD_UNAVAILABLE; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-147 | Error | Thông tin đăng nhập đã thay đổi. Vui lòng đăng nhập lại rồi thử lại. | API chung: ánh xạ mã PASSWORD_CHANGE_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-148 | Error | Email này đã được sử dụng. Vui lòng dùng email khác. | API chung: ánh xạ mã EMAIL_ALREADY_EXISTS; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-149 | Error | Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email xác nhận. | API chung: ánh xạ mã ACCOUNT_PENDING; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-150 | Error | Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ. | API chung: ánh xạ mã ACCOUNT_SUSPENDED; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-151 | Error | Không tìm thấy tài khoản này. | API chung: ánh xạ mã ACCOUNT_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-152 | Error | Không tìm thấy hồ sơ người dùng. | API chung: ánh xạ mã PROFILE_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). / Dự án / thẩm định: ánh xạ mã PROFILE_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-153 | Error | Tên hiển thị không hợp lệ. Vui lòng kiểm tra lại. | API chung: ánh xạ mã INVALID_NAME; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-154 | Error | Tên người dùng không hợp lệ hoặc đã được sử dụng. | API chung: ánh xạ mã INVALID_NICKNAME; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-155 | Error | Vui lòng chọn loại đối tác hợp lệ. | API chung: ánh xạ mã INVALID_PARTNER_TYPE; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-156 | Error | Liên kết phải bắt đầu bằng http:// hoặc https://. | API chung: ánh xạ mã INVALID_PORTFOLIO_URL; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-157 | Error | Số năm kinh nghiệm phải nằm trong khoảng từ 0 đến 80. | API chung: ánh xạ mã INVALID_EXPERIENCE; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-158 | Error | Một kỹ năng đã thay đổi hoặc không còn tồn tại. Vui lòng chọn lại. | API chung: ánh xạ mã INVALID_SKILL_REFERENCE; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-159 | Error | Kỹ năng này đã có trong danh sách. | API chung: ánh xạ mã DUPLICATE_SKILL; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-160 | Error | Hồ sơ xác minh đang chờ duyệt. Bạn không cần gửi lại. | API chung: ánh xạ mã VERIFICATION_ALREADY_PENDING; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-161 | Error | Tổ chức đã được xác minh. | API chung: ánh xạ mã PARTNER_ALREADY_VERIFIED; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-162 | Error | Vui lòng bổ sung đầy đủ giấy tờ xác minh. | API chung: ánh xạ mã INVALID_VERIFICATION_DOCUMENTS; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-163 | Error | Giấy tờ xác minh không hợp lệ. Vui lòng chọn lại tệp. | API chung: ánh xạ mã INVALID_VERIFICATION_DOCUMENT; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-164 | Error | Vui lòng hoàn thiện hồ sơ sinh viên trước khi tiếp tục. | API chung: ánh xạ mã STUDENT_PROFILE_REQUIRED; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-165 | Error | Đăng nhập Google hiện chưa khả dụng. Vui lòng dùng email và mật khẩu. | API chung: ánh xạ mã GOOGLE_NOT_CONFIGURED; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-166 | Error | Đăng nhập Google chỉ dành cho sinh viên. Tài khoản đối tác và nhân sự vui lòng dùng email và mật khẩu. | API chung: ánh xạ mã GOOGLE_STUDENT_ONLY; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-167 | Error | Không xác nhận được tài khoản Google. Vui lòng đăng nhập lại. | API chung: ánh xạ mã INVALID_GOOGLE_TOKEN; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-168 | Error | Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại. | API chung: ánh xạ mã INVALID_REFRESH_TOKEN; chỉ lên toast nếu feedback không bị tắt (src/utils/api-feedback.ts). |
| MSG-169 | Error | Vui lòng nhập điểm cho tất cả tiêu chí. | Dự án / thẩm định: ánh xạ mã CRITERION_SCORE_REQUIRED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-170 | Error | Điểm phải từ 0 đến 100 và có tối đa hai chữ số thập phân. | Dự án / thẩm định: ánh xạ mã INVALID_CRITERION_SCORE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-171 | Error | Vui lòng nhập nhận xét cho mỗi tiêu chí, tối đa 4.000 ký tự. | Dự án / thẩm định: ánh xạ mã INVALID_CRITERION_REASON; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-172 | Error | Vui lòng chọn Đạt hoặc Không đạt cho tất cả điều kiện bắt buộc. | Dự án / thẩm định: ánh xạ mã CONDITION_DECISION_REQUIRED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-173 | Error | Vui lòng nhập lý do cho mỗi điều kiện bắt buộc, tối đa 4.000 ký tự. | Dự án / thẩm định: ánh xạ mã INVALID_CONDITION_REASON; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-174 | Error | Hệ thống tính kết quả dựa trên điểm và các điều kiện bắt buộc. Vui lòng tải lại biểu mẫu. | Dự án / thẩm định: ánh xạ mã REPORT_OUTCOME_MISMATCH; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-175 | Error | Khoảng thời gian này trùng với lịch rảnh đã đăng ký. | Dự án / thẩm định: ánh xạ mã AVAILABILITY_OVERLAP; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-176 | Error | Khoảng thời gian này đang có ca được giữ, đã xác nhận hoặc đã phân công. | Dự án / thẩm định: ánh xạ mã AVAILABILITY_IN_USE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-177 | Error | Ca này không hợp lệ. Vui lòng chọn lại từ danh sách ca hiện có. | Dự án / thẩm định: ánh xạ mã INVALID_MEETING_SLOT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-178 | Error | Ca này đã hết chỗ hoặc trùng lịch. Vui lòng chọn ca khác. | Dự án / thẩm định: ánh xạ mã MEETING_SLOT_UNAVAILABLE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-179 | Error | Tên dự án phải có từ 1 đến 255 ký tự. | Dự án / thẩm định: ánh xạ mã INVALID_TITLE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-180 | Error | Lĩnh vực dự án phải có từ 1 đến 255 ký tự. | Dự án / thẩm định: ánh xạ mã INVALID_FIELD; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-181 | Error | Mô tả dự án phải có từ 1 đến 2.000 ký tự. | Dự án / thẩm định: ánh xạ mã INVALID_DESCRIPTION; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-182 | Error | Số thành viên dự kiến phải từ 2 đến 10. | Dự án / thẩm định: ánh xạ mã INVALID_MEMBER_TARGET; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-183 | Error | Hạn tuyển thành viên phải là thời điểm trong tương lai. | Dự án / thẩm định: ánh xạ mã INVALID_DEADLINE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-184 | Error | Thời gian hoàn thành dự kiến phải là thời điểm trong tương lai. | Dự án / thẩm định: ánh xạ mã INVALID_EXPECTED_OUTPUT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-185 | Error | Tổng số lượng tuyển phải bằng số thành viên dự kiến trừ đi 1 (người tạo dự án). | Dự án / thẩm định: ánh xạ mã INVALID_ROLE_REQUIREMENTS_TOTAL; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-186 | Error | Tên vai trò phải có từ 1 đến 100 ký tự. | Dự án / thẩm định: ánh xạ mã INVALID_ROLE_NAME; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-187 | Error | Số lượng tuyển cho mỗi vai trò phải lớn hơn 0. | Dự án / thẩm định: ánh xạ mã INVALID_ROLE_QUANTITY; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-188 | Error | Yêu cầu cho vai trò không được để trống. | Dự án / thẩm định: ánh xạ mã INVALID_ROLE_REQUIREMENTS; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-189 | Error | Bạn đã đạt giới hạn số dự án có thể đồng thời làm trưởng nhóm. | Dự án / thẩm định: ánh xạ mã PROJECT_LIMIT_REACHED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-190 | Error | Dự án đang được thẩm định. Bạn có thể chỉnh sửa sau khi yêu cầu kết thúc. | Dự án / thẩm định: ánh xạ mã PROJECT_VERIFICATION_IN_PROGRESS; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-191 | Error | Không tìm thấy dự án. | Dự án / thẩm định: ánh xạ mã PROJECT_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-192 | Error | Vui lòng chọn chuyên ngành cho dự án. | Dự án / thẩm định: ánh xạ mã SPECIALIZATION_REQUIRED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-193 | Error | Vui lòng chọn một chuyên ngành đang hoạt động. | Dự án / thẩm định: ánh xạ mã INVALID_SPECIALIZATION; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). / Dự án / thẩm định: ánh xạ mã SPECIALIZATION_INACTIVE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-194 | Error | Không thể đổi chuyên ngành sau khi dự án đã có yêu cầu thẩm định. | Dự án / thẩm định: ánh xạ mã SPECIALIZATION_LOCKED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-195 | Error | Dữ liệu vừa được cập nhật. Vui lòng tải lại và thử lại. | Dự án / thẩm định: ánh xạ mã SPECIALIZATION_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). / Dự án / thẩm định: ánh xạ mã CONCURRENT_MODIFICATION; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). / Dự án / thẩm định: ánh xạ mã PROJECT_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-196 | Error | Dự án đang được kiểm duyệt. Vui lòng thử lại sau. | Dự án / thẩm định: ánh xạ mã MODERATION_IN_PROGRESS (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-197 | Error | Dự án đã có lần kiểm duyệt đầu tiên. | Dự án / thẩm định: ánh xạ mã MODERATION_ALREADY_EXISTS (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-198 | Error | Trạng thái tuyển thành viên không hợp lệ. | Dự án / thẩm định: ánh xạ mã INVALID_RECRUITMENT_STATUS; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-199 | Error | Trạng thái dự án không hợp lệ. | Dự án / thẩm định: ánh xạ mã INVALID_PROJECT_STATUS; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-200 | Error | Chỉ có thể xóa dự án đã hết hạn và chưa có thành viên. | Dự án / thẩm định: ánh xạ mã CANNOT_DELETE_PROJECT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-201 | Error | Dự án chưa có lần kiểm duyệt đầu tiên. | Dự án / thẩm định: ánh xạ mã INITIAL_MODERATION_REQUIRED (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-202 | Error | Dự án đang chờ người kiểm duyệt xem xét. | Dự án / thẩm định: ánh xạ mã MODERATION_AWAITING_REVIEW (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-203 | Error | Vui lòng chỉnh sửa nội dung dự án trước khi gửi duyệt lại. | Dự án / thẩm định: ánh xạ mã INVALID_RESUBMISSION (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-204 | Error | Dự án chưa có kết quả kiểm duyệt. | Dự án / thẩm định: ánh xạ mã MODERATION_NOT_FOUND (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-205 | Error | Vai trò phải có từ 1 đến 150 ký tự. | Dự án / thẩm định: ánh xạ mã INVALID_ROLE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-206 | Error | Không tìm thấy hồ sơ người được mời. | Dự án / thẩm định: ánh xạ mã INVITEE_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-207 | Error | Bạn không thể mời chính mình vào dự án. | Dự án / thẩm định: ánh xạ mã CANNOT_INVITE_SELF; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-208 | Error | Dự án đã ngừng tuyển thành viên. | Dự án / thẩm định: ánh xạ mã RECRUITMENT_CLOSED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-209 | Error | Dự án đã đủ số lượng thành viên. | Dự án / thẩm định: ánh xạ mã PROJECT_FULL; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-210 | Error | Dự án không tuyển vị trí này. | Dự án / thẩm định: ánh xạ mã ROLE_NOT_REQUIRED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-211 | Error | Vị trí này đã đủ số lượng thành viên. | Dự án / thẩm định: ánh xạ mã PROJECT_ROLE_FULL; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-212 | Error | Vị trí này đã đủ thành viên. | Dự án / thẩm định: ánh xạ mã POSITION_FULL; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-213 | Error | Người dùng đã là thành viên của dự án. | Dự án / thẩm định: ánh xạ mã ALREADY_PROJECT_MEMBER; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-214 | Error | Người được mời đã có lời mời tham gia dự án đang chờ phản hồi. | Dự án / thẩm định: ánh xạ mã INVITATION_EXISTS; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-215 | Error | Dữ liệu đã thay đổi. Vui lòng thử lại. | Dự án / thẩm định: ánh xạ mã INVITATION_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). / Dự án / thẩm định: ánh xạ mã JOIN_REQUEST_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). / Dự án / thẩm định: ánh xạ mã MEMBER_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-216 | Error | Không tìm thấy lời mời tham gia dự án. | Dự án / thẩm định: ánh xạ mã INVITATION_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-217 | Error | Chỉ có thể xử lý lời mời đang chờ phản hồi. | Dự án / thẩm định: ánh xạ mã INVALID_INVITATION_STATE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-218 | Error | Bạn không thể gửi yêu cầu hoặc nhận lời mời tham gia dự án do mình tạo. | Dự án / thẩm định: ánh xạ mã CANNOT_JOIN_OWN_PROJECT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-219 | Error | Bạn đang có một yêu cầu tham gia chưa được xử lí | Dự án / thẩm định: ánh xạ mã JOIN_REQUEST_EXISTS; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-220 | Error | Không tìm thấy yêu cầu tham gia dự án. | Dự án / thẩm định: ánh xạ mã JOIN_REQUEST_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-221 | Error | Chỉ có thể xử lý yêu cầu tham gia đang chờ duyệt. | Dự án / thẩm định: ánh xạ mã INVALID_JOIN_REQUEST_STATE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-222 | Error | Không thể loại người tạo dự án khỏi nhóm. | Dự án / thẩm định: ánh xạ mã CANNOT_KICK_CREATOR; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-223 | Error | Người tạo dự án không thể rời dự án. | Dự án / thẩm định: ánh xạ mã CREATOR_CANNOT_LEAVE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-224 | Error | Không tìm thấy thành viên dự án. | Dự án / thẩm định: ánh xạ mã MEMBER_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-225 | Error | Chỉ thành viên đang hoạt động mới có thể rời hoặc bị loại khỏi dự án. | Dự án / thẩm định: ánh xạ mã INVALID_MEMBER_STATE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-226 | Error | Số trang phải lớn hơn 0 và số mục mỗi trang phải từ 1 đến 100. | Dự án / thẩm định: ánh xạ mã INVALID_PAGINATION; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-227 | Error | Lần kiểm duyệt này không còn chờ xem xét, đã được xử lý hoặc đã được thay thế. | Dự án / thẩm định: ánh xạ mã INVALID_MODERATION_STATE (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-228 | Error | Vui lòng nhập ghi chú giải thích lý do từ chối dự án. | Dự án / thẩm định: ánh xạ mã REVIEW_NOTE_REQUIRED (nhánh kiểm duyệt cũ còn trong source; chưa xác nhận có thể kích hoạt ở luồng hiện tại); chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-229 | Error | Không tìm thấy hồ sơ tài khoản. | Dự án / thẩm định: ánh xạ mã PROFILE_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-230 | Error | Không tìm thấy phân công. Vui lòng làm mới hồ sơ. | Dự án / thẩm định: ánh xạ mã ASSIGNMENT_NOT_FOUND; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-231 | Error | Phân công đã hoàn tất, hủy hoặc thay thế. Vui lòng kiểm tra hồ sơ mới nhất. | Dự án / thẩm định: ánh xạ mã ASSIGNMENT_LOCKED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-232 | Error | Hồ sơ không còn chờ thẩm định. Vui lòng xem kết quả hoặc hồ sơ. | Dự án / thẩm định: ánh xạ mã VERIFICATION_LOCKED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-233 | Error | Lịch chưa được xác nhận. Vui lòng kiểm tra hồ sơ và thanh toán. | Dự án / thẩm định: ánh xạ mã BOOKING_NOT_CONFIRMED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-234 | Error | Lịch thẩm định không hợp lệ. Vui lòng liên hệ hỗ trợ. | Dự án / thẩm định: ánh xạ mã INVALID_VERIFICATION_SCHEDULE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-235 | Error | Phòng họp chưa được chuẩn bị. Vui lòng thử lại. | Dự án / thẩm định: ánh xạ mã MEETING_ROOM_REQUIRED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-236 | Error | Trạng thái buổi thẩm định đã thay đổi. Vui lòng làm mới. | Dự án / thẩm định: ánh xạ mã INVALID_MEETING_STATE; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-237 | Error | Chưa thể cập nhật thời điểm phiên. Vui lòng thử lại hoặc liên hệ hỗ trợ. | Dự án / thẩm định: ánh xạ mã CLOCK_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-238 | Error | Phòng họp vừa thay đổi. Vui lòng làm mới trước khi thử lại. | Dự án / thẩm định: ánh xạ mã MEETING_CONFLICT; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-239 | Error | Dịch vụ phòng họp chưa sẵn sàng. Vui lòng thử lại sau. | Dự án / thẩm định: ánh xạ mã JITSI_NOT_CONFIGURED; chỉ lên toast nếu feedback không bị tắt (src/services/project-errors.ts). |
| MSG-240 | Error | Bạn không có quyền tham gia buổi thẩm định này. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:79); chỉ hiển thị nếu feedback được bật. |
| MSG-241 | Error | Không thể truy cập phòng họp. Vui lòng thử lại. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:93); chỉ hiển thị nếu feedback được bật. |
| MSG-242 | Error | Không tìm thấy lượt phân công này hoặc bạn không còn được phân công thẩm định dự án. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:98); chỉ hiển thị nếu feedback được bật. |
| MSG-243 | Error | Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:100); chỉ hiển thị nếu feedback được bật. |
| MSG-244 | Error | Bạn không có quyền thực hiện thao tác này. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:101); chỉ hiển thị nếu feedback được bật. / Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:134); chỉ hiển thị nếu feedback được bật. |
| MSG-245 | Error | Không tìm thấy API danh sách dự án trên máy chủ. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:103); chỉ hiển thị nếu feedback được bật. |
| MSG-246 | Error | Không tải được dữ liệu. Vui lòng thử lại. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:106); chỉ hiển thị nếu feedback được bật. |
| MSG-247 | Error | Không thể cập nhật dự án. Vui lòng thử lại. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:107); chỉ hiển thị nếu feedback được bật. |
| MSG-248 | Error | Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:110); chỉ hiển thị nếu feedback được bật. |
| MSG-249 | Error | Bạn chỉ có thể đồng thời làm trưởng nhóm tối đa {limit} dự án đang diễn ra. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:115); chỉ hiển thị nếu feedback được bật. |
| MSG-250 | Error | Tổng số lượng tuyển phải bằng {quantity} (số thành viên dự kiến trừ đi người tạo dự án). | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:119); chỉ hiển thị nếu feedback được bật. |
| MSG-251 | Error | Trạng thái lời mời không hợp lệ. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:121); chỉ hiển thị nếu feedback được bật. |
| MSG-252 | Error | Trạng thái yêu cầu tham gia không hợp lệ. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:121); chỉ hiển thị nếu feedback được bật. |
| MSG-253 | Error | Chỉ có thể gửi duyệt dự án đang chờ duyệt hoặc đã bị từ chối. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:123); chỉ hiển thị nếu feedback được bật. |
| MSG-254 | Error | Chỉ có thể cập nhật dự án đang chờ duyệt, đã bị từ chối hoặc đang hoạt động và còn tuyển thành viên. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:124); chỉ hiển thị nếu feedback được bật. |
| MSG-255 | Error | Chỉ có thể rời hoặc loại thành viên khi dự án đang hoạt động. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:125); chỉ hiển thị nếu feedback được bật. |
| MSG-256 | Error | Dự án phải công khai và đang hoạt động để thực hiện thao tác này. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:126); chỉ hiển thị nếu feedback được bật. |
| MSG-257 | Error | Dự án phải đang hoạt động để thực hiện thao tác này. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:126); chỉ hiển thị nếu feedback được bật. |
| MSG-258 | Error | Chỉ tài khoản sinh viên đang hoạt động mới có thể thực hiện thao tác này. Vui lòng kiểm tra tài khoản của bạn và người được mời hoặc người gửi yêu cầu. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:129); chỉ hiển thị nếu feedback được bật. |
| MSG-259 | Error | Chỉ người tạo dự án mới có thể xem đề xuất thành viên. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:130); chỉ hiển thị nếu feedback được bật. |
| MSG-260 | Error | Chỉ người tạo dự án mới có thể loại thành viên. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:131); chỉ hiển thị nếu feedback được bật. |
| MSG-261 | Error | Chỉ người được mời mới có thể chấp nhận hoặc từ chối lời mời này. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:132); chỉ hiển thị nếu feedback được bật. |
| MSG-262 | Error | Chỉ người tạo dự án mới có thể gửi, xem hoặc hủy lời mời. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:132); chỉ hiển thị nếu feedback được bật. |
| MSG-263 | Error | Bạn chỉ có thể hủy yêu cầu tham gia của mình. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:133); chỉ hiển thị nếu feedback được bật. |
| MSG-264 | Error | Chỉ người tạo dự án mới có thể xem và xử lý yêu cầu tham gia. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:133); chỉ hiển thị nếu feedback được bật. |
| MSG-265 | Error | Chỉ người tạo dự án mới có thể cập nhật dự án. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:137); chỉ hiển thị nếu feedback được bật. |
| MSG-266 | Error | Chỉ người tạo dự án mới có thể xóa dự án. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:138); chỉ hiển thị nếu feedback được bật. |
| MSG-267 | Error | Chỉ trưởng nhóm hoặc người tạo dự án mới có thể thực hiện thao tác này. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:139); chỉ hiển thị nếu feedback được bật. |
| MSG-268 | Error | Không tìm thấy hồ sơ người kiểm duyệt. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:141); chỉ hiển thị nếu feedback được bật. |
| MSG-269 | Error | Người được mời đã là thành viên của dự án. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:142); chỉ hiển thị nếu feedback được bật. |
| MSG-270 | Error | Bạn đã là thành viên của dự án. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:142); chỉ hiển thị nếu feedback được bật. |
| MSG-271 | Error | Không thể thực hiện thao tác với dự án. Vui lòng thử lại. | Nhánh đặc thù localizeProjectError (quyền, trạng thái, giới hạn, cuộc họp hoặc fallback theo route/method/status; src/services/project-errors.ts:145); chỉ hiển thị nếu feedback được bật. |
| MSG-272 | Error | {message từ API} | Ưu tiên thông báo tiếng Việt đọc được từ body.message, body.error.message, body.detail; localizeProjectError có thể thay thế. (API chung / api-feedback.ts) |
| MSG-273 | Error | {label} không được để trống. | Lỗi validation required/empty từ body.errors, với nhãn trường theo fieldNames. (API chung / api-feedback.ts) |
| MSG-274 | Error | {label} không hợp lệ. Vui lòng kiểm tra lại. | Lỗi validation trường khác; nhãn mặc định Thông tin đã nhập. (API chung / api-feedback.ts) |
| MSG-275 | Error | {Tối đa 3 thông báo validation, nối bằng dấu cách} | API trả nhiều lỗi trường; loại trùng và lấy tối đa 3 thông báo. (API chung / api-feedback.ts) |
| MSG-276 | Error | Email hoặc mật khẩu không chính xác. | HTTP 401 tại /auth/login nếu không có message/code cụ thể. (API chung / api-feedback.ts) |
| MSG-277 | Error | Bạn không có quyền thực hiện thao tác với {subject}. | HTTP 403 nếu không có message/code cụ thể. (API chung / api-feedback.ts) |
| MSG-278 | Error | Không tìm thấy {subject}. Nội dung có thể đã bị xóa hoặc không còn truy cập được. | HTTP 404 nếu không có message/code cụ thể. (API chung / api-feedback.ts) |
| MSG-279 | Error | {Subject viết hoa chữ đầu} đã thay đổi hoặc bị trùng. Vui lòng tải lại và thử lại. | HTTP 409 nếu không có message/code cụ thể. (API chung / api-feedback.ts) |
| MSG-280 | Error | Tệp vượt quá dung lượng cho phép. Với ảnh hồ sơ, vui lòng chọn ảnh tối đa 5 MB. | HTTP 413. (API chung / api-feedback.ts) |
| MSG-281 | Error | Định dạng tệp chưa được hỗ trợ. Với ảnh, vui lòng chọn JPG, PNG hoặc WebP. | HTTP 415. (API chung / api-feedback.ts) |
| MSG-282 | Error | Bạn thao tác quá nhiều lần liên tiếp. Vui lòng đợi một chút rồi thử lại. | HTTP 429. (API chung / api-feedback.ts) |
| MSG-283 | Error | Thông tin {subject} chưa hợp lệ. Vui lòng kiểm tra các trường và thử lại. | HTTP 400 hoặc 422. (API chung / api-feedback.ts) |
| MSG-284 | Error | Không thể xử lý {subject} vì dịch vụ đang gặp sự cố. Vui lòng thử lại sau. | HTTP >= 500 hoặc lỗi ngoài ApiError được quy về 502. (API chung / api-feedback.ts) |
| MSG-285 | Error | Không thể xử lý {subject}. Vui lòng kiểm tra kết nối và thử lại. | Fallback cuối cùng với status khác hoặc thiếu status. (API chung / api-feedback.ts) |
| MSG-286 | Error | Không tìm thấy hồ sơ đối tác. | Cập nhật hồ sơ đối tác thành công nhưng khi tải lại hồ sơ, response không chứa profile; lỗi được chuyển vào ActionFeedback (src/services/company.service.ts). |

## Giải thích mẫu động

- `{subject}` lấy theo thứ tự khớp đầu tiên của route: hồ sơ đối tác; hồ sơ; ảnh hoặc tệp đính kèm; hồ sơ ứng tuyển; báo cáo công việc; công việc; quảng cáo; yêu cầu thanh toán; bài tuyển dụng; bình luận; bài viết cộng đồng; hồ sơ xác minh; dự án; thông báo; tài khoản; yêu cầu của bạn.
- `{label}`: ContactEmail → Email liên hệ; Email → Email; Phone → Số điện thoại; OrganizationName → Tên tổ chức; FullName → Họ tên; Password → Mật khẩu; ConfirmPassword → Xác nhận mật khẩu; Description → Nội dung; Title → Tiêu đề; Address → Địa chỉ; File → Tệp ảnh; không khớp → Thông tin đã nhập.
- API mặc định không báo success cho GET/HEAD/OPTIONS và endpoint trung gian images/files/ai-images; auth/me, auth/refresh, notifications/unread-count và /release không báo success/error. feedback:false tắt cả hai; feedback.success:false hoặc feedback.error:false tắt loại tương ứng. Caller vẫn có thể hiển thị toast riêng.
- reportApiFailure chỉ phát toast cho lỗi không phải ApiError, dùng message đọc được hoặc fallback; ActionFeedback lọc text và có fallback. Các lỗi cục bộ ActionFeedback có thể được ghép, thay thế hoặc bị loại theo bộ lọc (tối đa 800 ký tự, cần chứa ký tự tiếng Việt).
- Source chính: src/store/toast.store.ts; src/components/ui/ActionFeedback.tsx; src/services/api.ts; src/utils/api-feedback.ts; src/services/project-errors.ts.
- Toast store chỉ có success/error, mỗi toast 3000 ms; thông báo mới thay thông báo cũ. Không có Warning/Info trong ToastType.

