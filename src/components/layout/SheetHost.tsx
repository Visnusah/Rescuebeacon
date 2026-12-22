import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';

/** How long a closing sheet stays mounted so it can slide out. */
export const SHEET_EXIT_MS = 260;

interface SheetHostApi {
  readonly set: (id: string, sheet: ReactNode) => void;
  readonly remove: (id: string) => void;
}

const SheetHostContext = createContext<SheetHostApi | null>(null);
const SheetOpenContext = createContext(true);

/** False while the sheet around the caller is sliding out. */
export function useSheetOpen(): boolean {
  return useContext(SheetOpenContext);
}

/**
 * Draws bottom sheets above everything inside it, including the floating tab bar.
 * It is a plain view rather than a native <Modal>, because a native modal can block the
 * full-screen routes (SOS, trek complete) that some sheets lead to.
 */
export function SheetHost({ children }: { children: ReactNode }) {
  const [sheets, setSheets] = useState<readonly { id: string; node: ReactNode }[]>([]);

  const set = useCallback((id: string, node: ReactNode) => {
    setSheets((prev) =>
      prev.some((s) => s.id === id)
        ? prev.map((s) => (s.id === id ? { id, node } : s))
        : [...prev, { id, node }]
    );
  }, []);
  const remove = useCallback((id: string) => {
    setSheets((prev) => (prev.some((s) => s.id === id) ? prev.filter((s) => s.id !== id) : prev));
  }, []);
  const api = useMemo(() => ({ set, remove }), [set, remove]);

  return (
    <SheetHostContext.Provider value={api}>
      <View style={styles.fill}>
        {children}
        {sheets.map((s) => (
          <View key={s.id} style={StyleSheet.absoluteFill} accessibilityViewIsModal>
            {s.node}
          </View>
        ))}
      </View>
    </SheetHostContext.Provider>
  );
}

/**
 * Wrap a conditional sheet: `<SheetSlot>{open ? <MySheet /> : null}</SheetSlot>`.
 * It keeps the sheet mounted until it has slid out, and hands it to the nearest SheetHost.
 * Screens with no tab bar have no host, so the sheet is drawn in place.
 */
export function SheetSlot({ children }: { children: ReactNode }) {
  const id = useId();
  const host = useContext(SheetHostContext);
  const open = Boolean(children);
  const [kept, setKept] = useState<ReactNode>(null);
  if (open && kept !== children) setKept(children);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setKept(null), SHEET_EXIT_MS);
    return () => clearTimeout(timer);
  }, [open]);

  const sheet = open ? children : kept;
  const node = useMemo(
    () =>
      sheet ? <SheetOpenContext.Provider value={open}>{sheet}</SheetOpenContext.Provider> : null,
    [sheet, open]
  );

  useEffect(() => {
    if (!host) return;
    if (node) host.set(id, node);
    else host.remove(id);
  }, [host, id, node]);

  useEffect(() => (host ? () => host.remove(id) : undefined), [host, id]);

  return host || !node ? null : <View style={StyleSheet.absoluteFill}>{node}</View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
