import React from 'react';
import Icon from '../../../components/Icon';

export default function TieuDeSapXep({ label, field, sort, onSort, alignRight = false }) {
  const active = sort.field === field;
  const icon = !active ? 'sort' : sort.direction === 'ascending' ? 'arrowUp' : 'arrowDown';
  return (
    <th scope="col" aria-sort={active ? sort.direction : undefined}
      className={'whitespace-nowrap px-3 ' + (alignRight ? 'text-right' : '')}>
      <button type="button" onClick={() => onSort(field)}
        className="inline-flex min-h-11 items-center gap-1 rounded font-semibold hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
        {label}<Icon name={icon} className="h-3.5 w-3.5" />
      </button>
    </th>
  );
}
