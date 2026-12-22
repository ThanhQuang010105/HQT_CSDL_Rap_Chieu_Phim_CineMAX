import { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

export const HeaderActionsContext = createContext(null);

export default function HeaderActions({ children }) {
  const target = useContext(HeaderActionsContext);
  return target ? createPortal(children, target) : null;
}
