import React from 'react';
import { Link, useParams } from 'react-router-dom';
import './information.css';

const pages = {
  'huong-dan-dat-ve': {
    category: 'Hỗ trợ', title: 'Hướng dẫn đặt vé', intro: 'Từ chọn phim đến nhận vé, tất cả trong một hành trình.',
    sections: [
      ['1. Chọn phim và suất chiếu', 'Mở danh sách phim đang chiếu hoặc lịch chiếu. Chọn rạp, ngày và giờ phù hợp, sau đó tiếp tục đặt vé.'],
      ['2. Chọn ghế và bắp nước', 'Chọn ghế còn trống trên sơ đồ. Bạn có thể thêm bắp, nước hoặc combo trước khi thanh toán. Kiểm tra số lượng và tổng tiền trong phần tóm tắt.'],
      ['3. Nhập thông tin và thanh toán', 'Bạn có thể mua vé khi chưa đăng nhập. Điền họ tên, số điện thoại và email nếu cần, sau đó chọn phương thức thanh toán. Hoàn tất trước khi hết thời gian giữ chỗ hiển thị.'],
      ['4. Nhận và tra cứu vé', 'Sau khi thanh toán thành công, lưu mã vé và thông tin đặt vé. Khách vãng lai dùng mã đặt vé và số điện thoại để tra cứu; thành viên xem vé trong lịch sử đặt vé.'],
    ], action: ['Chọn phim ngay', '/phim'],
  },
  'cau-hoi-thuong-gap': {
    category: 'Hỗ trợ', title: 'Câu hỏi thường gặp', intro: 'Những thông tin hữu ích trước khi đặt vé và bắp nước.',
    sections: [
      ['Tôi có cần đăng nhập để mua không?', 'Bạn có thể đặt vé và bắp nước với tư cách khách vãng lai. Hãy nhập chính xác thông tin nhận vé hoặc nhận món.'],
      ['Tôi tìm lại vé đã mua ở đâu?', 'Nếu mua bằng tài khoản, mở Lịch sử đặt vé. Nếu mua với tư cách khách vãng lai, mở Tra cứu vé và nhập mã đặt vé cùng số điện thoại đã sử dụng.'],
      ['Ghế và đơn hàng được giữ trong bao lâu?', 'Thời gian còn lại được hiển thị tại màn hình thanh toán. Khi hết hạn, bạn cần kiểm tra lại tình trạng ghế hoặc món và tạo lượt đặt mới.'],
      ['Tôi có thể chỉ mua bắp nước không?', 'Có. Chọn Đặt bắp nước trên thanh điều hướng, chọn rạp nhận món, thêm sản phẩm rồi thanh toán. Bạn nhận món tại rạp đã chọn.'],
      ['Tôi có thể hủy vé không?', 'Mở thông tin vé để xem thao tác hủy và điều kiện áp dụng cho vé của bạn. Kiểm tra thông tin và số tiền hoàn hiển thị trước khi xác nhận.'],
    ], action: ['Tra cứu vé', '/tra-cuu-ve'],
  },
  'chinh-sach-dat-ve': {
    category: 'Hỗ trợ', title: 'Chính sách đặt vé', intro: 'Vui lòng kiểm tra thông tin trước khi xác nhận giao dịch.',
    sections: [
      ['Thông tin đặt vé', 'Kiểm tra tên phim, giới hạn độ tuổi, rạp, ngày giờ chiếu, ghế, sản phẩm đi kèm và tổng tiền trước khi thanh toán. Cung cấp số điện thoại chính xác để tra cứu vé.'],
      ['Giữ chỗ và thanh toán', 'Ghế hoặc đơn hàng chỉ được giữ trong thời gian hiển thị. Một lượt đặt đang chờ thanh toán chưa phải là vé đã phát hành. Kiểm tra trạng thái thành công trước khi đến rạp.'],
      ['Hủy vé và hoàn tiền', 'Khả năng hủy vé và số tiền hoàn phụ thuộc vào điều kiện của vé, thời điểm thực hiện và trạng thái thanh toán. Xem chi tiết tại màn hình thông tin vé trước khi xác nhận hủy.'],
      ['Nhận bắp nước', 'Đơn bắp nước riêng được nhận tại rạp bạn đã chọn. Lưu mã đơn và thông tin xác nhận thanh toán để đối chiếu khi nhận món.'],
      ['Phạm vi sử dụng', 'CineMax là website đồ án phục vụ học tập và nghiên cứu. Luồng thanh toán trong dự án sử dụng cổng mô phỏng.'],
    ], action: ['Xem lịch chiếu', '/lich-chieu'],
  },
  'gioi-thieu': {
    category: 'Về dự án', title: 'Giới thiệu CineMax', intro: 'Khám phá điện ảnh. Chọn chỗ yêu thích. Sẵn sàng cho giờ chiếu.',
    sections: [
      ['Một nơi cho hành trình đến rạp', 'CineMax giúp bạn khám phá phim đang chiếu và sắp chiếu, tìm suất tại rạp, chọn ghế và đặt vé trực tuyến.'],
      ['Thêm hương vị cho buổi xem phim', 'Bạn có thể chọn bắp nước kèm vé hoặc đặt riêng để nhận tại rạp. Thông tin sản phẩm và tổng tiền được hiển thị trước khi thanh toán.'],
      ['Dễ dàng theo dõi vé', 'Khách vãng lai có thể tra cứu bằng thông tin đặt vé. Thành viên có lịch sử đặt vé và hồ sơ cá nhân để quản lý thông tin của mình.'],
    ], action: ['Khám phá phim', '/phim'],
  },
  'do-an': {
    category: 'Về dự án', title: 'Thông tin đồ án', intro: 'Hệ thống quản lý rạp chiếu phim CineMax.',
    sections: [
      ['Mục tiêu', 'Dự án phục vụ học tập và nghiên cứu về hệ quản trị cơ sở dữ liệu thông qua nghiệp vụ quản lý rạp chiếu phim và đặt vé trực tuyến.'],
      ['Phạm vi', 'Hệ thống gồm ứng dụng khách hàng và ứng dụng nhân viên, hỗ trợ các nghiệp vụ rạp, đặt vé, bán hàng, nhân sự, báo cáo và dịch vụ.'],
      ['Nền tảng thực hiện', 'Hai ứng dụng web được xây dựng bằng React, dùng chung API ASP.NET Core và cơ sở dữ liệu SQL Server. Dự án có các kịch bản kiểm thử giao dịch đồng thời và tranh chấp dữ liệu.'],
    ], action: ['Tìm hiểu nhóm thực hiện', '/thong-tin/nhom-thuc-hien'],
  },
  'nhom-thuc-hien': {
    category: 'Về dự án', title: 'Nhóm thực hiện', intro: 'Bốn mảng nghiệp vụ cùng xây dựng nên CineMax.',
    sections: [
      ['Thành viên 1 · Quản lý rạp', 'Phụ trách cụm rạp, phòng chiếu, ghế, phim, suất chiếu và các nghiệp vụ bảo trì.'],
      ['Thành viên 2 · Đặt vé', 'Phụ trách khách hàng, đặt vé, phát hành vé và hoàn tiền.'],
      ['Thành viên 3 · Quầy và thanh toán', 'Phụ trách hóa đơn, thanh toán, thẻ ưu đãi và lịch sử tỷ lệ giảm.'],
      ['Thành viên 4 · Dịch vụ và vận hành', 'Phụ trách sản phẩm, combo, tồn kho, đơn dịch vụ và nghiệp vụ nhân sự.'],
    ], action: ['Về trang chủ', '/'],
  },
};

export default function InformationPage() {
  const { slug } = useParams();
  const page = pages[slug];
  if (!page) return <section className="information-page"><h1>Không tìm thấy thông tin</h1><Link to="/">Về trang chủ</Link></section>;
  return <article className="information-page">
    <header className="information-heading"><p>{page.category}</p><h1>{page.title}</h1><p>{page.intro}</p></header>
    <div className="information-sections">{page.sections.map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}</div>
    <div className="information-actions"><Link className="btn-action btn-primary cinema-cta information-cta" to={page.action[1]}>{page.action[0]}</Link></div>
  </article>;
}
