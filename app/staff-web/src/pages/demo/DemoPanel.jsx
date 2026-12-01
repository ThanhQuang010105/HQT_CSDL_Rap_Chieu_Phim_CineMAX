import React from 'react';

export default function DemoPanel() {
  return <>
    <div className="grid gap-4 sm:grid-cols-2">
      {['T1', 'T2'].map(label => <section key={label} className="rounded border p-4"><h2>{label}</h2><pre className="min-h-32" /></section>)}
    </div>
    <p className="mt-4 text-slate-600">Chức năng chạy giao tác sẽ mở khi có kịch bản SQL tương ứng.</p>
    <div className="mt-2 flex gap-3"><button disabled>Chạy bản lỗi</button><button disabled>Chạy bản đã sửa</button></div>
  </>;
}
