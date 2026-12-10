import React from 'react';
import Card from '../../components/Card';

function SoatVe() {
  return <Card><p className="text-sm text-muted">Chức năng quét vé đang được phát triển.</p></Card>;
}

export default [{ id: 'soat-ve/ca-truc', title: 'Soát vé và sảnh', icon: 'ticket', component: SoatVe }];
