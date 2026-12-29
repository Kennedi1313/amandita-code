import {
  useSyncExternalStore,
  Reducer,
  useEffect,
  useReducer,
  useRef,
} from "react";
import { Action } from "./use-shopping-cart";
import { Cart } from "@/types/ProductTypes";

// Match the anonymous server HTML before exposing this browser's stored state.
const subscribe = () => () => {};
const useLocalStorageReducer = (
  key = "",
  reducer: Reducer<Cart, Action>,
  initialValue: Cart | null = null,
) => {
  const [state, dispatch] = useReducer(reducer, initialValue, () => {
    try {
      if (typeof window !== "undefined") {
        const item = window.localStorage.getItem(key);
        return item ? JSON.parse(item) : initialValue;
      }
    } catch (error) {
      return initialValue;
    }
  });

  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }

    // Update local storage with new state
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      console.error(`Unable to store new value for ${key} in localStorage.`);
    }
  }, [key, state]);

  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return [hydrated ? state : initialValue, dispatch];
};

export default useLocalStorageReducer;
