import { useCallback, useEffect, useState } from 'react';
import { orderCnDepartments, type CnDepartment } from '../../domain/workspace';
import {
  CN_DEPT_ORDER_EVENT, readCnDepartmentOrder, writeCnDepartmentOrder,
} from '../../utils/uiPrefs';

/**
 * 中国版 departments in the person's dragged order (Jamie, 2026-12-30).
 * Stored per browser like the other navigator preferences; every
 * surface showing the department list (left rail, narrow menu) reads
 * the same order and hears about a drag through the event.
 */
export function useCnDepartmentOrder(): {
  departments: CnDepartment[];
  /** Move `fromId` to where `toId` sits; persists immediately. */
  reorder: (fromId: string, toId: string) => void;
} {
  const [order, setOrder] = useState<string[]>(readCnDepartmentOrder);
  useEffect(() => {
    const follow = () => setOrder(readCnDepartmentOrder());
    window.addEventListener(CN_DEPT_ORDER_EVENT, follow);
    return () => window.removeEventListener(CN_DEPT_ORDER_EVENT, follow);
  }, []);
  const departments = orderCnDepartments(order);
  const reorder = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    const ids = orderCnDepartments(readCnDepartmentOrder()).map((dept) => dept.id);
    const from = ids.indexOf(fromId);
    const to = ids.indexOf(toId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, fromId);
    writeCnDepartmentOrder(ids);
    setOrder(ids);
  }, []);
  return { departments, reorder };
}
