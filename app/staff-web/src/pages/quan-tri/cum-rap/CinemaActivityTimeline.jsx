import React from 'react';
import { Building2, Image, Pencil, Power, UserRound } from 'lucide-react';
import { loaiHoatDong, thoiGianHoatDong } from './cinemaModel';

const icons = { created: Building2, updated: Pencil, status: Power, manager: UserRound, image: Image };
export default function CinemaActivityTimeline({ entries }) {
  if (!entries.length) return <p className="cinema-empty">Chưa có thay đổi được ghi nhận từ khi bổ sung chức năng này.</p>;
  return <ol className="cinema-history">{entries.map((entry, index) => {
    const category = loaiHoatDong(entry.noiDung);
    const Icon = icons[category.kind];
    const time = thoiGianHoatDong(entry.thoiGian);
    return <li key={index} data-kind={category.kind}>
      <span className="cinema-history-icon"><Icon size={16} aria-hidden="true" /></span>
      <div className="cinema-history-event"><div className="cinema-history-heading"><span className="cinema-history-category">{category.label}</span>
        {time ? <time dateTime={time.iso}>{time.label}</time> : <span className="text-muted text-xs">Chưa ghi nhận thời gian</span>}</div>
        <p className="cinema-history-content">{entry.noiDung}</p><p className="cinema-history-author">{entry.nguoiThucHien || 'Chưa ghi nhận người thực hiện'}</p>
      </div>
    </li>;
  })}</ol>;
}
