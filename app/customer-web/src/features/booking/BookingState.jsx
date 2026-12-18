import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { docChiTietPhieuDat } from '../../api/datVe';
import { cancelCurrentBooking } from './cancelBooking';
import { dongHoPhieu } from '../payment/thanhToanController';
import { useSession } from '../auth/Session';

const BookingContext = createContext(null);
const draftKey = 'cinemax.booking.reference';

function savedDraft() {
  try { return JSON.parse(sessionStorage.getItem(draftKey)); }
  catch { return null; }
}

function persist(draft) {
  try {
    if (draft) sessionStorage.setItem(draftKey, JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey);
  } catch { /* The current booking still works in memory. */ }
}

function snapshot(phieu, owner, oldDeadline = Infinity) {
  const clock = dongHoPhieu(phieu);
  const remaining = Number.isFinite(phieu.soGiayConLai) ? clock.mocDemNguoc : clock.hanSql;
  const deadline = Math.min(oldDeadline, Number.isFinite(remaining) ? remaining : Date.now());
  return { phieu, owner, deadline };
}

export function BookingProvider({ children }) {
  const { member } = useSession();
  const owner = member?.maKhachHang ?? null;
  const [booking, setBooking] = useState(null);
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(true);
  const current = useRef(null);
  const snackDraft = useRef(null);
  const getSnackDraft = useCallback(id => snackDraft.current?.id === id ? snackDraft.current.quantities : new Map(), []);
  const setSnackDraft = useCallback((id, quantities) => { snackDraft.current = { id, quantities }; }, []);
  const exclusive = useRef(false);
  const identity = useRef(owner);
  const generation = useRef(0);
  useEffect(() => {
    if (member === undefined) return;
    const abort = new AbortController();
    identity.current = owner;
    const draft = savedDraft();
    const sameOwner = draft?.owner === owner;
    const version = ++generation.current;
    if (current.current?.owner !== owner) { current.current = null; snackDraft.current = null; setRestoreError(''); }
    const update = () => {
      if (abort.signal.aborted || version !== generation.current) return;
      setBooking(current.current);
      setRestoring(false);
    };
    if (!sameOwner || !draft.id) {
      if (draft && !sameOwner) persist(null);
      queueMicrotask(update);
      return () => abort.abort();
    }
    docChiTietPhieuDat(draft.id, abort.signal, owner !== null).then(phieu => {
      if (abort.signal.aborted || version !== generation.current) return;
      if (phieu?.maDatVe === draft.id && phieu.trangThaiPhieu === 'Đang giữ chỗ') {
        current.current = snapshot(phieu, owner, draft.deadline);
      } else {
        current.current = null;
        persist(null);
      }
    }).catch(failure => {
      if (!abort.signal.aborted && version === generation.current) setRestoreError(failure.message);
    }).finally(update);
    return () => abort.abort();
  }, [member, owner]);

  const put = useCallback((phieu, expectedOwner, { newHold = false, onlyEmpty = false } = {}) => {
    if (identity.current !== expectedOwner || !phieu?.maDatVe) return false;
    const previous = current.current;
    if (onlyEmpty && previous) return false;
    if (!newHold && previous?.phieu.maDatVe !== phieu.maDatVe) return false;
    generation.current++;
    const next = snapshot(newHold ? phieu : { ...previous.phieu, ...phieu }, expectedOwner, previous?.phieu.maDatVe === phieu.maDatVe ? previous.deadline : Infinity);
    current.current = next;
    setBooking(next);
    setRestoring(false);
    setRestoreError('');
    persist({ id: phieu.maDatVe, owner: expectedOwner, deadline: next.deadline });
    if (expectedOwner === null && newHold) {
      try { sessionStorage.setItem('cinemax.lastGuestBooking', String(phieu.maDatVe)); } catch { /* Optional suggestion. */ }
    }
    return true;
  }, []);
  const restore = useCallback((phieu, expectedOwner) => put(phieu, expectedOwner, { newHold: true, onlyEmpty: true }), [put]);

  function active(id, expectedOwner, now = Date.now()) {
    return current.current?.phieu.maDatVe === id && identity.current === expectedOwner && current.current.deadline > now;
  }

  function clear(id) {
    if (current.current?.phieu.maDatVe !== id) return;
    generation.current++;
    current.current = null;
    setBooking(null);
    setRestoring(false);
    persist(null);
  }

  async function runExclusive(action) {
    if (exclusive.current) return;
    exclusive.current = true;
    try { return await action(); }
    finally { exclusive.current = false; }
  }

  async function cancel(snapshotToCancel, demo = false) {
    if (snapshotToCancel.phieu.choDoiSoat) throw new Error('Phiếu đang chờ đối soát, không thể hủy.');
    const id = snapshotToCancel.phieu.maDatVe;
    return cancelCurrentBooking({
      id, member: snapshotToCancel.owner !== null, simulateExpiry: demo,
      isCurrent: () => current.current?.phieu.maDatVe === id && identity.current === snapshotToCancel.owner,
      onCancelled: () => clear(id),
    });
  }

  const scoped = booking?.owner === owner ? booking : null;
  return <BookingContext.Provider value={{ booking: scoped, put, restore, clear, cancel, active, runExclusive, getSnackDraft, setSnackDraft,
    restoring: member === undefined || restoring, restoreError }}>{children}</BookingContext.Provider>;
}

export function useBooking() { return useContext(BookingContext); }

export function useRemaining(deadline) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [deadline]);
  return Math.max(0, Math.ceil((deadline - Math.max(now, Date.now())) / 1000) || 0);
}
