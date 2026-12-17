import React from 'react';
import './movieWorkspace.css';

const statusTones = {
  'Đã công bố': 'success',
  'Đang chiếu': 'success',
  'Đang sử dụng': 'success',
  'Đã lên lịch công bố': 'warning',
  'Chưa có lịch chiếu': 'warning',
  'Đề xuất kết thúc': 'warning',
  'Sắp chiếu': 'info',
  'Ngừng sử dụng': 'danger',
  'Ngừng sử dụng toàn hệ thống': 'danger',
  'Đã lưu trữ': 'archived',
  'Đã lưu trữ toàn hệ thống': 'archived',
};

export default function MovieStatusBadge({ children, className = '' }) {
  if (!children) return null;
  return <span className={`movie-ui-badge ${className}`} data-tone={statusTones[children] ?? 'neutral'}>{children}</span>;
}
