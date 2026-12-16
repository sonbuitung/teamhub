## HANOI UNIVERSITY OF SCIENCE AND TECHNOLOGY

# PROJECT PROPOSAL

## Subject: Software Engineering

## A TEAM COLLABORATION SUPPORT PLATFORM SOFTWARE DEVELOPMENT FOR (TEAMHUB)

## Group: 05

Members: Phạm Anh Tuấn 202417065

Dương Tuấn Phi 202417001

Bùi Tùng Sơn

Trần Xuân Trường 202417061

Lã Thanh Tùng

Lecturer: Nguyễn Quốc Tuấn School: School of Information and Communications Technology

202417021

202417069

## HANOI, 2026


## BẢN TIẾNG VIỆT (English version below)

## 1. Tổng quan đề tài

Nhóm đề xuất xây dựng TeamHub, một nền tảng web hỗ trợ làm việc nhóm. Hệ thống

hướng đến các nhóm làm việc như nhóm sinh viên thực hiện bài tập lớn, nhóm dự án hoặc các phòng ban nhỏ. Thành viên có thể trao đổi qua chat, lên lịch và quản lý các cuộc họp nhóm, phân chia và theo dõi công việc trên bảng Kanban, đồng thời xem toàn bộ hạn công việc và lịch

họp trên một lịch chung.

Hệ thống hỗ trợ cập nhật theo thời gian thực: tin nhắn mới, lời mời họp, thay đổi trạng

thái công việc và nhắc lịch họp được thông báo ngay cho các thành viên liên quan. Giao diện hỗ trợ hai ngôn ngữ tiếng Việt và tiếng Anh.

## 2. Vấn đề cần giải quyết

Trong thực tế, các nhóm thường phải dùng nhiều công cụ rời rạc: trao đổi qua ứng dụng

nhắn tin cá nhân, hẹn lịch họp bằng tin nhắn hoặc email, phân công công việc bằng bảng tính và trao đổi lịch hẹn qua nhiều kênh khác nhau. Thông tin bị phân tán nên thành viên khó nắm

được ai đang làm việc gì, công việc nào sắp đến hạn và cuộc họp nào sắp diễn ra.

Việc nhắc lịch họp và theo dõi tiến độ phần lớn được thực hiện thủ công, dễ dẫn đến bỏ

lỡ cuộc họp hoặc trễ hạn. Lịch sử trao đổi, quyết định trong cuộc họp và trạng thái công việc không được liên kết với nhau, gây khó khăn khi tổng hợp và đánh giá đóng góp của từng thành

viên.

Đề tài tập trung giải quyết các vấn đề này bằng một không gian làm việc thống nhất. Trao

đổi, lịch họp, công việc và lịch biểu được quản lý trong cùng một hệ thống và gắn với từng nhóm cụ thể.

## 3. Giải pháp đề xuất

Hệ thống cung cấp một không gian làm việc tập trung cho mỗi nhóm, gồm kênh chat, lịch

họp, bảng công việc Kanban và lịch biểu. Các sự kiện quan trọng như tạo, thay đổi hoặc huỷ cuộc họp được phát đi theo mô hình xuất bản/đăng ký (publish/subscribe); mọi thành viên đăng

ký theo dõi nhóm sẽ nhận được thông báo tức thời trong ứng dụng và qua email.

Hệ thống dự kiến gồm giao diện web, dịch vụ API, máy chủ thời gian thực (WebSocket),

bộ trung gian thông điệp cho cơ chế publish/subscribe, tiến trình xử lý nền gửi email và nhắc lịch, và cơ sở dữ liệu quan hệ. Các thành phần được phân tách rõ trách nhiệm để thuận tiện cho kiểm thử, bảo trì và mở rộng.


## 4. Mục tiêu của dự án

Mục tiêu thứ nhất là xác định các bên liên quan và đặc tả yêu cầu chức năng, yêu cầu phi

chức năng của hệ thống. Trên cơ sở đó, nhóm sẽ mô hình hóa tác nhân, ca sử dụng, quy trình

nghiệp vụ và các thực thể chính.

Mục tiêu thứ hai là xây dựng kiến trúc có sự phân tách giữa giao diện, API, xử lý thời gian

thực, xử lý nền và lưu trữ dữ liệu. Kiến trúc này phải hỗ trợ trao đổi tin nhắn tức thời, tạo và thông báo lịch họp theo mô hình publish/subscribe, quản lý công việc theo Kanban và hiển thị

công việc trên lịch.

Mục tiêu thứ ba là bảo đảm dữ liệu được đồng bộ nhất quán giữa các thành viên theo thời

gian thực, thông báo được gửi đúng người, đúng thời điểm và không bị trùng lặp. Trong quá trình phát triển, nhóm sẽ áp dụng quản lý phiên bản, kiểm thử và quản lý tài liệu để kiểm soát thay đổi và chất lượng sản phẩm.

## 5. Phạm vi dự kiến

## 5.1 Chức năng chính

Quản lý người dùng, nhóm và quyền truy cập. Hệ thống cung cấp chức năng đăng

ký, đăng nhập bằng email hoặc tài khoản Google. Người dùng có thể tạo nhóm, mời thành viên bằng mã mời và phân quyền theo vai trò trưởng nhóm, quản trị viên hoặc thành viên. Giao diện hỗ trợ chuyển đổi giữa tiếng Việt và tiếng Anh.

Chat. Thành viên trao đổi theo kênh của nhóm hoặc nhắn tin trực tiếp. Hệ thống hỗ trợ

gửi, sửa, xoá, trả lời tin nhắn, hiển thị trạng thái đang soạn tin, trạng thái trực tuyến và số tin chưa đọc.

Lịch họp và thông báo (publish/subscribe). Thành viên có thể tạo, chỉnh sửa, huỷ cuộc

họp, mời người tham dự và phản hồi tham gia. Các sự kiện về cuộc họp được phát qua cơ chế publish/subscribe tới những người liên quan. Hệ thống gửi email mời họp kèm tệp lịch và tự động nhắc trước giờ họp qua thông báo trong ứng dụng và email.

Quản lý công việc theo mô hình Kanban. Mỗi nhóm có bảng công việc gồm các cột

trạng thái có thể tuỳ chỉnh. Thành viên có thể tạo công việc, kéo thả giữa các cột, giao người thực hiện, đặt mức ưu tiên, nhãn, hạn hoàn thành và bình luận. Thay đổi trên bảng được cập nhật tức thời cho cả nhóm.

Lịch quản lý công việc (Calendar). Công việc và cuộc họp được hiển thị trên lịch theo

ngày, tuần và tháng. Người dùng có thể lọc công việc của mình và kéo thả để thay đổi thời hạn công việc trực tiếp trên lịch.

Mởrộng: Thống kê tiến độ. Hệ thống tổng hợp số lượng công việc theo trạng thái, công

việc quá hạn và mức độ tham gia của từng thành viên để hỗ trợ trưởng nhóm theo dõi tiến độ.


## 5.2 Giới hạn phạm vi

Sản phẩm được xây dựng ở quy mô một dự án học phần. Nhóm không đặt mục tiêu thay

thế các nền tảng thương mại như Microsoft Teams hay Slack, hoặc phục vụ ngay số lượng rất lớn người dùng đồng thời. Các tính năng như gọi video hoặc gọi thoại trực tuyến (WebRTC), ứng dụng di động riêng, mã hoá đầu cuối và các chức năng trí tuệ nhân tạo nâng cao không thuộc phạm vi bắt buộc của đề tài.

## 6. Đối tượng sử dụng và các bên liên quan

Người sử dụng chính là sinh viên làm việc nhóm, thành viên các nhóm dự án và nhân viên

trong các nhóm, phòng ban nhỏ. Trưởng nhóm chịu trách nhiệm tạo nhóm, quản lý thành viên, lập kế hoạch công việc và tổ chức cuộc họp. Thành viên tham gia trao đổi, thực hiện và cập nhật công việc được giao, tham dự các cuộc họp. Giảng viên hoặc người quản lý có thể theo dõi tiến độ và mức độ đóng góp của nhóm.

## 7. Cách tiếp cận kỹ thuật phần mềm

Nhóm dự kiến phát triển theo hướng lặp và tăng dần. Yêu cầu được thu thập, phân tích

và ưu tiên trước khi triển khai từng nhóm chức năng: nền tảng người dùng và nhóm, chat, lịch họp và thông báo, quản lý công việc Kanban và lịch biểu. Các tài liệu cần duy trì gồm đặc tả yêu cầu, mô hình ca sử dụng, thiết kế kiến trúc, thiết kế chi tiết, mã nguồn, tài liệu kiểm thử và hướng dẫn sử dụng.

Git và GitHub được sử dụng để quản lý phiên bản và cấu hình phần mềm. Hệ thống được

đóng gói bằng Docker để thống nhất môi trường phát triển và triển khai. Hoạt động kiểm tra bao gồm rà soát tài liệu, kiểm thử các mô-đun chính và kiểm thử các luồng nghiệp vụ quan trọng.

## 8. Sản phẩm dự kiến

Sản phẩm chính là ứng dụng web hỗ trợ làm việc nhóm TeamHub. Mã nguồn và cấu trúc

dữ liệu của ứng dụng được quản lý bằng hệ thống kiểm soát phiên bản.

Bộ tài liệu dự án gồm đặc tả yêu cầu phần mềm, mô hình hệ thống, thiết kế kiến trúc, thiết

kế chi tiết, kế hoạch kiểm thử, các ca kiểm thử tiêu biểu và kết quả kiểm thử. Nhóm cũng chuẩn bị tài liệu cài đặt, triển khai, hướng dẫn sử dụng, báo cáo bài tập lớn và bản trình diễn sản phẩm.

## 9. Kết luận

Đề tài có bài toán cụ thể, nhóm người dùng rõ ràng và phạm vi phù hợp để áp dụng các

nội dung của học phần Kỹ thuật phần mềm. Quá trình thực hiện cho phép nhóm triển khai đầy đủ các hoạt động từ phân tích yêu cầu, thiết kế, lập trình đến kiểm thử, quản lý phiên bản và viết tài liệu, đồng thời tiếp cận các kỹ thuật như xử lý thời gian thực, và mô hình publish/subscribe trong phân phối sự kiện.

